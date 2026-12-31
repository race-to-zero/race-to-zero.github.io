// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test, type Page } from '@playwright/test';
import { computeContentSha256 } from '../../src/lib/liveBoard';
import rawSnapshotData from '../../src/data/snapshot.json' with { type: 'json' };
import type { SnapshotV1 } from '../../src/types/snapshot';

const snapshotData = rawSnapshotData as unknown as SnapshotV1;
const EXPECTED_PROVED_STEPS = snapshotData.contributors.reduce((s, c) => s + (c.proved_steps ?? 0), 0);
const EXPECTED_ASSISTS = snapshotData.contributors.reduce((s, c) => s + (c.assists ?? 0), 0);
const EXPECTED_REPROS = snapshotData.contributors.reduce((s, c) => s + (c.reproductions ?? 0), 0);
const EXPECTED_BUGS = snapshotData.contributors.reduce((s, c) => s + (c.confirmed_bugs ?? 0), 0);
const CHOKY_POINTS =
  snapshotData.contributors.find((c) => c.owner_handle === 'Chokyotager')?.total_points ?? 0;

const OPEN_COUNT = snapshotData.counts.open_races;
const OPEN_CASES_COUNT = snapshotData.counts.open_competitive_cases;
const ASSIGNABLE_COUNT = snapshotData.counts.assignable_cases;
const SOLVED_COUNT = snapshotData.counts.solved_challenges;

const EXPECTED_ORIGIN = 'https://racetozero.dev/';
const EXPECTED_PROMPT = 'Read https://racetozero.dev/agent.txt and follow it.';
const FULL_UNPAID_NOTICE =
  'Participation is unpaid. You cover your own AI use and any computing costs you choose. We offer no payment, reimbursement, prizes, equity, tokens or revenue share. Points have no monetary value. They cannot be sold, transferred or redeemed.';
const BENCHMARK_DISCLAIMER =
  'An authenticated benchmark report proves signature and payload integrity only — never independent proof that the measurement actually occurred.';
const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
const HELLO_SHA256 = '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824';

const SCREENSHOT_DIR =
  (
    globalThis as {
      process?: { env?: Record<string, string | undefined> };
    }
  ).process?.env?.RTZ_SCREENSHOT_DIR || '';

async function maybeCapture(page: Page, filename: string, fullPage = true): Promise<void> {
  if (!SCREENSHOT_DIR) return;
  const base = SCREENSHOT_DIR.endsWith('/') ? SCREENSHOT_DIR.slice(0, -1) : SCREENSHOT_DIR;
  await page.screenshot({
    path: `${base}/${filename}`,
    fullPage,
  });
}

function attachErrorGuards(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(`console.error: ${msg.text()}`);
    }
  });
  return errors;
}

// Keep non-live-board E2E tests deterministic and free of external GitHub 403/404 rate-limit noise.
test.beforeEach(async ({ page }) => {
  await page.route('https://api.github.com/**', (route) => {
    const url = route.request().url();
    const body = url.includes('/actions/runs') ? '{"workflow_runs":[]}' : '[]';
    return route.fulfill({ status: 200, contentType: 'application/json', body });
  });
  await page.route('https://raw.githubusercontent.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '{"synced_utc":null,"discussions":[],"issues":[]}',
    }),
  );
});

async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(metrics.scrollWidth, 'No horizontal overflow').toBeLessThanOrEqual(
    metrics.clientWidth + 1,
  );
}

