// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test, type Page } from '@playwright/test';
import snapshotRaw from '../../src/data/snapshot.json' with { type: 'json' };

const OPEN_RACES = (
  snapshotRaw as {
    open_races: Array<{
      id: string;
      spec_version: number;
      assignable_case_ids?: string[];
      cases: Array<{ case_id: string; bot_eligible?: boolean; search_space_status?: string }>;
    }>;
  }
).open_races;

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
  test('All 22 open races load cleanly on /join/ and /races/<ID>/ while demoted/draft IDs return non-fallback errors', async ({
    page,
    request,
  }) => {
    test.setTimeout(90_000);
    expect(OPEN_RACES).toHaveLength(22);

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

    // Rule A: unavailable / demoted races NEVER appear in /join/ <select>, NEVER fall back, and 404 on /races/<ID>/
    await expect(page.locator('#join-race option')).toHaveCount(22);
    for (const demotedId of ['A01', 'M03', 'CL01']) {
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

  test('All 22 open-race agent.txt briefs are pure ASCII, clean, and enforce Rule B', async ({
    request,
  }) => {
    for (const race of OPEN_RACES) {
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
      }
    }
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
