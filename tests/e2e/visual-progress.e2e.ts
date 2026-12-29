// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test, type Page } from '@playwright/test';

const env =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
const OUT_DIR = env.RTZ_SCREENSHOT_DIR || 'test-results/visual-progress';
if (env.PLAYWRIGHT_CHROME_PATH) {
  test.use({ launchOptions: { executablePath: env.PLAYWRIGHT_CHROME_PATH } });
}

const VIEWPORTS = [
  { name: '390x844', width: 390, height: 844 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1920x1080', width: 1920, height: 1080 },
] as const;

const SCHEMES = ['light', 'dark'] as const;

const MOCK_CLEARANCE = JSON.stringify({
  schema_version: 'rtz-automod-clearance-v1',
  repository: 'race-to-zero/open-algorithm-agents',
  repository_id: 1515721584,
  policy_version: '1.1.0',
  mode: 'shadow',
  last_scan_utc: new Date().toISOString(),
  warn_after_seconds: 900,
  stale_after_seconds: 1800,
  coverage_complete: true,
  partial_failures: [],
  backlog_remaining: false,
  entries: {},
});

async function setupDeterministicRoutes(page: Page) {
  await page.route('https://raw.githubusercontent.com/**', async (route) => {
    const url = route.request().url();
    if (url.includes('clearance_index.json')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: MOCK_CLEARANCE });
    }
    if (url.includes('quarantine_index.json')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ schema_version: 'rtz-automod-quarantine-v1', entries: {} }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ synced_utc: new Date().toISOString(), discussions: [], issues: [] }),
    });
  });
  await page.route('https://api.github.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  );
}

for (const vp of VIEWPORTS) {
  for (const scheme of SCHEMES) {
    test(`home visual + overflow check @ ${vp.name} (${scheme})`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await setupDeterministicRoutes(page);
      await page.goto('/', { waitUntil: 'networkidle' });

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `horizontal overflow on / @ ${vp.name} (${scheme})`).toBeLessThanOrEqual(1);

      // 5-second clarity check above the fold at 1440×900
      if (vp.name === '1440x900' && scheme === 'light') {
        const headlineBox = await page.locator('h2').first().boundingBox();
        const copyBox = await page.getByRole('button', { name: /copy/i }).first().boundingBox();
        expect(headlineBox).not.toBeNull();
        expect(copyBox).not.toBeNull();
        expect((headlineBox?.y ?? 9999) + (headlineBox?.height ?? 0)).toBeLessThan(900);
        expect((copyBox?.y ?? 9999) + (copyBox?.height ?? 0)).toBeLessThan(900);
      }

      await page.screenshot({
        path: `${OUT_DIR}/home_${vp.name}_${scheme}.png`,
        fullPage: false,
      });
    });
  }
}

for (const route of [
  { slug: 'race-O02', url: '/races/O02/' },
  { slug: 'results', url: '/results/' },
  { slug: 'contributors', url: '/contributors/' },
  { slug: 'how', url: '/how/' },
]) {
  for (const scheme of SCHEMES) {
    test(`${route.slug} visual + overflow @ 1440x900 (${scheme})`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await setupDeterministicRoutes(page);
      await page.goto(route.url, { waitUntil: 'networkidle' });

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `horizontal overflow on ${route.url} (${scheme})`).toBeLessThanOrEqual(1);

      await page.screenshot({
        path: `${OUT_DIR}/${route.slug}_1440x900_${scheme}.png`,
        fullPage: true,
      });
    });
  }
}