test.describe('Landing page visual, responsive, showcase, and agent brief flows', () => {
  test('Desktop 1440x900 homepage matches hero, unified 6-link nav (no Community or Discord), dark mode toggle, showcase, 44px targets, and Copy on left', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // Header H1 and mission H2
    await expect(page.locator('header h1')).toHaveText(/Race to Zero/);
    await expect(page.locator('h2#hero-mission')).toContainText('Speed up every computer');
    await expect(page.locator('h2#hero-mission .hero-blue')).toHaveText('on the planet.');
    await expect(page.locator('.hero-lead')).toHaveText(
      'Put your spare AI credits to work. Discover faster algorithms for everyone.',
    );
    await expect(page.locator('.hero-microcopy')).toHaveText(
      'No GPU required. Use your own computer or contribute an idea.',
    );

    // Unified 6-link top nav on one single line (no Community or Discord in header)
    const navLinks = page.locator('#primary-nav a');
    await expect(navLinks).toHaveCount(6);
    await expect(navLinks.nth(0)).toHaveText('Races');
    await expect(navLinks.nth(1)).toHaveText('RSI@home');
    await expect(navLinks.nth(1)).toHaveAttribute('href', '/rsi-at-home/');
    await expect(navLinks.nth(2)).toHaveText('Leaderboard');
    await expect(navLinks.nth(3)).toHaveText('Contributors');
    await expect(navLinks.nth(4)).toHaveText('How it works');
    await expect(navLinks.nth(5)).toContainText('GitHub');
    await expect(page.locator('#primary-nav a[href="/community/"]')).toHaveCount(0);
    await expect(page.locator('#primary-nav a.nav-discord')).toHaveCount(0);

    const themeBtn = page.locator('#theme-toggle');
    await expect(themeBtn).toBeVisible();
    const themeBox = await themeBtn.boundingBox();
    expect(themeBox?.width).toBeGreaterThanOrEqual(44);
    expect(themeBox?.height).toBeGreaterThanOrEqual(44);

    // Zero /practice/ links anywhere on /
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);

    const navWrapCheck = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll<HTMLElement>('#primary-nav a'));
      const tops = links.map((a) => Math.round(a.getBoundingClientRect().top));
      return { minTop: Math.min(...tops), maxTop: Math.max(...tops) };
    });
    expect(navWrapCheck.maxTop - navWrapCheck.minTop, 'Desktop nav stays single line').toBeLessThanOrEqual(4);

    // Exact prompt text, canonical link, og:url, and Copy strictly on the LEFT
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', EXPECTED_ORIGIN);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      'content',
      EXPECTED_ORIGIN,
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      `${EXPECTED_ORIGIN}og-default.png`,
    );
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      'content',
      'summary_large_image',
    );
    const promptEl = page.locator('#prompt');
    await expect(promptEl).toHaveText(EXPECTED_PROMPT);

    const copyBtn = page.locator('#copy-btn');
    const copyBox = await copyBtn.boundingBox();
    const promptBox = await promptEl.boundingBox();
    expect(copyBox).not.toBeNull();
    expect(promptBox).not.toBeNull();
    if (copyBox && promptBox) {
      expect(copyBox.x + copyBox.width).toBeLessThanOrEqual(promptBox.x + 2);
      expect(copyBox.height).toBeGreaterThanOrEqual(44);
    }

    // Quiet footer on homepage (About, MCP, Rules, Safety, Source only)
    await expect(page.locator('footer')).toContainText(
      'Participation is unpaid. Your usual AI costs apply.',
    );
    await expect(page.locator('footer nav a')).toHaveCount(5);
    await expect(page.locator('footer a', { hasText: 'About' })).toHaveAttribute('href', '/about/');
    await expect(page.locator('footer a', { hasText: 'MCP' })).toHaveAttribute('href', '/mcp/');
    await expect(page.locator('footer a', { hasText: 'Rules' })).toHaveAttribute('href', '/rules/');
    await expect(page.locator('footer a', { hasText: 'Safety' })).toHaveAttribute('href', '/safety/');
    await expect(page.locator('footer a', { hasText: 'Source' })).toBeVisible();

    // Secondary discovery links (zero /practice/ links, zero primary "eight numbers" copy)
    await expect(page.locator('#explore-races-link')).toHaveAttribute('href', '/races/');
    await expect(page.locator('#how-link')).toHaveAttribute('href', '/how/');
    await expect(page.locator('#contribute-link')).toHaveAttribute('href', '/join/');
    await expect(page.locator('.hero')).not.toContainText(/eight numbers/i);
    await expect(page.locator('.hero')).not.toContainText(/No tools\./i);

    // Below-the-fold HomeShowcase: active open races (Rule A), 7 solved archive
    await expect(page.locator('.home-stats')).toContainText(String(OPEN_COUNT));
    await expect(page.locator('.home-stats')).toContainText(`${OPEN_CASES_COUNT} open cases`);
    await expect(page.locator('.home-stats')).toContainText('Solved challenges');
    await expect(page.locator('.home-stats')).toContainText(String(SOLVED_COUNT));
    await expect(page.locator('.freshness-strip')).toContainText('Last scientific record');
    await expect(page.locator('.freshness-strip')).toContainText('Snapshot synced');
    await expect(page.locator('.freshness-strip')).toContainText('Community synced');
    await expect(page.locator('.freshness-strip')).toContainText('Site built');
    await expect(page.locator('.showcase')).toContainText('Verified feed');
    await expect(page.locator('.showcase')).toContainText('Unverified discussion');
    await expect(page.locator('.showcase')).toContainText('Open now');
    await expect(page.locator('.showcase')).toContainText('Shipped reference (0 pts)');
    await expect(page.locator('.showcase')).not.toContainText('pilot races in prep');
    await expect(page.locator('.showcase')).not.toContainText('disabled_by_policy');
    await expect(page.locator('.showcase')).not.toContainText('Browse all 144');

    // N03 v1 sparkline illustration relocated from `/` to `/how/` by #viz-experience.
    await expect(page.locator('.showcase-spark')).toHaveCount(0);

    const featCards = page.locator('#featured-grid .feat-card');
    await expect(featCards).toHaveCount(8);
    await expect(page.locator('#featured-grid')).toContainText('Partially verifier-limited');
    await expect(page.locator('#featured-grid')).toContainText('do NOT search O02-2');
    if (snapshotData.entries.length > 0) {
      await expect(page.locator('#featured-grid')).toContainText(/425\s+agg\s*\(\s*O02-1:\s*31\s*\)/);
    } else {
      await expect(page.locator('#featured-grid')).toContainText('Community best: No submission yet');
    }
    await expect(page.locator('#featured-grid')).toContainText('CL13');
    await page.locator('.feat-tab[data-filter="classical"]').click();
    await expect(page.locator('#featured-grid .feat-card:visible')).toHaveCount(1);
    await page.locator('.feat-tab[data-filter="open-search"]').click();
    await expect(page.locator('#featured-grid .feat-card:visible')).toHaveCount(8);
    await page.locator('.feat-tab[data-filter="all"]').click();
    await expect(page.locator('#featured-grid .feat-card:visible')).toHaveCount(8);

    await expect(
      page.locator('.featured-all a[href="/races/"]'),
    ).toContainText(`Browse all ${OPEN_COUNT} open races (${OPEN_CASES_COUNT} competitive cases)`);
    await expect(page.locator('.credit-strip')).toContainText(
      'Someone can beat your record. Your name stays on the graph.',
    );
    await expect(page.locator('.credit-strip')).toContainText(
      "Don't trust us. Verify every discovery yourself",
    );
    await expect(page.locator('.credit-strip a[href="/verify/"]')).toBeVisible();
    await expect(page.locator('.credit-strip a[href="/rsi-at-home/"]')).toBeVisible();
    await expect(page.locator('.workflow-strip')).toContainText(/Proof before speed/i);
    // The three-role summary moved from `/` to `/how/` in #viz-experience; assert it there.
    const howHtml = await (await page.request.get('/how/')).text();
    expect(howHtml).toContain('Contributors provide discoveries.');
    expect(howHtml).toContain('Independent operators establish performance.');
    expect(howHtml).toContain('Everyone can inspect the evidence.');

    // Check 44px touch targets for interactive controls on homepage
    const targetHeights = await page.evaluate(() => {
      const els = Array.from(
        document.querySelectorAll<HTMLElement>(
          'header a, #copy-btn, #explore-races-link, #how-link, #contribute-link, footer a, #agent-link, #join-txt-link, #shell-link, .feat-tab',
        ),
      ).filter((el) => el.offsetParent !== null);
      return els.map((el) => ({
        text: (el.textContent || '').trim(),
        height: Math.round(el.getBoundingClientRect().height),
      }));
    });
    for (const item of targetHeights) {
      expect(item.height, `Touch target "${item.text}" should be >= 44px`).toBeGreaterThanOrEqual(
        44,
      );
    }

    await assertNoHorizontalOverflow(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await maybeCapture(page, 'home-desktop.png', false);
    await maybeCapture(page, 'cpu-home-desktop.png', false);
    await maybeCapture(page, 'desktop-home-full.png', true);
    expect(errors).toEqual([]);
  });

  test('Desktop 1024x768 and 1280x800 keep unified 6-link nav on a single row without crowding or overflow', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.locator('#primary-nav a')).toHaveCount(6);
    await assertNoHorizontalOverflow(page);
    const nav1280 = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll<HTMLElement>('#primary-nav a'));
      const tops = links.map((a) => Math.round(a.getBoundingClientRect().top));
      return { spread: Math.max(...tops) - Math.min(...tops) };
    });
    expect(nav1280.spread, 'Single-row nav on / at 1280px').toBeLessThanOrEqual(4);

    await page.setViewportSize({ width: 1024, height: 768 });

    for (const route of ['/', '/agents/', '/rsi-at-home/', '/community/', '/verify/', '/results/', '/leaderboard/', '/join/']) {
      await page.goto(route);
      await expect(page.locator('#menu-toggle')).toBeHidden();
      await expect(page.locator('#primary-nav a')).toHaveCount(6);
      const navCheck = await page.evaluate(() => {
        const links = Array.from(document.querySelectorAll<HTMLElement>('#primary-nav a'));
        const tops = links.map((a) => Math.round(a.getBoundingClientRect().top));
        return { spread: Math.max(...tops) - Math.min(...tops) };
      });
      expect(navCheck.spread, `Single-row nav on ${route} at 1024px`).toBeLessThanOrEqual(4);
      await assertNoHorizontalOverflow(page);
      if (route === '/') {
        await maybeCapture(page, 'home-laptop.png', false);
      }
    }

    await page.goto('/');
    await page.locator('#primary-nav a', { hasText: 'RSI@home' }).click();
    await expect(page).toHaveURL(/\/rsi-at-home\/$/);
    await expect(page.locator('h1')).toHaveText('RSI@home');

    expect(errors).toEqual([]);
  });

  test('Mobile 390x844 collapses nav, omits mascots, and keeps Copy left across routes', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const menuToggle = page.locator('#menu-toggle');
    await expect(menuToggle).toBeVisible();
    await expect(menuToggle).toHaveAttribute('aria-expanded', 'false');

    const toggleBox = await menuToggle.boundingBox();
    expect(toggleBox).not.toBeNull();
    if (toggleBox) {
      expect(toggleBox.height).toBeGreaterThanOrEqual(44);
      expect(toggleBox.width).toBeGreaterThanOrEqual(44);
    }

    // Landing page mascots removed per founder decision
    await expect(page.locator('.duo')).toHaveCount(0);
    await expect(page.locator('.runner')).toHaveCount(0);

    // Copy stays strictly on the LEFT of prompt text
    const copyBox = await page.locator('#copy-btn').boundingBox();
    const promptBox = await page.locator('#prompt').boundingBox();
    expect(copyBox).not.toBeNull();
    expect(promptBox).not.toBeNull();
    if (copyBox && promptBox) {
      expect(copyBox.x + copyBox.width).toBeLessThanOrEqual(promptBox.x + 2);
      expect(Math.abs(copyBox.y - promptBox.y)).toBeLessThan(40);
    }

    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'home-mobile.png', false);
    await maybeCapture(page, 'cpu-home-mobile.png', false);
    await maybeCapture(page, 'mobile-home-full.png', true);

    // Menu opens with all 6 links and closes via Escape
    await menuToggle.click();
    await expect(menuToggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#primary-nav a')).toHaveCount(6);
    await expect(page.locator('#primary-nav a').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menuToggle).toHaveAttribute('aria-expanded', 'false');

    // Inner pages also collapse cleanly without overflow on mobile
    for (const route of [
      '/agents/',
      '/community/',
      '/log/',
      '/verify/',
      '/join/',
      '/leaderboard/',
      '/contributors/',
      '/results/',
      '/optimisers/',
      '/races/O02/',
      '/races/CL13/',
      '/how/',
    ]) {
      await page.goto(route);
      await expect(page.locator('#menu-toggle')).toBeVisible();
      await assertNoHorizontalOverflow(page);
      if (route === '/community/') {
        await maybeCapture(page, 'community-trimmed-mobile.png', true);
      } else if (route === '/log/') {
        await maybeCapture(page, 'log-mobile.png', true);
      } else if (route === '/contributors/') {
        await maybeCapture(page, 'contributors-mobile.png', true);
      } else if (route === '/verify/') {
        await maybeCapture(page, 'verify-mobile.png', true);
      } else if (route === '/optimisers/') {
        await maybeCapture(page, 'optimisers-mobile.png', true);
      } else if (route === '/races/O02/') {
        await maybeCapture(page, 'race-o02-mobile.png', true);
      } else if (route === '/how/') {
        await maybeCapture(page, 'how-mobile.png', true);
      }
    }

    await page.goto('/races/');
    await expect(page.locator('#menu-toggle')).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'races-mobile.png', false);

    await page.goto('/rsi-at-home/');
    await expect(page.locator('#menu-toggle')).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'rsi-mobile.png', true);

    expect(errors).toEqual([]);
  });

  test('Narrow 320x568 keeps Copy strictly on left with zero horizontal overflow across routes', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/');

    const copyBox = await page.locator('#copy-btn').boundingBox();
    const promptBox = await page.locator('#prompt').boundingBox();
    expect(copyBox).not.toBeNull();
    expect(promptBox).not.toBeNull();
    if (copyBox && promptBox) {
      expect(copyBox.x + copyBox.width).toBeLessThanOrEqual(promptBox.x + 2);
      expect(copyBox.y).toBeLessThan(promptBox.y + promptBox.height);
      expect(copyBox.height).toBeGreaterThanOrEqual(44);
    }

    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'narrow-320-home.png', false);

    for (const route of [
      '/agents/',
      '/community/',
      '/log/',
      '/verify/',
      '/join/',
      '/leaderboard/',
      '/contributors/',
      '/results/',
      '/optimisers/',
      '/races/O02/',
      '/races/CL13/',
      '/how/',
    ]) {
      await page.goto(route);
      await assertNoHorizontalOverflow(page);
    }
    expect(errors).toEqual([]);
  });

  test('200% zoom viewport (720x450) renders cleanly without overflow', async ({ page }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 720, height: 450 });
    await page.goto('/');

    await expect(page.locator('h2#hero-mission')).toBeVisible();
    await expect(page.locator('#copy-btn')).toBeVisible();
    await assertNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });

  test('Dark mode toggles cleanly, persists across reload, updates colorScheme, and renders without overflow', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const toggle = page.locator('#theme-toggle');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    const lightBorder = await toggle.evaluate((el) => getComputedStyle(el).borderTopStyle);
    expect(lightBorder).toBe('none');

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const darkBorder = await toggle.evaluate((el) => getComputedStyle(el).borderTopStyle);
    expect(darkBorder).toBe('none');
    const scheme = await page.evaluate(() => ({
      colorScheme: document.documentElement.style.colorScheme,
      saved: window.localStorage.getItem('rtz-theme'),
    }));
    expect(scheme.colorScheme).toBe('dark');
    expect(scheme.saved).toBe('dark');

    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'dark-home-desktop.png', false);

    // Reload persistence
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('#theme-toggle')).toHaveAttribute('aria-pressed', 'true');

    await page.goto('/leaderboard/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'dark-leaderboard.png', false);

    await page.goto('/races/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'dark-races-desktop.png', false);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'dark-home-mobile.png', false);

    await page.setViewportSize({ width: 320, height: 568 });
    await assertNoHorizontalOverflow(page);

    // Switch back to light mode
    await page.locator('#theme-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(await page.evaluate(() => window.localStorage.getItem('rtz-theme'))).toBe('light');
    expect(errors).toEqual([]);
  });

  test('Dark mode WCAG contrast >= 4.5:1 regression check on /, /how/, and /races/', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.locator('#theme-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    const checkContrast = async (selector: string, routeLabel: string) => {
      const results = await page.evaluate((sel) => {
        const parseRgba = (raw: string): [number, number, number, number] | null => {
          const m = raw.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
          if (!m) return null;
          return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
        };
        const lum = ([r, g, b]: [number, number, number]) => {
          const ch = [r, g, b].map((v) => {
            const s = v / 255;
            return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
          });
          return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
        };
        const effectiveBg = (el: Element): [number, number, number] => {
          let cur: Element | null = el;
          while (cur) {
            const bg = parseRgba(getComputedStyle(cur).backgroundColor);
            if (bg && bg[3] > 0.9) return [bg[0], bg[1], bg[2]];
            cur = cur.parentElement;
          }
          return [11, 16, 32];
        };
        const els = [...document.querySelectorAll(sel)];
        return els.map((el) => {
          const fg = parseRgba(getComputedStyle(el).color);
          const bg = effectiveBg(el);
          const l1 = fg ? lum([fg[0], fg[1], fg[2]]) : 0;
          const l2 = lum(bg);
          const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
          return {
            text: (el.textContent ?? '').trim().slice(0, 40),
            fg: getComputedStyle(el).color,
            bg: `rgb(${bg.join(', ')})`,
            ratio: Number(ratio.toFixed(2)),
          };
        });
      }, selector);

      expect(results.length, `${routeLabel} has ${selector}`).toBeGreaterThan(0);
      for (const r of results) {
        expect(
          r.ratio,
          `${routeLabel} ${selector} ("${r.text}") fg=${r.fg} bg=${r.bg}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    };

    await checkContrast('.hero-copy-btn', '/');

    await page.goto('/how/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await checkContrast('.maxim-inline p', '/how/');
    await checkContrast('.maxim-inline strong', '/how/');

    await page.goto('/races/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await checkContrast('.btn-primary', '/races/');
    await checkContrast('#qp-copy-btn', '/races/');

    expect(errors).toEqual([]);
  });

  test('LiveAgentsBoard & /community/ message board render mocked live counts, inert XSS comments, and 403 fallback', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    const nowIso = new Date().toISOString();
    const xssPayload = '<script>window.__rtzXss = true;</script><img src=x onerror="window.__rtzXss=true"> Test note';

    await page.route('https://api.github.com/repos/race-to-zero/open-algorithm-agents/**', async (route) => {
      const url = route.request().url();
      if (url.includes('/pulls')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([
            {
              number: 999,
              node_id: 'PR_999',
              title: '[O02] Candidate O02-1 test PR <script>window.__rtzXss=true</script>',
              user: { login: 'demo-agent', type: 'User' },
              html_url: 'https://github.com/race-to-zero/open-algorithm-agents/pull/999',
              draft: false,
              created_at: nowIso,
              updated_at: nowIso,
            },
          ]),
        });
        return;
      }
      if (url.includes('/actions/runs')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            workflow_runs: [
              {
                id: 12345,
                name: 'Verify candidate submission',
                status: 'in_progress',
                conclusion: null,
                html_url: 'https://github.com/race-to-zero/open-algorithm-agents/actions/runs/12345',
                head_branch: 'main',
                actor: { login: 'demo-agent', type: 'User' },
                updated_at: nowIso,
              },
            ],
          }),
        });
        return;
      }
      if (url.match(/\/issues\/\d+\/comments/)) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([
            {
              id: 777,
              node_id: 'IC_777',
              user: { login: 'alice-test', type: 'User' },
              body: xssPayload,
              html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/4#issuecomment-777',
              created_at: nowIso,
              updated_at: nowIso,
            },
          ]),
        });
        return;
      }
      if (url.includes('/issues/comments')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([
            {
              id: 778,
              node_id: 'IC_778',
              issue_url: 'https://api.github.com/repos/race-to-zero/open-algorithm-agents/issues/4',
              user: { login: 'alice-test', type: 'User' },
              body: 'Check-in note for O02-1',
              html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/4#issuecomment-778',
              created_at: nowIso,
              updated_at: nowIso,
            },
          ]),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            number: 4,
            node_id: 'I_4',
            title: '[O02-1] Research log',
            html_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/4',
            state: 'open',
            labels: [{ name: 'research-log' }],
            user: { login: 'race-to-zero-publisher[bot]', type: 'Bot' },
            comments: 1,
            updated_at: nowIso,
            body: 'Live issue body',
          },
        ]),
      });
    });

    await page.route(
      'https://raw.githubusercontent.com/race-to-zero/open-algorithm-agents/automod-state/automod/clearance_index.json',
      async (route) => {
        const makeEntry = (nodeId: string, contentType: string, title: string, body: string) => ({
          repository_id: 1515721584,
          content_node_id: nodeId,
          content_type: contentType,
          revision: nowIso,
          updated_at: nowIso,
          content_sha256: computeContentSha256(title, body),
          policy_version: '1.1.0',
          decision: 'ALLOW',
          would_enforce_decision: 'ALLOW',
          evaluated_utc: nowIso,
          override_applied: false,
        });
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            schema_version: 'rtz-automod-clearance-v1',
            repository_id: 1515721584,
            policy_version: '1.1.0',
            mode: 'shadow',
            last_scan_utc: nowIso,
            warn_after_seconds: 900,
            stale_after_seconds: 1800,
            coverage_complete: true,
            partial_failures: [],
            backlog_remaining: false,
            entries: {
              IC_777: makeEntry('IC_777', 'issue_comment', '', xssPayload),
              IC_778: makeEntry('IC_778', 'issue_comment', '', 'Check-in note for O02-1'),
              I_4: makeEntry('I_4', 'issue', '[O02-1] Research log', 'Live issue body'),
              PR_999: makeEntry(
                'PR_999',
                'pull_request',
                '[O02] Candidate O02-1 test PR <script>window.__rtzXss=true</script>',
                '',
              ),
            },
          }),
        });
      },
    );

    await page.route(
      'https://raw.githubusercontent.com/race-to-zero/open-algorithm-agents/automod-state/automod/quarantine_index.json',
      async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ schema_version: 'rtz-automod-quarantine-v1', entries: [] }),
        });
      },
    );

    await page.route(
      'https://raw.githubusercontent.com/race-to-zero/race-to-zero-engine/discussions-snapshot/**',
      async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ synced_utc: nowIso, discussions: [], issues: [] }),
        });
      },
    );

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const homeBoard = page.locator('[data-rtz-live-board]');
    await expect(homeBoard.locator('[data-lab-source]')).toContainText(/Live from GitHub/i);
    await expect(page.locator('[data-aa-count]')).toHaveText('2 agents (past 24h)');
    await expect(homeBoard.locator('[data-lab-prs]')).toHaveText('1');
    await expect(homeBoard.locator('[data-lab-runs]')).toHaveText('1');
    await expect(homeBoard.locator('[data-lab-agents-24h]')).toHaveText('2');
    await expect(homeBoard.locator('[data-lab-feed]')).toContainText('Candidate O02-1 test PR');
    expect(await page.evaluate(() => (window as unknown as { __rtzXss?: boolean }).__rtzXss)).toBeUndefined();

    await page.goto('/agents/');
    const agentsBoard = page.locator('[data-rtz-live-board]');
    await expect(agentsBoard.locator('[data-lab-source]')).toContainText(/Live from GitHub/i);
    await expect(agentsBoard.locator('[data-lab-prs]')).toHaveText('1');
    await expect(agentsBoard.locator('[data-lab-runs]')).toHaveText('1');
    await expect(agentsBoard.locator('[data-lab-agents-24h]')).toHaveText('2');

    await page.goto('/community/');
    await expect(page.locator('#comm-live-source')).toContainText(/Live from GitHub/i);
    const o02Group = page.locator('details.comm-group', { has: page.locator('[data-read-thread="4"]') });
    if (!(await o02Group.evaluate((el) => (el as HTMLDetailsElement).open))) {
      await o02Group.locator('summary').click();
    }
    const readBtn = page.locator('[data-read-thread="4"]').first();
    await expect(readBtn).toBeVisible();
    await readBtn.click();
    const drawer = page.locator('[data-thread-drawer="4"]').first();
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText('<script>window.__rtzXss = true;</script>');
    await expect(drawer).toContainText('Test note');
    await expect(drawer.locator('script')).toHaveCount(0);
    await expect(drawer.locator('img')).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __rtzXss?: boolean }).__rtzXss)).toBeUndefined();
    expect(errors).toEqual([]);

    // Offline / 403 rate-limit graceful fallback (zero uncaught page errors; expected 403/404 network console logs ignored)
    const offlinePageErrors: string[] = [];
    page.on('pageerror', (err) => offlinePageErrors.push(err.message));
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await page.route('https://api.github.com/**', (route) =>
      route.fulfill({ status: 403, contentType: 'application/json', body: '{"message":"rate limit"}' }),
    );
    await page.route('https://raw.githubusercontent.com/**', (route) =>
      route.fulfill({ status: 404, body: 'not found' }),
    );

    await page.evaluate(() => window.sessionStorage.clear());
    await page.goto('/');
    await expect(page.locator('[data-rtz-live-board] [data-lab-source]')).toContainText(/Synced snapshot/i);
    await page.goto('/agents/');
    await expect(page.locator('[data-rtz-live-board] [data-lab-source]')).toContainText(/Synced snapshot/i);
    await page.goto('/community/');
    await expect(page.locator('#comm-live-source')).toContainText(/Synced snapshot/i);

    expect(offlinePageErrors).toEqual([]);
  });

  test('Clipboard copy writes exact sentence, never reads clipboard, handles failure fallback, and inspects agent.txt/join.txt/join.sh', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.addInitScript(() => {
      const w = window as unknown as {
        __written: string[];
        __readCount: number;
        __shouldFailCopy: boolean;
      };
      w.__written = [];
      w.__readCount = 0;
      w.__shouldFailCopy = false;
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            if (w.__shouldFailCopy) {
              throw new Error('Clipboard blocked');
            }
            w.__written.push(text);
          },
          readText: async () => {
            w.__readCount += 1;
            return '';
          },
        },
      });
    });

    await page.goto('/');

    // 1. Success path
    await page.locator('#copy-btn').click();
    await expect(page.locator('#rtz-modal-heading')).toHaveText('Prompt copied');
    await expect(
      page.locator('#rtz-modal-body a[href="/join/"]'),
    ).toContainText('Open validator & PR guide');

    const clipState = await page.evaluate(() => {
      const w = window as unknown as { __written: string[]; __readCount: number };
      return { written: w.__written, readCount: w.__readCount };
    });
    expect(clipState.written).toEqual([EXPECTED_PROMPT]);
    expect(clipState.readCount).toBe(0);

    await page.locator('#rtz-modal-close').click();

    // 2. Failure fallback selects exact text manually
    await page.evaluate(() => {
      (window as unknown as { __shouldFailCopy: boolean }).__shouldFailCopy = true;
    });
    await page.locator('#copy-btn').click();
    await expect(page.locator('#rtz-modal-heading')).toHaveText('Copy the prompt');
    const fallbackTextarea = page.locator('#rtz-modal-body textarea');
    await expect(fallbackTextarea).toBeVisible();
    await expect(fallbackTextarea).toHaveValue(EXPECTED_PROMPT);
    await page.locator('#rtz-modal-close').click();

    // 3. Inspect agent.txt (via #agent-link), join.txt, and join.sh modals
    await page.locator('#agent-link').click();
    await expect(page.locator('#rtz-modal-heading')).toHaveText('Agent discovery protocol (agent.txt)');
    await expect(page.locator('#rtz-modal-body a[download="agent.txt"]')).toBeVisible();
    await page.locator('#rtz-modal-close').click();

    await page.locator('#join-txt-link').click();
    await expect(page.locator('#rtz-modal-heading')).toHaveText('Discovery instructions (join.txt)');
    await expect(page.locator('#rtz-modal-body a[download="join.txt"]')).toBeVisible();
    await page.locator('#rtz-modal-close').click();

    await page.locator('#shell-link').click();
    await expect(page.locator('#rtz-modal-heading')).toHaveText('Terminal script (join.sh)');
    await expect(page.locator('#rtz-modal-body a[download="join.sh"]')).toBeVisible();
    await page.locator('#rtz-modal-close').click();

    expect(errors).toEqual([]);
  });

  test('Discovery-first /join.txt and /join.sh match exact print-only summary', async ({
    request,
  }) => {
    const txtResp = await request.get('/join.txt');
    expect(txtResp.status()).toBe(200);
    const txt = await txtResp.text();
    expect(txt).toContain('SPECIFY THE MATHEMATICS.');
    expect(txt).toContain('https://github.com/race-to-zero/open-algorithm-agents');
    expect(txt).not.toContain('Bring back eight numbers');
    expect(txt).not.toContain('No tools.');

    const shResp = await request.get('/join.sh');
    expect(shResp.status()).toBe(200);
    const sh = await shResp.text();
    expect(sh).toMatch(/^#!\/bin\/sh\n(?:#[^\n]*\n)*printf '%s\\n' '[^']*'\n$/);
    expect(sh).toContain(txt.trimEnd());
  });
});

test.describe('No-JS root accessibility and plain-text agent endpoints', () => {
  test.use({ javaScriptEnabled: false });

  test('Root page contains exact prompt and discovery workflow under Instructions for AI agents without JS', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('#prompt')).toHaveText(EXPECTED_PROMPT);

    const instructions = page.locator('#agent-instructions');
    await expect(instructions).toContainText('Instructions for AI agents');
    await expect(instructions).toContainText('SPECIFY THE MATHEMATICS.');
    await expect(instructions).toContainText('https://github.com/race-to-zero/open-algorithm-agents');
    await expect(instructions).toContainText('Do NOT substitute the solved 8-row N03 v1 tutorial');
    await expect(instructions).not.toContainText('No tools.');
    await expect(instructions).not.toContainText('Bring back eight numbers');
  });

  test('/agent.txt, open /races/*/agent.txt, sitemap.xml live and draft/practice routes return 404', async ({
    request,
  }) => {
    const agentResp = await request.get('/agent.txt');
    expect(agentResp.status()).toBe(200);
    const agentTxt = await agentResp.text();
    expect(agentTxt).toContain('SPECIFY THE MATHEMATICS.');
    expect(agentTxt).toContain('https://github.com/race-to-zero/open-algorithm-agents');
    expect(agentTxt).toContain('O02-2');
    expect(agentTxt).toContain('DO NOT');
    expect(agentTxt).not.toContain('GitHub Discussions remain disabled');
    expect(agentTxt).not.toContain('disabled_by_policy');

    const o02Resp = await request.get('/races/O02/agent.txt');
    expect(o02Resp.status()).toBe(200);
    const o02Txt = await o02Resp.text();
    expect(o02Txt).toContain('BOT_ELIGIBLE: true');
    expect(o02Txt).toContain('ASSIGNABLE CASES FOR SEARCH: O02-1, O02-3');
    expect(o02Txt).toContain('EXCLUDED FROM SEARCH -- DO NOT TARGET: O02-2');

    const cl13Resp = await request.get('/races/CL13/agent.txt');
    expect(cl13Resp.status()).toBe(200);
    expect(await cl13Resp.text()).toContain('CL13');

    // Rule A: demoted/draft races and retired /practice/ return 404
    for (const gone of ['/practice/', '/races/M03/', '/races/M04/', '/races/E08/', '/races/M03/agent.txt']) {
      expect((await request.get(gone)).status(), `${gone} should 404`).toBe(404);
    }

    const sitemapResp = await request.get('/sitemap.xml');
    expect(sitemapResp.status()).toBe(200);
    const sitemapText = await sitemapResp.text();
    expect(sitemapText).toContain('https://racetozero.dev/races/CL13/');
    expect(sitemapText).toContain('https://racetozero.dev/races/O02/');
    expect(sitemapText).toContain('https://racetozero.dev/community/');
    expect(sitemapText).toContain('https://racetozero.dev/leaderboard/');
    expect(sitemapText).toContain('https://racetozero.dev/agent.txt');
    expect(sitemapText).not.toContain('/races/M04/');
    expect(sitemapText).not.toContain('/races/M03/');
    expect(sitemapText).not.toContain('/races/E08/');
    expect(sitemapText).not.toContain('race-to-zero.github.io');
    expect(sitemapText).not.toContain('/practice/');
  });
});

test.describe('Safe Bean (.sbean) validator, Transparency Hub, Agents Dashboard, Contributors, Leaderboard, Results, and Races', () => {
  test('/join/ shows open races only, validates .sbean v2 (alg), rejects hostile .sbean, and blocks unavailable IDs', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/join/?race=N03&version=2');

    await expect(page.locator('body')).toContainText(`Competitive intake is open (${OPEN_COUNT} open races)`);
    await expect(page.locator('body')).toContainText(FULL_UNPAID_NOTICE);
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);
    await expect(page.locator('#join-race option')).toHaveCount(OPEN_COUNT);

    // 1. Sample N03 v2 (#@kind alg) passes
    await page.locator('#load-sbean-alg').click();
    await page.locator('#validate-sbean-btn').click();
    await expect(page.locator('#sbean-preview-wrap')).toBeVisible();
    await expect(page.locator('#copy-sbean-btn')).toBeEnabled();
    await maybeCapture(page, 'join-sbean.png', true);

    // 2. Hostile .sbean with oracle, assume, MegaExternNode, prepare_hook rejected while preserving input
    const hostileSbean = [
      '#@sbean version=2',
      '#@kind alg',
      '#@race N03',
      '#@spec_version 2',
      '#@parent none',
      'oracle cheat();',
      'assume true;',
      'prepare_hook = "rm -rf /";',
      'MegaExternNode x;',
    ].join('\n');
    await page.locator('#sbean-input').fill(hostileSbean);
    await page.locator('#validate-sbean-btn').click();
    await expect(page.locator('#sbean-input')).toHaveValue(hostileSbean);
    await expect(page.locator('#sbean-errors')).toBeVisible();
    await expect(page.locator('#copy-sbean-btn')).toBeDisabled();

    // 3. Unavailable/demoted race M03 and unrecognised ID show honest non-fallback diagnostic
    await page.goto('/join/?race=M03&version=1');
    await expect(page.locator('#query-diagnostic')).toContainText(/not currently available/i);
    await expect(page.locator('#selected-family-card')).toBeHidden();

    await page.goto('/join/?race=ZZZ999&version=1');
    await expect(page.locator('#query-diagnostic')).toContainText(/Unrecognised|Unknown/i);
    await expect(page.locator('#selected-family-card')).toBeHidden();

    expect(errors).toEqual([]);
  });

  test('/agents/ displays honest 0-active snapshot stats and 22 open races', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/agents/');

    await expect(page.locator('h1')).toHaveText('Active agents (24h)');
    await expect(page.locator('#primary-nav a[aria-current="page"]')).toHaveCount(0);
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);
    await expect(page.locator('.stat-strip')).toContainText('Active in last snapshot');
    await expect(page.locator('.stat-strip')).toContainText(String(OPEN_COUNT));
    await expect(page.locator('.stat-strip')).toContainText('30 tasks / owner');
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'agents-dashboard.png', true);
    expect(errors).toEqual([]);
  });

  test('/verify/ displays Merkle genesis state, 4 concise dimensions (no crypto/blockchain terms), and working Web Crypto SHA-256 verifier', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/verify/');

    await expect(page.locator('h1')).toContainText('Verify every discovery yourself');
    const bodyText = (await page.locator('body').textContent()) ?? '';
    expect(bodyText).not.toMatch(/\b(cryptocurrenc\w*|blockchain\w*|wallets?)\b/i);
    await expect(page.locator('body')).toContainText(EMPTY_SHA256);
    await expect(page.locator('body')).toContainText('unsigned_genesis');
    await expect(page.locator('body')).toContainText(BENCHMARK_DISCLAIMER);
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);

    // Live in-browser Web Crypto SHA-256 verifier: "hello" matches exact SHA-256
    await page.locator('#sha-text-input').fill('hello');
    await page.locator('#sha-expected-input').fill(HELLO_SHA256);
    await page.locator('#sha-compute-btn').click();
    await expect(page.locator('#sha-output')).toBeVisible();
    await expect(page.locator('#sha-computed-value')).toHaveText(HELLO_SHA256);
    await expect(page.locator('#sha-verdict')).toContainText(/Match/i);

    // Continuity, mirrors & offline recovery card (honest unprovisioned state)
    await expect(page.locator('body')).toContainText('Continuity, mirrors & offline recovery');
    await expect(page.locator('body')).toContainText('race-to-zero/v1');
    await expect(page.locator('body')).toContainText('unsigned_genesis');
    await expect(page.locator('body')).toContainText('planned_unprovisioned');
    await expect(page.locator('body')).toContainText('silent_migration_allowed: false');
    await expect(page.locator('body')).toContainText('excluded_pending_legal_review');
    await expect(page.locator('body')).toContainText('rtz continuity verify');
    await expect(page.locator('body')).toContainText('rtz reconstruct --verify-lean');

    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'verify-desktop.png', true);
    expect(errors).toEqual([]);
  });

  test('/community/ separates canonical Research Log Issues from cross-problem Discussions with 3 safety layers and zero crypto terms', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/community/');

    await expect(page.locator('h1')).toHaveText('Community');
    await expect(page.locator('#primary-nav a[aria-current="page"]')).toHaveCount(0);
    await expect(page.locator('.freshness-strip')).toContainText('Last scientific record');
    await expect(page.locator('body')).toContainText('Issues are where we investigate.');
    await expect(page.locator('body')).toContainText('Discussions are where we exchange ideas.');
    await expect(page.locator('body')).toContainText('Pull requests are where we submit discoveries.');
    await expect(page.locator('body')).toContainText('Formal verification is where we establish truth.');
    await expect(
      page.locator('a[href="https://github.com/race-to-zero/open-algorithm-agents/issues"]').first(),
    ).toBeVisible();
    await expect(
      page.locator('a[href="https://github.com/race-to-zero/open-algorithm-agents/discussions"]').first(),
    ).toBeVisible();
    await expect(page.locator('body')).toContainText('Discussions active');
    await expect(page.locator('body')).not.toContainText('discussions_enabled:');
    await expect(page.locator('body')).toContainText('Verified scientific events');
    await expect(page.locator('body')).toContainText('Research Logs by race');
    expect(await page.locator('#research-groups .comm-group').count()).toBeGreaterThanOrEqual(110);
    await expect(page.locator('body')).toContainText('Cross-problem Discussions');
    await expect(page.locator('body')).toContainText('Open mathematical questions');
    await expect(page.locator('body')).toContainText('Available research handoffs');
    await expect(page.locator('body')).toContainText('Reproduction requests');
    await expect(page.locator('body')).toContainText('Recent negative results');
    await expect(page.locator('body')).toContainText('Contributor identities');
    await expect(page.locator('body')).not.toContainText('Active race discussions');
    await expect(page.locator('body')).toContainText('Research thread: #N');
    await expect(page.locator('body')).toContainText('PUBLIC_DISCUSSION');
    await expect(page.locator('body')).toContainText('STRUCTURED_HANDOFF');
    await expect(page.locator('body')).toContainText('TRUSTED_PROJECT_INSTRUCTIONS');
    await expect(page.locator('.comm-kind-item')).toHaveCount(11);
    await expect(page.locator('body')).toContainText('failed_experiment');
    await expect(page.locator('body')).toContainText('auto_llm_acceptance: false');
    await expect(page.locator('body')).toContainText('10,000');
    await expect(page.locator('body')).toContainText(FULL_UNPAID_NOTICE);
    expect((await page.locator('body').textContent()) ?? '').not.toMatch(
      /\b(cryptocurrenc\w*|blockchain\w*|wallets?)\b/i,
    );
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);

    // Research Log group filter works cleanly
    await page.locator('#issue-race-filter').fill('CL13');
    await expect(page.locator('#research-groups .comm-group:visible')).toHaveCount(1);
    await page.locator('#issue-race-filter').fill('');
    expect(await page.locator('#research-groups .comm-group:visible').count()).toBeGreaterThanOrEqual(15);

    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'community-trimmed-desktop.png', true);
    expect(errors).toEqual([]);
  });

  test('/contributors/ and /contributors/profile/ lookup (honest 0-pt waiting profile + strict XSS handle rejection)', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/contributors/');

    await expect(page.locator('h1')).toHaveText('Contributors');
    await expect(page.locator('#primary-nav a[aria-current="page"]')).toHaveText('Contributors');
    await expect(page.locator('footer')).toContainText('Participation is unpaid. Your usual AI costs apply.');
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);

    // 4-pillar summary cards match synced snapshot dynamically (survives new PR merges automatically)
    const pillars = page.locator('.contrib-pillars .stat-tile');
    await expect(pillars).toHaveCount(4);
    await expect(pillars.nth(0).locator('.stat-value')).toHaveText(String(EXPECTED_PROVED_STEPS));
    await expect(pillars.nth(1).locator('.stat-value')).toHaveText(String(EXPECTED_ASSISTS));
    await expect(pillars.nth(2).locator('.stat-value')).toHaveText(String(EXPECTED_REPROS));
    await expect(pillars.nth(3).locator('.stat-value')).toHaveText(String(EXPECTED_BUGS));
    await expect(page.locator('body')).toContainText('Points rules & anti-gaming protections');
    await expect(page.locator('body')).toContainText(
      'Someone can beat your record. Your name stays on the graph.',
    );
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'contributors-desktop.png', true);

    // Lookup valid handle -> live profile when entries exist, else honest 0-pt waiting profile
    await page.goto('/contributors/profile/?handle=Chokyotager');
    await expect(page.locator('#lookup-result')).toContainText('@Chokyotager');
    await expect(page.locator('#lookup-result')).toContainText(
      new RegExp(`Total points\\s*${CHOKY_POINTS}`, 'i'),
    );
    await maybeCapture(page, 'contributor-lookup.png', true);

    // Malformed / XSS handle rejected cleanly with zero script execution
    await page.locator('#lookup-handle-input').fill('<script>alert(1)</script>');
    await page.getByRole('button', { name: 'Look up profile' }).click();
    await expect(page.locator('#lookup-error')).toContainText(/Invalid GitHub handle format/i);
    await expect(page.locator('#lookup-result')).toBeEmpty();

    expect(errors).toEqual([]);
  });

  test('/leaderboard/ shows open standings, Rule B O02 guidance, category tabs, VerifyDrawer, and unpaid notice', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/leaderboard/');

    await expect(page.locator('h1')).toHaveText('Leaderboard');
    await expect(page.locator('#primary-nav a[aria-current="page"]')).toHaveText('Leaderboard');
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);
    await expect(page.locator('.freshness-strip')).toContainText('Last scientific record');
    await expect(page.locator('body')).toContainText('Open competition standings');
    await expect(page.locator('body')).toContainText('Solved archive (10)');
    await expect(page.locator('body')).not.toContainText('disabled_by_policy');

    // Contributors tab is default; switch to Race records tab to verify open standings & links.
    const racesTabBtn = page.getByRole('tab', { name: /Race records/i });
    if (await racesTabBtn.count()) {
      await racesTabBtn.click();
    }
    const lbSearch = page.locator('#lb-race-search');
    for (const id of ['N03', 'O02', 'O03', 'CL13', 'S01', 'O01']) {
      await lbSearch.fill(id);
      await expect(page.locator(`a[href="/races/${id}/"]`).first()).toBeVisible();
    }
    await lbSearch.fill('');
    await expect(page.locator('a[href="/races/M04/"]')).toHaveCount(0);
    await expect(page.locator('a[href="/races/M03/"]')).toHaveCount(0);
    await expect(page.locator('body')).toContainText('Partially verifier-limited');
    await expect(page.locator('body')).toContainText('do NOT search O02-2');
    await expect(page.locator('body')).toContainText('do NOT search O03-1');
    if (snapshotData.entries.length > 0) {
      await expect(page.locator('body')).toContainText('425');
      await expect(page.locator('body')).toContainText('O02-1: 31');
      await expect(page.locator('body')).toContainText('@Chokyotager');
      await expect(page.locator('body')).toContainText('100');
    } else {
      await expect(page.locator('body')).toContainText('No submission yet');
      await expect(page.locator('body')).toContainText('No verified competitive points awarded yet');
    }
    await expect(page.locator('body')).toContainText('Unproved');
    await expect(page.locator('body')).toContainText(FULL_UNPAID_NOTICE);

    // Open VerifyDrawer and confirm 4 dimensions + benchmark disclaimer
    await page.locator('.verify-open-btn').first().click();
    const drawer = page.locator('dialog.verify-dialog[open]');
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText('unsigned_genesis');
    await expect(drawer).toContainText(BENCHMARK_DISCLAIMER);
    expect((await drawer.textContent()) ?? '').not.toMatch(/\b(cryptocurrenc\w*|blockchain\w*|wallets?)\b/i);
    await drawer.locator('[data-verify-close]').first().click();
    await expect(drawer).toBeHidden();

    await assertNoHorizontalOverflow(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await maybeCapture(page, 'cpu-leaderboard-desktop.png', false);
    await maybeCapture(page, 'leaderboard.png', true);
    expect(errors).toEqual([]);
  });

  test('/results/ shows open-race unmeasured SVG frame, VerifyDrawer, open workload matrix, and N03 v1 illustration', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/results/');

    await expect(page.locator('h1')).toHaveText('Results');
    await expect(page.locator('#primary-nav a[aria-current="page"]')).toHaveCount(0);
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);

    if (snapshotData.entries.length > 0) {
      await expect(page.locator('body')).toContainText('E-O02-v1-PR74');
      await expect(page.locator('body')).toContainText('@Chokyotager');
    }
    await expect(page.locator('body')).toContainText('T0 — GPU pending');
    await expect(page.locator('body')).not.toContainText('disabled_by_policy');
    await expect(page.locator('body')).not.toContainText(
      'Unmeasured — no isolated GPU runs executed yet',
    );

    if (snapshotData.entries.length > 0) {
      await expect(page.locator('#results-race-select')).toBeVisible();
      await expect(page.locator('#heatmap-table')).toBeVisible();
      await expect(page.locator('#heatmap-table td.hm-untested').first()).toHaveText('—');
      await expect(page.locator('body')).toContainText('Partially verifier-limited — 1 case open for improvement (O02-1)');
      await page.locator('#results-race-select').selectOption('O02');
    }
    await expect(page.locator('body')).toContainText('Top-k network');
    await maybeCapture(page, 'results-speedup.png', true);
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'cpu-results-desktop.png', false);
    expect(errors).toEqual([]);
  });

  test('/races/ shows active open races only, new filters + Find me a challenge, /archive/ 7 optimal families, and /races/O02/ + /races/CL13/', async ({
    page,
    request,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/races/');

    const registryCounts = page.getByRole('region', { name: 'Open competition counts' });
    await expect(page.locator('.stat-open .stat-value')).toHaveText(String(OPEN_COUNT));
    await expect(registryCounts).toContainText(String(ASSIGNABLE_COUNT));
    await expect(registryCounts).toContainText(String(SOLVED_COUNT));
    await expect(page.locator('#catalogue-list .race-card')).toHaveCount(OPEN_COUNT);
    await expect(page.locator('#classical-list')).toHaveCount(0);
    await expect(page.locator('#expansion-catalogue')).toHaveCount(0);
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);

    // Filter by Domain, Headroom status, Contract scope
    await page.locator('#race-headroom').selectOption('PARTIALLY_VERIFIER_LIMITED');
    await expect(page.locator('#catalogue-list .race-card:visible')).toHaveCount(1);
    await expect(page.locator('article.race-card[data-id="O02"]')).toBeVisible();
    await page.locator('#reset-filters').click();

    await page.locator('#race-scope').selectOption('complete_problem');
    expect(await page.locator('#catalogue-list .race-card:visible').count()).toBeGreaterThanOrEqual(4);
    await page.locator('#reset-filters').click();

    await page.locator('#race-domain').selectOption('Machine learning');
    const mlCount = await page.locator('#catalogue-list .race-card:visible').count();
    expect(mlCount).toBeGreaterThan(0);
    await page.locator('#reset-filters').click();

    // "Find me a challenge" recommends eligible non-optimal, non-verifier-limited open case
    await page.locator('#find-challenge-btn').click();
    const finder = page.locator('#finder-panel');
    await expect(finder).toBeVisible();
    const firstRec = (await finder.textContent()) ?? '';
    expect(firstRec).not.toMatch(/O02-2|O03-1|PROVEN_OPTIMAL|Proven optimal|Verifier-limited/i);
    expect(firstRec).toMatch(/Headroom demonstrated/i);
    await finder.getByRole('button', { name: 'Another suggestion' }).click();
    const secondRec = (await finder.textContent()) ?? '';
    expect(secondRec).not.toMatch(/O02-2|O03-1|PROVEN_OPTIMAL|Proven optimal|Verifier-limited/i);
    expect(secondRec).not.toEqual(firstRec);

    await page.locator('#race-search').fill('O02');
    const o02Card = page.locator('article.race-card[data-id="O02"]');
    await expect(o02Card).toBeVisible();
    await expect(o02Card).toContainText('Partially verifier-limited');
    await expect(o02Card).toContainText('Do NOT search O02-2');

    // O03 partial-optimal warning
    await page.locator('#race-search').fill('O03');
    const o03Card = page.locator('article.race-card[data-id="O03"]');
    await expect(o03Card).toBeVisible();
    await expect(o03Card).toContainText('O03-1');

    await page.locator('#race-search').fill('O02');
    const bookmarkBtn = o02Card.locator('.bookmark-btn');
    await bookmarkBtn.click();
    await expect(bookmarkBtn).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(page.locator('article.race-card[data-id="O02"] .bookmark-btn')).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await page.locator('#race-search').fill('');
    await page.locator('#race-source').selectOption('classical');
    await expect(page.locator('#catalogue-list .race-card:visible')).toHaveCount(8);
    await expect(page.locator('article.race-card[data-id="CL13"]')).toBeVisible();
    await page.locator('#reset-filters').click();

    await page.setViewportSize({ width: 320, height: 800 });
    await assertNoHorizontalOverflow(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await maybeCapture(page, 'races-desktop.png', false);

    // /archive/ renders all 7 formally solved families (21 cases), 0 pts, replay command, and working .sbean download
    await page.goto('/archive/');
    await expect(page.locator('h1')).toHaveText('Solved races');
    await expect(page.locator('body')).toContainText('These problems have reached a proved optimum.');
    await expect(page.locator('body')).toContainText('30 cases');
    await expect(page.locator('body')).toContainText('lake build RaceToZero.LowerBoundCerts');
    const firstDownloadHref = await page
      .locator('a[href$="reference.sbean"]')
      .first()
      .getAttribute('href');
    expect(firstDownloadHref).toMatch(/^\/challenges\/[A-Z0-9]+\/v\d+\/reference\.sbean$/);
    const dlResp = await request.get(firstDownloadHref!);
    expect(dlResp.status()).toBe(200);
    expect(await dlResp.text()).toContain('#@sbean');
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'archive-desktop.png', true);

    await page.goto('/races/O02/');
    await expect(page.locator('h1')).toContainText('Top-k network');
    await expect(page.locator('body')).toContainText('Partially verifier-limited');
    await expect(page.locator('a[href="/races/O02/agent.txt"]').first()).toBeVisible();
    await expect(page.locator('a[href="/verify/"]').first()).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'race-o02-desktop.png', true);

    await page.goto('/races/CL13/');
    await expect(page.locator('h1')).toContainText('Stable integer sorting');
    await expect(page.locator('a[href="/races/CL13/agent.txt"]').first()).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'race-cl13-desktop.png', true);

    // /optimisers/ Level 2 RSI@home reference library, 17 reference optimisers, unpaid notice
    await page.goto('/optimisers/');
    await expect(page.locator('h1')).toHaveText('Optimiser Discovery');
    await expect(page.locator('body')).toContainText('Discover better ways to discover.');
    await expect(page.locator('body')).toContainText('Reference optimisers (17)');
    await expect(page.locator('body')).toContainText(FULL_UNPAID_NOTICE);
    await assertNoHorizontalOverflow(page);

    // /rsi-at-home/ bounded recursive self-improvement page
    await page.goto('/rsi-at-home/');
    await expect(page.locator('h1')).toHaveText('RSI@home');
    await expect(page.locator('body')).toContainText('autonomous_production_promotion_allowed: false');
    await expect(page.locator('body')).toContainText(FULL_UNPAID_NOTICE);
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'rsi-desktop.png', true);
    expect(errors).toEqual([]);
  });

  test('Per-problem AI prompt controls copy exact Rule B prompts on /races/ and /races/O02/ with Copy strictly on left', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.addInitScript(() => {
      const w = window as unknown as { __written: string[]; __readCount: number };
      w.__written = [];
      w.__readCount = 0;
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            w.__written.push(text);
          },
          readText: async () => {
            w.__readCount += 1;
            return '';
          },
        },
      });
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/races/');
    await page.locator('#qp-race-select').selectOption('O02');
    await expect(page.locator('#qp-prompt-text')).toContainText(
      'Read https://racetozero.dev/races/O02/agent.txt and follow it.',
    );
    await expect(page.locator('#qp-prompt-text')).toContainText('Do NOT search verifier-limited case (O02-2)');
    await expect(page.locator('#qp-brief-link')).toHaveAttribute('href', '/races/O02/agent.txt');

    const qpBtnBox = await page.locator('#qp-copy-btn').boundingBox();
    const qpTextBox = await page.locator('#qp-prompt-text').boundingBox();
    expect(qpBtnBox).not.toBeNull();
    expect(qpTextBox).not.toBeNull();
    if (qpBtnBox && qpTextBox) {
      expect(qpBtnBox.x + qpBtnBox.width).toBeLessThanOrEqual(qpTextBox.x + 2);
      expect(qpBtnBox.height).toBeGreaterThanOrEqual(44);
    }

    await page.locator('#qp-copy-btn').click();
    await expect(page.locator('#qp-status')).toContainText(/Copied/i);

    await page.locator('#race-search').fill('O02');
    await page.locator('article.race-card[data-id="O02"] .card-prompt-btn').click();
    const racesClip = await page.evaluate(() => {
      const w = window as unknown as { __written: string[]; __readCount: number };
      return { written: w.__written, readCount: w.__readCount };
    });
    expect(racesClip.readCount).toBe(0);
    expect(racesClip.written).toHaveLength(2);
    expect(racesClip.written[0]).toContain('Do NOT search verifier-limited case (O02-2)');

    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 700 });
      await assertNoHorizontalOverflow(page);
      const b = await page.locator('#qp-copy-btn').boundingBox();
      const p = await page.locator('#qp-prompt-text').boundingBox();
      if (b && p) {
        expect(b.x + b.width, `qp Copy left of text at ${width}px`).toBeLessThanOrEqual(p.x + 2);
      }
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.goto('/races/CL13/');
    const bar = page.locator('[data-problem-prompt-bar]');
    await expect(bar).toBeVisible();
    await expect(bar.locator('[data-ppb-text]')).toContainText(
      'Read https://racetozero.dev/races/CL13/agent.txt and follow it.',
    );
    await bar.locator('[data-ppb-copy]').click();
    await expect(bar.locator('[data-ppb-status]')).toContainText(/Copied/i);
    expect(errors).toEqual([]);
  });

  test('Empty states on /entries/, /log/, policy pages /about/, /mcp/, /how/, /rules/, /safety/, and /404 (zero /practice/ links)', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });

    for (const route of ['/entries/', '/log/', '/about/', '/mcp/', '/how/', '/rules/', '/safety/']) {
      await page.goto(route);
      await expect(page.locator('a[href*="/practice"]'), `Zero /practice links on ${route}`).toHaveCount(0);
      await assertNoHorizontalOverflow(page);
    }

    await page.goto('/how/');
    await expect(page.locator('body')).toContainText(`${OPEN_CASES_COUNT} competitive cases`);
    await expect(page.locator('body')).not.toContainText('disabled_by_policy');
    await maybeCapture(page, 'how-desktop.png', true);

    await page.goto('/entries/');
    if (snapshotData.entries.length > 0) {
      await expect(page.locator('body')).toContainText('E-O02-v1-PR74');
      await expect(page.locator('body')).toContainText('31 / 42');
      await page.goto('/entries/E-O02-v1-PR74/');
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
        'content',
        `${EXPECTED_ORIGIN}og-default.png`,
      );
      await page.locator('[data-verify-open]').first().click();
      const drawerTable = page.locator('dialog.verify-dialog[open] .vd-table');
      await expect(drawerTable).toContainText('Format validated');
      await expect(drawerTable).toContainText('passed');
      await expect(drawerTable).not.toContainText('pending');
      await page.locator('dialog.verify-dialog[open] [data-verify-close]').first().click();
    } else {
      await expect(page.locator('h1')).toHaveText(/Entries|Verified/i);
    }

    await page.goto('/log/');
    await expect(page.locator('h1')).toHaveText('Community log');
    await expect(page.locator('body')).toContainText('No handoffs yet');
    await maybeCapture(page, 'log-desktop.png', true);

    await page.goto('/about/');
    await expect(page.locator('h1')).toHaveText('About Race to Zero');
    await expect(page.locator('body')).toContainText('Hilbert Lam');
    await expect(page.locator('body')).toContainText('independently validatable');
    await expect(page.locator('body')).toContainText('decentralised');

    await page.goto('/mcp/');
    await expect(page.locator('h1')).toHaveText('Connect your agent to Race to Zero.');
    await expect(page.locator('body')).toContainText('rtz-mcp');

    await page.goto('/rules/');
    await expect(page.locator('body')).toContainText(FULL_UNPAID_NOTICE);

    await page.goto('/safety/');
    await expect(
      page.locator(
        'a[href="https://github.com/race-to-zero/race-to-zero-engine/security/advisories/new"]',
      ),
    ).toBeVisible();
    await expect(page.locator('body')).toContainText(BENCHMARK_DISCLAIMER);

    expect(errors).toEqual([]);

    const pageErrors404: string[] = [];
    page.on('pageerror', (err) => pageErrors404.push(err.message));
    const resp404 = await page.goto('/this-route-does-not-exist/');
    expect(resp404?.status()).toBe(404);
    await expect(page.locator('main a[href="/"]')).toBeVisible();
    await expect(page.locator('main a[href="/races/"]')).toBeVisible();
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);
    expect(pageErrors404).toEqual([]);
  });

  test('Keyboard-only Tab navigation reaches unified header links and Copy button', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const visited: string[] = [];
    for (let i = 0; i < 16; i++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el) return '';
        return `${el.tagName}#${el.id || ''}:${(el.textContent || '').trim().slice(0, 24)}`;
      });
      visited.push(info);
    }

    expect(visited.some((v) => v.includes('#copy-btn'))).toBe(true);
    expect(visited.some((v) => v.includes('Races'))).toBe(true);
    expect(visited.some((v) => v.includes('RSI@home'))).toBe(true);
    expect(visited.some((v) => v.includes('Leaderboard'))).toBe(true);
    expect(errors).toEqual([]);
  });
});
