// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test, type Page } from '@playwright/test';
import snapshotRaw from '../../src/data/snapshot.json' with { type: 'json' };

const GM_HOLD_IDS = new Set(['L05', 'L06', 'M01', 'M02', 'M03', 'M04', 'M05', 'M06']);
const ALL_FAMILY_IDS: string[] = (snapshotRaw as { families: { id: string }[] }).families.map(
  (f) => f.id,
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
    expect(ALL_FAMILY_IDS).toHaveLength(144);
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
      if (id === 'B01') {
        await assertNoHorizontalOverflow(page, '/join/?race=B01 desktop');
        await page.locator('#join-root').scrollIntoViewIfNeeded();
        await maybeCapture(page, 'join-b01-desktop.png', false);
        await page.setViewportSize({ width: 390, height: 844 });
        await assertNoHorizontalOverflow(page, '/join/?race=B01 mobile');
        await page.locator('#join-root').scrollIntoViewIfNeeded();
        await maybeCapture(page, 'join-b01-mobile.png', false);
        await page.setViewportSize({ width: 1440, height: 900 });
      }
      if (id === 'M01') {
        await expect(page.locator('#sfc-licence-hold')).toContainText('gpu-mode/reference-kernels');
        await expect(page.locator('#sfc-licence-hold')).toContainText('June 9 Researcher Reciprocity License');
        await page.locator('#join-root').scrollIntoViewIfNeeded();
        await maybeCapture(page, 'join-m01-licence.png', false);
      }
    }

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
    for (const id of ['A01', 'B01', 'F01', 'L05', 'M01', 'M03', 'N03']) {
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
        expect(txt, `${id}/agent.txt gm hold`).toContain('LICENCE HOLD (gm / gpu-mode/reference-kernels)');
        expect(txt, `${id}/agent.txt reciprocity`).toContain('June 9 Researcher Reciprocity License');
      } else {
        expect(txt, `${id}/agent.txt no gm hold`).not.toContain('LICENCE HOLD (gm / gpu-mode/reference-kernels)');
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
