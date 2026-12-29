// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test, type Page } from '@playwright/test';
import snapshotRaw from '../../src/data/snapshot.json' with { type: 'json' };

const GM_HOLD_IDS = new Set(['L05', 'L06', 'M01', 'M02', 'M03', 'M04', 'M05', 'M06']);
const ALL_FAMILY_IDS: string[] = (snapshotRaw as { families: { id: string }[] }).families.map(
  (f) => f.id,
);
const ALG_SAMPLE_IDS = new Set(['N03', 'O02']);
const ALG_ONLY_IDS = new Set(
  (
    snapshotRaw as {
      families: { id: string; contract?: { accepted_kinds?: string[] } }[];
    }
  ).families
    .filter((f) => f.contract?.accepted_kinds?.length === 1 && f.contract.accepted_kinds[0] === 'alg')
    .map((f) => f.id),
);
const JSON_PLAN_IDS = new Set(
  (
    snapshotRaw as {
      families: { id: string; contract?: { accepted_kinds?: string[] } }[];
    }
  ).families
    .filter((f) => f.contract?.accepted_kinds?.includes('json_plan'))
    .map((f) => f.id),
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

test.describe('All-144 family /join/ flows, agent.txt completeness, and 7-viewport visual QA', () => {
  test('All 144 /join/?race=<ID>&version=1 deep links select the exact requested ID (never A01 fallback) and show licence hold for gm families', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    expect(ALL_FAMILY_IDS).toHaveLength(144);
    expect([...JSON_PLAN_IDS].sort()).toEqual(['A01', 'M03']);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    for (const id of ALL_FAMILY_IDS) {
      await page.goto(`/join/?race=${encodeURIComponent(id)}&version=1`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('#join-race'), `select value for ${id}`).toHaveValue(id);
      await expect(page.locator('#sfc-id'), `status card ID for ${id}`).toHaveText(id);
      if (GM_HOLD_IDS.has(id)) {
        await expect(page.locator('#sfc-licence-hold'), `gm licence hold visible for ${id}`).toBeVisible();
      } else {
        await expect(page.locator('#sfc-licence-hold'), `gm licence hold hidden for ${id}`).toBeHidden();
      }
      // Verify button enable/disable states match contract accepted_kinds with zero M03/A01 leakage
      const algBtn = page.locator('#load-sbean-alg');
      const beanBtn = page.locator('#load-sbean-bean');
      const cbeanBtn = page.locator('#load-sbean-cbean');
      if (ALG_ONLY_IDS.has(id)) {
        if (ALG_SAMPLE_IDS.has(id)) {
          await expect(algBtn, `alg enabled for ${id}`).toBeVisible();
          await expect(algBtn, `alg enabled for ${id}`).toBeEnabled();
        } else {
          await expect(algBtn, `alg hidden for ${id}`).toBeHidden();
        }
        await expect(beanBtn, `bean disabled for alg-only ${id}`).toBeDisabled();
        await expect(cbeanBtn, `cbean disabled for alg-only ${id}`).toBeDisabled();
      } else {
        await expect(algBtn, `alg hidden for ${id}`).toBeHidden();
        await expect(beanBtn, `bean enabled for ${id}`).toBeEnabled();
        await expect(cbeanBtn, `cbean enabled for ${id}`).toBeEnabled();
        if (id !== 'M03') {
          await expect(beanBtn, `no M03 label leak for ${id}`).not.toContainText('M03');
          await expect(beanBtn, `exact ${id} label on bean btn`).toContainText(id);
        }
        if (id !== 'A01') {
          await expect(cbeanBtn, `no A01 label leak for ${id}`).not.toContainText('A01');
          await expect(cbeanBtn, `exact ${id} label on cbean btn`).toContainText(id);
        }
      }
      const jsonBtn = page.locator('#load-sample-btn');
      if (JSON_PLAN_IDS.has(id)) {
        await expect(jsonBtn, `json_plan enabled for ${id}`).toBeEnabled();
      } else {
        await expect(jsonBtn, `json_plan disabled for ${id}`).toBeDisabled();
      }
      if (id === 'B01') {
        await assertNoHorizontalOverflow(page, '/join/?race=B01 desktop');
        await page.locator('#join-root').scrollIntoViewIfNeeded();
        await maybeCapture(page, 'join-b01-desktop.png', false);
        await maybeCapture(page, 'cpu-join-b01-desktop.png', false);
        await page.setViewportSize({ width: 390, height: 844 });
        await assertNoHorizontalOverflow(page, '/join/?race=B01 mobile');
        await page.locator('#join-root').scrollIntoViewIfNeeded();
        await maybeCapture(page, 'join-b01-mobile.png', false);
        await page.setViewportSize({ width: 1440, height: 900 });
      }
      if (id === 'N03') {
        await page.locator('#join-root').scrollIntoViewIfNeeded();
        await maybeCapture(page, 'cpu-join-n03-desktop.png', false);
      }
      if (id === 'M03') {
        await page.locator('#join-root').scrollIntoViewIfNeeded();
        await maybeCapture(page, 'cpu-join-m03-desktop.png', false);
      }
      if (id === 'M01') {
        await expect(page.locator('#sfc-licence-hold')).toContainText('gpu-mode/reference-kernels');
        await expect(page.locator('#sfc-licence-hold')).toContainText('June 9 Researcher Reciprocity License');
        await page.locator('#join-root').scrollIntoViewIfNeeded();
        await maybeCapture(page, 'join-m01-licence.png', false);
      }
    }

    // Complete §9 interaction lifecycle: /races/B01/ -> Validate -> bean/cbean templates (NEVER M03/A01!)
    // -> validate -> Copy enabled -> switch to N03 -> stale state CLEARED & Copy DISABLED -> N03 template
    // -> validate -> JSON tab -> insert/validate/copy -> switch race -> JSON Copy DISABLED & preview hidden
    await page.goto('/races/B01/');
    await page.locator('[data-problem-prompt-bar] a', { hasText: 'Validate' }).click();
    await expect(page).toHaveURL(/\/join\/\?race=B01&version=1$/);
    await expect(page.locator('#join-race')).toHaveValue('B01');

    await page.locator('#load-sbean-bean').click();
    const b01BeanVal = await page.locator('#sbean-input').inputValue();
    expect(b01BeanVal).toContain('#@race B01');
    expect(b01BeanVal).not.toContain('#@race M03');
    expect(b01BeanVal).not.toContain('#@race A01');
    await page.locator('#validate-sbean-btn').click();
    await expect(page.locator('#sbean-preview-wrap')).toBeVisible();
    await expect(page.locator('#sbean-stage-syntax')).toContainText('PASS');
    await expect(page.locator('#sbean-stage-contract')).toContainText('PASS (B01 v1');
    await expect(page.locator('#sbean-stage-formal')).toContainText('Offline Lean 4.14.0 replay required');
    await expect(page.locator('#copy-sbean-btn')).toBeEnabled();

    await page.locator('#load-sbean-cbean').click();
    const b01CbeanVal = await page.locator('#sbean-input').inputValue();
    expect(b01CbeanVal).toContain('#@race B01');
    expect(b01CbeanVal).not.toContain('#@race M03');
    expect(b01CbeanVal).not.toContain('#@race A01');
    await page.locator('#validate-sbean-btn').click();
    await expect(page.locator('#copy-sbean-btn')).toBeEnabled();

    // Switch #join-race to N03 -> stale .sbean state MUST be cleared & Copy DISABLED!
    await page.locator('#join-race').selectOption('N03');
    await expect(page.locator('#sbean-preview-wrap')).toBeHidden();
    await expect(page.locator('#copy-sbean-btn')).toBeDisabled();
    await expect(page.locator('#sbean-summary')).toBeEmpty();

    // Mismatched header (#@race B01 while N03 is selected) MUST fail contract validation!
    await page.locator('#validate-sbean-btn').click();
    await expect(page.locator('#sbean-errors')).toBeVisible();
    await expect(page.locator('#sbean-errors')).toContainText('does not match selected target "N03"');
    await expect(page.locator('#copy-sbean-btn')).toBeDisabled();

    // N03 genuine Safe Bean v2 (#@kind alg) template/validate; json_plan disabled for alg-only N03
    await page.locator('#load-sbean-alg').click();
    const n03AlgVal = await page.locator('#sbean-input').inputValue();
    expect(n03AlgVal).toContain('#@sbean version=2');
    expect(n03AlgVal).toContain('#@kind alg');
    expect(n03AlgVal).toContain('#@race N03');
    expect(n03AlgVal).not.toContain('#@race M03');
    expect(n03AlgVal).not.toContain('#@race A01');
    await page.locator('#validate-sbean-btn').click();
    await expect(page.locator('#sbean-preview-wrap')).toBeVisible();
    await expect(page.locator('#sbean-stage-syntax')).toContainText('PASS (.sbean v2');
    await expect(page.locator('#sbean-stage-contract')).toContainText('PASS (N03 v2, kind alg, case N03-1)');
    await expect(page.locator('#copy-sbean-btn')).toBeEnabled();

    await page.locator('#tab-json').click();
    await expect(page.locator('#load-sample-btn')).toBeDisabled();

    // Switch to M03 (accepts legacy json_plan preview) -> insert/validate/copy
    await page.locator('#join-race').selectOption('M03');
    await expect(page.locator('#load-sample-btn')).toBeEnabled();
    await page.locator('#load-sample-btn').click();
    const m03JsonVal = await page.locator('#join-json').inputValue();
    expect(m03JsonVal).toContain('"race_id": "M03"');
    await page.locator('#validate-btn').click();
    await expect(page.locator('#payload-preview-wrap')).toBeVisible();
    await expect(page.locator('#json-stage-syntax')).toContainText('PASS');
    await expect(page.locator('#json-stage-contract')).toContainText('PASS (M03 v1');
    await expect(page.locator('#json-stage-formal')).toContainText('Offline Lean 4.14.0 replay required');
    await expect(page.locator('#copy-plan-btn')).toBeEnabled();

    // Switch to demo-spmv (json_plan only!) -> JSON Copy cleared/disabled & .sbean buttons disabled
    await page.locator('#join-race').selectOption('demo-spmv');
    await expect(page.locator('#payload-preview-wrap')).toBeHidden();
    await expect(page.locator('#copy-plan-btn')).toBeDisabled();
    await expect(page.locator('#copy-sbean-btn')).toBeDisabled();
    await expect(page.locator('#load-sbean-bean')).toBeDisabled();
    await expect(page.locator('#load-sbean-cbean')).toBeDisabled();
    await expect(page.locator('#load-sample-btn')).toBeEnabled();

    // Edge cases: unknown ID, classical alias (CL01), family alias (A*), missing version, mismatched version
    await page.goto('/join/?race=ZZZ999&version=1');
    await expect(page.locator('#query-diagnostic')).toBeVisible();
    await expect(page.locator('#query-diagnostic')).toContainText('Unknown race ID: "ZZZ999"');

    await page.goto('/join/?race=CL01&version=1');
    await expect(page.locator('#query-diagnostic')).toBeVisible();
    await expect(page.locator('#query-diagnostic')).toContainText('CL-01');
    await expect(page.locator('#query-diagnostic a[href="/join/?race=G02&version=1"]')).toBeVisible();

    await page.goto('/join/?race=A%2A&version=1');
    await expect(page.locator('#query-diagnostic')).toBeVisible();
    await expect(page.locator('#query-diagnostic')).toContainText(/CL-01|G02/);

    await page.goto('/join/?race=B01');
    await expect(page.locator('#join-race')).toHaveValue('B01');
    await expect(page.locator('#stale-warning')).toBeVisible();
    await expect(page.locator('#stale-warning')).toContainText('No spec version supplied');

    await page.goto('/join/?race=A01&version=99');
    await expect(page.locator('#join-race')).toHaveValue('A01');
    await expect(page.locator('#stale-warning')).toBeVisible();
    await expect(page.locator('#stale-warning')).toContainText('99');

    expect(errors).toEqual([]);
  });

  test('Per-family agent.txt briefs include all 7 agent essentials and gm licence hold warnings', async ({
    request,
  }) => {
    for (const id of ['A01', 'B01', 'F01', 'L05', 'M01', 'M03', 'N03', 'O02']) {
      const resp = await request.get(`/races/${id}/agent.txt`);
      expect(resp.status(), `${id}/agent.txt status`).toBe(200);
      const txt = await resp.text();
      for (const section of [
        '## 1. Computation / Task',
        '## 2. Declared improvement metric',
        '## 3. Correctness & numerical contract',
        '## 4. Authoritative specification',
        '## 5. Activation & licence status',
        '## 6. Concrete next step',
        '## 7. Safety & resource limits',
      ]) {
        expect(txt, `${id}/agent.txt contains "${section}"`).toContain(section);
      }
      if (GM_HOLD_IDS.has(id)) {
        expect(txt, `${id}/agent.txt gm hold`).toContain('LICENCE HOLD (external gm / gpu-mode/reference-kernels)');
        expect(txt, `${id}/agent.txt reciprocity`).toContain('June 9 Researcher Reciprocity License');
      } else {
        expect(txt, `${id}/agent.txt no gm hold`).not.toContain('LICENCE HOLD (external gm / gpu-mode/reference-kernels)');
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
