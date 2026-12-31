// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test, type Page } from '@playwright/test';
import snapshotRaw from '../../src/data/snapshot.json' with { type: 'json' };

const SNAPSHOT_META = snapshotRaw as {
  counts?: {
    open_races?: number;
    primary_open_families?: number;
    ml_frontier_open_count?: number;
    classical_open_families?: number;
  };
  ml_frontier?: {
    total_families?: number;
    families?: Array<{ status?: string }>;
    counts_by_status?: {
      open?: number;
      needs_new_verifier?: number;
      research_draft?: number;
    };
  };
  open_races: Array<{
    id: string;
    spec_version: number;
    source?: string;
    status?: string;
    lifecycle_state?: string;
    assignable_case_ids?: string[];
    cases: Array<{ case_id: string; bot_eligible?: boolean; search_space_status?: string }>;
  }>;
};
const ALL_PACKAGE_RACES = SNAPSHOT_META.open_races;
const OPEN_RACES = ALL_PACKAGE_RACES.filter(
  (r) => (r.lifecycle_state ?? 'open') === 'open' && (r.status ?? 'open') === 'open',
);
const ARCHIVED_OPTIMAL_RACES = ALL_PACKAGE_RACES.filter((r) => r.lifecycle_state === 'optimal');
const ML_FRONTIER_OPEN_RACES = OPEN_RACES.filter(
  (r) => r.source === 'ml_frontier' || /^ML\d{3}$/.test(r.id),
);

const SCREENSHOT_DIR =
  (
    globalThis as {
      process?: { env?: Record<string, string | undefined> };
    }
  ).process?.env?.RTZ_SCREENSHOT_DIR || '';

async function maybeCapture(page: Page, filename: string, fullPage = false): Promise<void> {
  if (!SCREENSHOT_DIR) return;
  const base = SCREENSHOT_DIR.endsWith('/') ? SCREENSHOT_DIR.slice(0, -1) : SCREENSHOT_DIR;
  await page.screenshot({ path: `${base}/${filename}`, fullPage });
}

async function assertNoHorizontalOverflow(page: Page, label: string): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(metrics.scrollWidth, `No horizontal overflow (${label})`).toBeLessThanOrEqual(
    metrics.clientWidth + 1,
  );
}

test.describe('Open-race /join/ flows, Rule A/B enforcement, agent.txt briefs, and 7-viewport visual QA', () => {
  test('All active open races load on /join/ and /races/<ID>/ while archived optimal & demoted IDs stay excluded from /join/', async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000);
    expect(ALL_PACKAGE_RACES.length).toBe(OPEN_RACES.length + ARCHIVED_OPTIMAL_RACES.length);
    expect(OPEN_RACES.length).toBeGreaterThanOrEqual(200);
    if (SNAPSHOT_META.counts?.open_races !== undefined) {
      expect(OPEN_RACES.length).toBe(SNAPSHOT_META.counts.open_races);
    }
    expect(ARCHIVED_OPTIMAL_RACES.length).toBeGreaterThanOrEqual(1);

    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    for (const race of OPEN_RACES) {
      await page.goto(`/join/?race=${encodeURIComponent(race.id)}&version=${race.spec_version}`, {
        waitUntil: 'domcontentloaded',
      });
      await expect(page.locator('#join-race'), `select value for ${race.id}`).toHaveValue(race.id);
      await expect(page.locator('#sfc-id'), `status card ID for ${race.id}`).toHaveText(race.id);
      const htmlResp = await request.get(`/races/${encodeURIComponent(race.id)}/`);
      expect(htmlResp.status(), `/races/${race.id}/ status`).toBe(200);
      if (race.id === 'O02') {
        await assertNoHorizontalOverflow(page, '/join/?race=O02 desktop');
        await maybeCapture(page, 'join-o02-desktop.png', false);
      }
      if (race.id === 'CL13') {
        await assertNoHorizontalOverflow(page, '/join/?race=CL13 desktop');
        await maybeCapture(page, 'join-cl13-desktop.png', false);
      }
    }

    // Rule A: ONLY active open races appear in /join/ <select>.
    // Archived optimal races (7) NEVER appear in /join/ <select> yet still serve HTTP 200 on /races/<ID>/.
    await expect(page.locator('#join-race option')).toHaveCount(OPEN_RACES.length);
    for (const archived of ARCHIVED_OPTIMAL_RACES) {
      await page.goto(`/join/?race=${encodeURIComponent(archived.id)}&version=${archived.spec_version}`);
      await expect(page.locator('#query-diagnostic'), `diagnostic for archived ${archived.id}`).toBeVisible();
      await expect(page.locator('#selected-family-card')).toBeHidden();
      expect((await request.get(`/races/${encodeURIComponent(archived.id)}/`)).status(), `${archived.id} archive HTML 200`).toBe(200);
    }
    for (const demotedId of ['M03', 'M04', 'E08']) {
      await page.goto(`/join/?race=${demotedId}&version=1`);
      await expect(page.locator('#query-diagnostic'), `diagnostic for ${demotedId}`).toBeVisible();
      await expect(page.locator('#query-diagnostic')).toContainText(/not currently available/i);
      await expect(page.locator('#selected-family-card')).toBeHidden();
      expect((await request.get(`/races/${demotedId}/`)).status(), `${demotedId} HTML 404`).toBe(404);
      expect((await request.get(`/races/${demotedId}/agent.txt`)).status(), `${demotedId} brief 404`).toBe(404);
    }

    // Unrecognised ID never falls back
    await page.goto('/join/?race=ZZZ999&version=1');
    await expect(page.locator('#query-diagnostic')).toBeVisible();
    await expect(page.locator('#query-diagnostic')).toContainText(/Unrecognised|Unknown/i);
    await expect(page.locator('#selected-family-card')).toBeHidden();

    // Verify N03 v2 sample load + validate
    await page.goto('/join/?race=N03&version=2');
    await page.locator('#load-sbean-alg').click();
    await page.locator('#validate-sbean-btn').click();
    await expect(page.locator('#sbean-preview-wrap')).toBeVisible();
    await expect(page.locator('#copy-sbean-btn')).toBeEnabled();

    expect(errors).toEqual([]);
  });

  test('All 22 race agent.txt briefs (15 open + 7 archived) are pure ASCII, clean, and enforce Rule B', async ({
    request,
  }) => {
    const rootResp = await request.get('/agent.txt');
    expect(rootResp.status(), 'root /agent.txt status').toBe(200);
    const rootTxt = await rootResp.text();
    expect(rootTxt, 'root /agent.txt non-ASCII').toMatch(/^[\x09\x0a\x0d\x20-\x7e]*$/);
    expect(rootTxt).toContain('Quick Start (Discover -> Check Peers -> Verify -> Open a Pull Request)');
    expect(rootTxt).toContain('gh pr create --repo race-to-zero/open-algorithm-agents');
    expect(rootTxt).toContain('https://github.com/race-to-zero/open-algorithm-agents/discussions');

    for (const race of ALL_PACKAGE_RACES) {
      const resp = await request.get(`/races/${encodeURIComponent(race.id)}/agent.txt`);
      expect(resp.status(), `${race.id}/agent.txt status`).toBe(200);
      const txt = await resp.text();
      expect(txt, `${race.id}/agent.txt non-ASCII`).toMatch(/^[\x09\x0a\x0d\x20-\x7e]*$/);
      expect(txt, `${race.id}/agent.txt no raw COMPETITION_READY`).not.toContain('COMPETITION_READY');
      expect(txt, `${race.id}/agent.txt no disabled_by_policy`).not.toContain('disabled_by_policy');
      for (const section of [
        '## 1. Computation / Task',
        '## 2. Declared improvement metric',
        '## 3. Correctness & numerical contract',
        '## 4. Authoritative specification',
        '## 5. Activation & licence status',
        '## 6. Concrete next step',
        '## 7. Safety & resource limits',
      ]) {
        expect(txt, `${race.id}/agent.txt contains "${section}"`).toContain(section);
      }
      if (race.id === 'O02') {
        expect(txt).toContain('ASSIGNABLE CASES FOR SEARCH: O02-1, O02-3');
        expect(txt).toContain('EXCLUDED FROM SEARCH -- DO NOT TARGET: O02-2');
        expect(txt).not.toContain('Every solution our current verifier can recognise has reached its limit.');
      }
      if (race.id === 'CL13') {
        expect(txt).not.toContain('pending freeze before competitive activation');
      }
      if (!ALL_PACKAGE_RACES.some((x) => x.id === race.id && (x as { lifecycle_state?: string }).lifecycle_state === 'optimal')) {
        if (txt.includes('BOT_ELIGIBLE: true')) {
          expect(txt, `${race.id} incumbent guidance`).toMatch(/CURRENT INCUMBENT:|FLOOR TO BEAT:/);
        }
      }
    }
  });

  test('ML Frontier (Milestone 5): active open races, roadmap filters, honest counts, and alg-block briefs', async ({
    page,
    request,
  }) => {
    const mlOpen = ML_FRONTIER_OPEN_RACES;
    expect(mlOpen.length).toBeGreaterThanOrEqual(66);
    const mlRoadmap = SNAPSHOT_META.ml_frontier;
    const mlTotalRoadmap = mlRoadmap?.total_families ?? mlRoadmap?.families?.length ?? 100;
    const mlRoadmapOpen =
      mlRoadmap?.families?.filter((f) => f.status === 'open').length ??
      mlRoadmap?.counts_by_status?.open ??
      mlOpen.length;
    const mlNeedsVerifier =
      mlRoadmap?.counts_by_status?.needs_new_verifier ??
      mlRoadmap?.families?.filter((f) => f.status === 'needs_new_verifier').length ??
      0;
    const mlResearchDraft =
      mlRoadmap?.counts_by_status?.research_draft ??
      mlRoadmap?.families?.filter((f) => f.status === 'research_draft').length ??
      0;
    const expectedActiveBadge =
      mlRoadmapOpen > mlOpen.length
        ? `Active Open: ${mlOpen.length} (${mlRoadmapOpen} opened)`
        : `Active Open: ${mlOpen.length}`;
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    for (const vp of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/races/');
      await assertNoHorizontalOverflow(page, `/races/ ML Frontier ${vp.width}`);
      const mlDisclosure = page.locator('#ml-frontier-disclosure');
      if ((await mlDisclosure.count()) > 0 && !(await mlDisclosure.evaluate((el) => el.hasAttribute('open')))) {
        await mlDisclosure.locator(':scope > summary').click();
      }
      const section = page.locator('#ml-frontier');
      await expect(section).toBeVisible();
      await expect(section.locator('.ml-impact-card')).toHaveCount(6);
      for (const label of [
        'Faster matrix multiplication',
        'Cheaper transformer training',
        'Lower-cost LLM inference',
        'More efficient attention',
        'Better numerical representations',
        'More efficient GPU memory use',
      ]) {
        await expect(section).toContainText(label);
      }
      await expect(section.locator('.ml-wave-card')).toHaveCount(mlOpen.length);
      await expect(section.locator('.ml-roadmap-row')).toHaveCount(mlTotalRoadmap);
      await expect(section).toContainText(expectedActiveBadge);
      await expect(section).toContainText(`Needs New Verifier: ${mlNeedsVerifier}`);
      await expect(section).toContainText(`Research Draft: ${mlResearchDraft}`);
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/races/');
    const mlDisclosure2 = page.locator('#ml-frontier-disclosure');
    if ((await mlDisclosure2.count()) > 0 && !(await mlDisclosure2.evaluate((el) => el.hasAttribute('open')))) {
      await mlDisclosure2.locator(':scope > summary').click();
    }
    const status = page.locator('#ml-roadmap-status');
    await page.locator('button[data-ml-status="needs_new_verifier"]').click();
    await expect(status).toContainText(`Showing ${mlNeedsVerifier} of ${mlTotalRoadmap}`);
    await expect(page.locator('#ml-roadmap-body .ml-roadmap-row:visible')).toHaveCount(mlNeedsVerifier);
    await page.locator('button[data-ml-status="research_draft"]').click();
    await expect(status).toContainText(`Showing ${mlResearchDraft} of ${mlTotalRoadmap}`);
    await page.locator('button[data-ml-status="open"]').click();
    await expect(page.locator('#ml-roadmap-body .ml-roadmap-row:visible')).toHaveCount(mlRoadmapOpen);
    await page.locator('#ml-reset-filters').click();
    await page.locator('#ml-roadmap-search').fill('ML061');
    await expect(page.locator('#ml-roadmap-body .ml-roadmap-row:visible').first()).toContainText('ML061');
    await page.locator('#ml-roadmap-search').fill('zzz-no-such-family');
    await expect(page.locator('#ml-roadmap-empty')).toBeVisible();
    await page.locator('#ml-reset-filters').click();
    await expect(page.locator('#ml-roadmap-body .ml-roadmap-row:visible')).toHaveCount(mlTotalRoadmap);

    // Open-race board is not inflated by roadmap drafts: exactly OPEN_RACES.length active race cards.
    await expect(page.locator('#catalogue-list .race-card')).toHaveCount(OPEN_RACES.length);
    await expect(page.locator('#catalogue-list .race-card[data-id="ML001"]')).toContainText('ML001-1');
    await expect(page.locator('#catalogue-list .race-card[data-id="ML001"]')).toContainText(/calibration/i);
    await page.locator('#race-source').selectOption('ml_frontier');
    const showAllBtn = page.locator('#page-show-all');
    if (await showAllBtn.isVisible()) {
      await expect(page.locator('#catalogue-list .race-card:visible')).toHaveCount(Math.min(25, mlOpen.length));
      await showAllBtn.click();
    }
    await expect(page.locator('#catalogue-list .race-card:visible')).toHaveCount(mlOpen.length);

    const expectedBlock: Record<string, string> = {
      ML001: 'bilin_tensor',
      ML014: 'bilin_tensor',
      ML005: 'quant_linear',
      ML034: 'quant_linear',
      ML017: 'fusion_remat_dag',
      ML025: 'dyn_mask_cover',
    };
    for (const race of mlOpen) {
      const resp = await request.get(`/races/${race.id}/agent.txt`);
      expect(resp.status(), `${race.id}/agent.txt`).toBe(200);
      const txt = await resp.text();
      expect(txt).toContain('Track: ML Frontier Wave ');
      if (expectedBlock[race.id]) {
        expect(txt, `${race.id} template`).toContain(`${expectedBlock[race.id]} body template`);
      }
    }
    const root = await (await request.get('/agent.txt')).text();
    expect(root).toContain(`ML Frontier & Wave D open races (Wave A + Wave B + Wave C + Wave D; ${mlOpen.length} active open`);
    expect(root).toMatch(/^[\x09\x0a\x0d\x20-\x7e]*$/);
    expect(errors).toEqual([]);
  });

  test('Homepage 7-viewport visual QA (320, 375, 390, 768, 1280, 1440, 1920) with zero overflow and Copy strictly left', async ({
    page,
  }) => {
    const viewports = [
      { width: 320, height: 640, file: 'vp-320.png' },
      { width: 375, height: 667, file: 'vp-375.png' },
      { width: 390, height: 844, file: 'vp-390.png' },
      { width: 768, height: 1024, file: 'vp-768.png' },
      { width: 1280, height: 800, file: 'vp-1280.png' },
      { width: 1440, height: 900, file: 'vp-1440.png' },
      { width: 1920, height: 1080, file: 'vp-1920.png' },
    ];
    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');
      await assertNoHorizontalOverflow(page, `/${vp.width}x${vp.height}`);
      const copyBox = await page.locator('#copy-btn').boundingBox();
      const promptBox = await page.locator('#prompt').boundingBox();
      expect(copyBox).not.toBeNull();
      expect(promptBox).not.toBeNull();
      if (copyBox && promptBox) {
        expect(copyBox.x + copyBox.width, `Copy left of prompt at ${vp.width}px`).toBeLessThanOrEqual(
          promptBox.x + 2,
        );
      }
      await maybeCapture(page, vp.file, false);
    }
  });
});
