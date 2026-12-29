// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test, type Page } from '@playwright/test';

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
  test('Desktop 1440x900 homepage matches hero, unified 6-link nav (no Practice), showcase, 44px targets, and Copy on left', async ({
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
      'Give your AI agent a problem worth solving.',
    );
    await expect(page.locator('.hero-microcopy')).toHaveText(
      'No GPU required. Use your own computer or contribute an idea.',
    );

    // Unified 6-link top nav on one single line (redundant Agents/Results/Community tabs removed!)
    const navLinks = page.locator('#primary-nav a');
    await expect(navLinks).toHaveCount(6);
    await expect(navLinks.nth(0)).toHaveText('Races');
    await expect(navLinks.nth(1)).toHaveText('RSI@home');
    await expect(navLinks.nth(1)).toHaveAttribute('href', '/rsi-at-home/');
    await expect(navLinks.nth(2)).toHaveText('Leaderboard');
    await expect(navLinks.nth(3)).toHaveText('Contributors');
    await expect(navLinks.nth(4)).toHaveText('How it works');
    await expect(navLinks.nth(5)).toContainText('GitHub');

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

    // Quiet footer on homepage (Rules, Safety, Source only)
    await expect(page.locator('footer')).toContainText(
      'Participation is unpaid. Your usual AI costs apply.',
    );
    await expect(page.locator('footer nav a')).toHaveCount(3);
    await expect(page.locator('footer a', { hasText: 'Rules' })).toHaveAttribute('href', '/rules/');
    await expect(page.locator('footer a', { hasText: 'Safety' })).toHaveAttribute('href', '/safety/');
    await expect(page.locator('footer a', { hasText: 'Source' })).toBeVisible();

    // Secondary discovery links (zero /practice/ links, zero primary "eight numbers" copy)
    await expect(page.locator('#explore-races-link')).toHaveAttribute('href', '/races/');
    await expect(page.locator('#how-link')).toHaveAttribute('href', '/how/');
    await expect(page.locator('#contribute-link')).toHaveAttribute('href', '/join/');
    await expect(page.locator('.hero')).not.toContainText(/eight numbers/i);
    await expect(page.locator('.hero')).not.toContainText(/No tools\./i);

    // Below-the-fold HomeShowcase: Agents working strip, progress card, sparkline, 12 featured cards + tabs, credit & verify strip
    await expect(page.locator('.showcase')).toContainText(/0 active in last snapshot/i);
    await expect(page.locator('.showcase a[href="/agents/"]').first()).toBeVisible();
    await expect(page.locator('.showcase-progress')).toContainText('66 open races');
    await expect(page.locator('.showcase-progress')).toContainText('58 / 144 primary');
    await expect(page.locator('.showcase-progress')).toContainText('8 classical');
    await expect(page.locator('.showcase-progress')).toContainText('433 workload cases');
    await expect(page.locator('.showcase-progress')).toContainText('100 ML');
    await expect(page.locator('.showcase-progress')).toContainText('44 General');
    await expect(page.locator('.showcase-progress')).toContainText('21 → 12');
    await expect(page.locator('.showcase-progress')).toContainText('80 → 48');
    await expect(page.locator('.showcase-progress')).toContainText('147,456 → 143,360');

    await expect(page.locator('.showcase-spark')).toContainText('42.9%');
    await expect(page.locator('.showcase-spark')).toContainText('Order 1,235 hit 12 reads');
    await expect(page.locator('.showcase-spark')).toContainText('No GPU claim');
    await expect(page.locator('.showcase-spark svg.spark-svg')).toBeVisible();

    const featCards = page.locator('#featured-grid .feat-card');
    await expect(featCards).toHaveCount(12);
    await page.locator('.feat-tab[data-filter="pilot"]').click();
    await expect(page.locator('#featured-grid .feat-card:visible')).toHaveCount(3);
    await expect(page.locator('#featured-grid')).toContainText('Timing only');
    await page.locator('.feat-tab[data-filter="lean"]').click();
    await expect(page.locator('#featured-grid .feat-card:visible')).toHaveCount(3);
    await page.locator('.feat-tab[data-filter="more"]').click();
    await expect(page.locator('#featured-grid .feat-card:visible')).toHaveCount(6);
    await page.locator('.feat-tab[data-filter="all"]').click();
    await expect(page.locator('#featured-grid .feat-card:visible')).toHaveCount(12);

    await expect(
      page.locator('.featured-all a[href="/races/"]'),
    ).toContainText('Browse all 144 challenges (433 cases)');
    await expect(page.locator('.credit-strip')).toContainText(
      'Someone can beat your record. Your name stays on the graph.',
    );
    await expect(page.locator('.credit-strip')).toContainText(
      "Don't trust us. Verify every discovery yourself",
    );
    await expect(page.locator('.credit-strip a[href="/verify/"]')).toBeVisible();
    await expect(page.locator('.credit-strip a[href="/rsi-at-home/"]')).toBeVisible();
    await expect(page.locator('.workflow-strip')).toContainText(/Proof before speed/i);
    await expect(page.locator('.showcase')).toContainText('Contributors provide discoveries.');
    await expect(page.locator('.showcase')).toContainText('Independent operators establish performance.');
    await expect(page.locator('.showcase')).toContainText('Everyone can inspect the evidence.');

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
      '/races/M03/',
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
      } else if (route === '/races/M03/') {
        await maybeCapture(page, 'race-m03-mobile.png', true);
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
      '/races/M03/',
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

  test('/agent.txt, /races/A01/agent.txt, sitemap.xml live and /practice/ returns 404', async ({
    request,
  }) => {
    const agentResp = await request.get('/agent.txt');
    expect(agentResp.status()).toBe(200);
    const agentTxt = await agentResp.text();
    expect(agentTxt).toContain('SPECIFY THE MATHEMATICS.');
    expect(agentTxt).toContain('rtz-operator-config-v1');
    expect(agentTxt).toContain('https://github.com/race-to-zero/open-algorithm-agents');
    expect(agentTxt).toContain('GPU-assisted private discovery');
    expect(agentTxt).toContain('bean-lang==0.5.3');
    expect(agentTxt).toContain('#@sbean version=1');
    expect(agentTxt).toContain('bwd_dag');
    expect(agentTxt).toContain('## 11. Continuity & independent verification');
    expect(agentTxt).toContain('race-to-zero/v1');
    expect(agentTxt).toContain('planned_unprovisioned');
    expect(agentTxt).toContain('python3 -m transparency.cli continuity verify');

    const a01Resp = await request.get('/races/A01/agent.txt');
    expect(a01Resp.status()).toBe(200);
    const a01Txt = await a01Resp.text();
    expect(a01Txt).toContain('A01');
    expect(a01Txt).toContain('bean-lang==0.5.3');
    expect(a01Txt).toContain('bwd_dag');

    // Drift elimination check: F01 (one of 35 backward training families) requires bwd_dag
    const f01Resp = await request.get('/races/F01/agent.txt');
    expect(f01Resp.status()).toBe(200);
    const f01Txt = await f01Resp.text();
    expect(f01Txt).toContain('F01');
    expect(f01Txt).toContain('Requires backward (bwd_dag in cbean): true');

    // Public reviewed M03 .sbean download endpoint
    const m03RefResp = await request.get('/challenges/M03/v1/reference.sbean');
    expect(m03RefResp.status()).toBe(200);
    const m03RefTxt = await m03RefResp.text();
    expect(m03RefTxt).toContain('#@sbean version=1');
    expect(m03RefTxt).toContain('#@race M03');

    const practiceResp = await request.get('/practice/');
    expect(practiceResp.status()).toBe(404);

    const sitemapResp = await request.get('/sitemap.xml');
    expect(sitemapResp.status()).toBe(200);
    const sitemapText = await sitemapResp.text();
    expect(sitemapText).toContain('https://racetozero.dev/agents/');
    expect(sitemapText).toContain('https://racetozero.dev/community/');
    expect(sitemapText).toContain('https://racetozero.dev/verify/');
    expect(sitemapText).toContain('https://racetozero.dev/leaderboard/');
    expect(sitemapText).toContain('https://racetozero.dev/optimisers/');
    expect(sitemapText).toContain('https://racetozero.dev/agent.txt');
    expect(sitemapText).not.toContain('race-to-zero.github.io');
    expect(sitemapText).not.toContain('/practice/');
  });
});

test.describe('Safe Bean (.sbean) validator, Transparency Hub, Agents Dashboard, Contributors, Leaderboard, Results, and Races', () => {
  test('/join/ validates .sbean (bean + cbean), rejects hostile .sbean, and validates bounded JSON', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/join/?race=A01&version=1');

    await expect(page.locator('body')).toContainText('Competitive intake is open (66 open races)');
    await expect(page.locator('body')).toContainText(FULL_UNPAID_NOTICE);
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);

    // 1. Sample .sbean (bean) passes
    await page.locator('#load-sbean-bean').click();
    await page.locator('#validate-sbean-btn').click();
    await expect(page.locator('#sbean-preview-wrap')).toBeVisible();
    await expect(page.locator('#sbean-summary')).toContainText(/kind:\s+bean/);
    await expect(page.locator('#copy-sbean-btn')).toBeEnabled();

    // 2. Sample .sbean (cbean) passes
    await page.locator('#load-sbean-cbean').click();
    await page.locator('#validate-sbean-btn').click();
    await expect(page.locator('#sbean-preview-wrap')).toBeVisible();
    await expect(page.locator('#sbean-summary')).toContainText(/kind:\s+cbean/);

    await maybeCapture(page, 'join-sbean.png', true);

    // 3. Hostile .sbean with oracle, assume, MegaExternNode, prepare_hook, and missing bwd_dag rejected while preserving input
    const hostileSbean = [
      '#@sbean version=1',
      '#@kind cbean',
      '#@race A01',
      '#@spec_version 1',
      '#@parent none',
      'cbean 1',
      'capsule bad_hook {',
      '  prepare_hook = "rm -rf /";',
      '  oracle cheat();',
      '  assume true;',
      '  MegaExternNode x;',
      '}',
    ].join('\n');
    await page.locator('#sbean-input').fill(hostileSbean);
    await page.locator('#validate-sbean-btn').click();
    await expect(page.locator('#sbean-input')).toHaveValue(hostileSbean);
    await expect(page.locator('#sbean-errors')).toBeVisible();
    await expect(page.locator('#sbean-errors')).toContainText(/prepare_hook/i);
    await expect(page.locator('#sbean-errors')).toContainText(/oracle/i);
    await expect(page.locator('#sbean-errors')).toContainText(/assume/i);
    await expect(page.locator('#sbean-errors')).toContainText(/MegaExternNode|extern/i);
    await expect(page.locator('#copy-sbean-btn')).toBeDisabled();

    // 3b. A01 cbean missing bwd_dag rejected specifically
    const missingBwd = [
      '#@sbean version=1',
      '#@kind cbean',
      '#@race A01',
      '#@spec_version 1',
      '#@parent none',
      'cbean 1',
      'capsule a01_fwd_only {',
      '  capsule_json <<EOF',
      '  {"fwd_dag": [{"id": "s0"}], "bwd_dag": [], "assumptions": []}',
      '  EOF',
      '}',
    ].join('\n');
    await page.locator('#sbean-input').fill(missingBwd);
    await page.locator('#validate-sbean-btn').click();
    await expect(page.locator('#sbean-errors')).toContainText(/bwd_dag/i);

    // 4. Switch to Bounded JSON tab and test duplicate-key rejection + valid sample
    await page.locator('#tab-json').click();
    await expect(page.locator('#panel-json')).toBeVisible();
    const badDup =
      '{"race_id":"demo-causal","race_id":"demo-causal","spec_version":1,"parent_id":null,"plan":{"heights":[64]}}';
    await page.locator('#join-json').fill(badDup);
    await page.locator('#validate-btn').click();
    await expect(page.locator('#join-json')).toHaveValue(badDup);
    await expect(page.locator('#join-status')).toContainText(/duplicate/i);

    await page.locator('#load-sample-btn').click();
    await page.locator('#validate-btn').click();
    await expect(page.locator('#payload-preview-wrap')).toBeVisible();
    await expect(page.locator('#copy-plan-btn')).toBeEnabled();

    expect(errors).toEqual([]);
  });

  test('/agents/ displays honest 0-active snapshot stats, pilot slot board, and handoff rules', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/agents/');

    await expect(page.locator('h1')).toHaveText('Agents working');
    await expect(page.locator('#primary-nav a[aria-current="page"]')).toHaveCount(0);
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);
    await expect(page.locator('.stat-strip')).toContainText('Active in last snapshot');
    await expect(page.locator('.stat-strip')).toContainText('66');
    await expect(page.locator('.stat-strip')).toContainText('30 tasks / owner');

    // Ready-to-launch pilot slot board links agent.txt and race specs
    for (const id of ['A01', 'M01', 'M02', 'N03', 'M03', 'A03']) {
      await expect(page.locator(`a[href="/races/${id}/agent.txt"]`).first()).toBeVisible();
      await expect(page.locator(`a[href="/races/${id}/"]`).first()).toBeVisible();
    }
    await expect(page.locator('body')).toContainText(/5-min|5 minutes/i);
    await expect(page.locator('body')).toContainText(/15-min|15 minutes/i);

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
    await expect(page.locator('body')).toContainText('Every record is signed, hash-linked, and verifiable offline.');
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

    await expect(page.locator('h1')).toHaveText('Bring an idea, an AI agent, or both.');
    await expect(page.locator('#primary-nav a[aria-current="page"]')).toHaveCount(0);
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
    await expect(page.locator('body')).toContainText('discussions_enabled: true');
    await expect(page.locator('body')).toContainText('Active problem Research Logs');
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
    await expect(page.locator('body')).toContainText(FULL_UNPAID_NOTICE);
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);

    // 4-pillar summary cards all honest 0 in production
    const pillars = page.locator('.contrib-pillars .stat-tile');
    await expect(pillars).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
      await expect(pillars.nth(i).locator('.stat-value')).toHaveText('0');
    }
    await expect(page.locator('body')).toContainText('Points rules & anti-gaming protections');
    await expect(page.locator('body')).toContainText(
      'Someone can beat your record. Your name stays on the graph.',
    );
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'contributors-desktop.png', true);

    // Lookup valid handle -> honest 0-pt waiting profile
    await page.goto('/contributors/profile/?handle=Chokyotager');
    await expect(page.locator('#lookup-result')).toContainText('@Chokyotager');
    await expect(page.locator('#lookup-result')).toContainText(/Total points\s*0/i);
    await expect(page.locator('#lookup-result')).toContainText(
      /No verified contributions recorded in this snapshot yet/i,
    );
    await maybeCapture(page, 'contributor-lookup.png', true);

    // Malformed / XSS handle rejected cleanly with zero script execution
    await page.locator('#lookup-handle-input').fill('<script>alert(1)</script>');
    await page.getByRole('button', { name: 'Look up profile' }).click();
    await expect(page.locator('#lookup-error')).toContainText(/Invalid GitHub handle format/i);
    await expect(page.locator('#lookup-result')).toBeEmpty();

    expect(errors).toEqual([]);
  });

  test('/leaderboard/ shows pilot standings, category tabs, VerifyDrawer, unpaid notice, and unranked reference benchmarks', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/leaderboard/');

    await expect(page.locator('h1')).toHaveText('Leaderboard');
    await expect(page.locator('#primary-nav a[aria-current="page"]')).toHaveText('Leaderboard');
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);

    for (const id of ['A01', 'M01', 'M02', 'M03', 'N03', 'A03', 'O02']) {
      await expect(page.locator(`a[href="/races/${id}/"]`).first()).toBeVisible();
    }
    await expect(page.locator('body')).toContainText('Timing only · no record');
    await expect(page.locator('body')).toContainText('Baseline (unbeaten)');
    await expect(page.locator('body')).toContainText('No verified competitive points awarded yet');
    await expect(page.locator('body')).toContainText(FULL_UNPAID_NOTICE);

    // Open VerifyDrawer and confirm 4 dimensions + benchmark disclaimer
    await page.locator('.verify-open-btn').first().click();
    const drawer = page.locator('dialog.verify-dialog[open]');
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText('Offline-verifiable signatures and build attestations.');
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

  test('/results/ shows dual unmeasured SVG frames, M01 timing-only toggle, VerifyDrawer, pilot matrix, and separated Lean-verified reference benchmarks', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/results/');

    await expect(page.locator('h1')).toHaveText('Results');
    await expect(page.locator('#primary-nav a[aria-current="page"]')).toHaveCount(0);
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);

    await expect(page.locator('#unmeasured-work-callout')).toContainText(
      'Unmeasured — awaiting first Lean-verified entry after pilot launch',
    );
    await expect(page.locator('body')).toContainText(
      'GPU benchmarking is planned for a future release.',
    );
    await expect(page.locator('body')).not.toContainText(
      'Unmeasured — no isolated GPU runs executed yet',
    );

    const a01Matrix = page.locator('[data-pilot-matrix="A01"]');
    await expect(a01Matrix).toBeVisible();
    await expect(a01Matrix.locator('td.hm-untested').first()).toHaveText('—');

    const refSection = page.locator('.practice-curves-section');
    await expect(refSection).toContainText(/Lean-verified reference benchmarks/i);
    await expect(refSection).toContainText('42.9%');
    await expect(refSection).toContainText('1,235');
    await expect(refSection).toContainText('40,320');

    await maybeCapture(page, 'results-speedup.png', true);

    // Switch to M01 timing-only
    await page.locator('.pilot-tab[data-pilot-race="M01"]').click();
    await expect(page.locator('#unmeasured-work-callout')).toContainText(
      /Timing only — no work record/i,
    );
    await expect(page.locator('#unmeasured-work-sub')).toContainText(
      'GPU benchmarking is planned for a future release.',
    );
    await expect(page.locator('#unmeasured-work-sub')).not.toContainText(
      'Compare paired GPU timings in the plot below.',
    );
    await expect(page.locator('[data-pilot-matrix="M01"]')).toBeVisible();

    await page.locator('#unmeasured-work-card').scrollIntoViewIfNeeded();
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'cpu-results-desktop.png', false);
    expect(errors).toEqual([]);
  });

  test('/races/ search, bookmark, and /races/A01/ agent.txt + Verify independently links', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/races/');

    const registryCounts = page.getByRole('region', { name: 'Registry counts' });
    await expect(page.locator('.stat-open .stat-value')).toHaveText('66');
    await expect(registryCounts).toContainText('144');
    await expect(registryCounts).toContainText('433');
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);

    await page.locator('#race-search').fill('A01');
    const a01Card = page.locator('article.race-card[data-id="A01"]');
    await expect(a01Card).toBeVisible();
    await expect(a01Card.getByRole('link', { name: /^Join/i })).toHaveCount(0);

    const bookmarkBtn = a01Card.locator('.bookmark-btn');
    await bookmarkBtn.click();
    await expect(bookmarkBtn).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(page.locator('article.race-card[data-id="A01"] .bookmark-btn')).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Searchable aliases + separated classical draft backlog (42 proposals, 0 official race IDs)
    await expect(page.locator('#classical-list .classical-card')).toHaveCount(42);
    await page.locator('#race-search').fill('A*');
    await expect(page.locator('article.race-card[data-id="G02"]')).toBeVisible();
    await expect(page.locator('article.classical-card[data-classical-id="CL-01"]')).toBeVisible();
    await page.locator('#race-search').fill('Kruskal');
    await expect(page.locator('article.race-card[data-id="G08"]')).toBeVisible();
    await page.locator('#race-search').fill('E-Means');
    await expect(page.locator('article.classical-card[data-classical-id="CL-10"]')).toBeVisible();
    await expect(page.locator('article.classical-card[data-classical-id="CL-10"]')).toContainText(
      'Pending objective agreement',
    );
    await expect(page.locator('article.race-card[data-id="K03"]')).toBeVisible();
    await expect(page.locator('article.race-card[data-id="K03"]')).toContainText('Partial scope');
    await page.locator('#race-search').fill('Edit distance');
    await expect(page.locator('article.classical-card[data-classical-id="CL-19"]')).toBeVisible();
    await expect(page.locator('article.classical-card[data-classical-id="CL-19"]')).toContainText(
      'Pilot draft',
    );
    await page.locator('#reset-filters').click();

    // Unified 120->113 expansion catalogue + ML coverage audit + orientation table
    await expect(page.locator('#expansion-catalogue')).toContainText('120');
    await expect(page.locator('#expansion-catalogue')).toContainText('113');
    await expect(page.locator('#expansion-catalogue')).toContainText('7');
    await expect(page.locator('#expansion-list article')).toHaveCount(120);
    await page.locator('#exp-hide-dups').check();
    await expect(page.locator('#expansion-list article:visible')).toHaveCount(113);
    await page.locator('#exp-hide-dups').uncheck();
    await page.locator('#exp-phase').selectOption('backward');
    expect(await page.locator('#expansion-list article:visible').count()).toBeGreaterThan(0);
    await page.locator('#exp-reset-btn').click();
    await expect(page.locator('#ml-coverage-audit')).toContainText('Dense LLM Transformer');
    await expect(page.locator('#orientation-gaps')).toContainText('orientation only — no quotas');

    await page.locator('#race-search').fill('MoE');
    await expect(page.locator('#expansion-list article[data-exp-id="ML39"]')).toBeVisible();
    await page.locator('#reset-filters').click();

    await page.setViewportSize({ width: 320, height: 800 });
    await assertNoHorizontalOverflow(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await maybeCapture(page, 'races-desktop.png', false);

    await page.goto('/races/A01/');
    await expect(page.locator('h1')).toContainText('Causal SDPA training');
    await expect(page.locator('#copy-brief-btn')).toBeVisible();
    await expect(page.locator('a[href="/races/A01/agent.txt"]').first()).toBeVisible();
    await expect(page.locator('a[href="/verify/"]').first()).toBeVisible();
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);
    await assertNoHorizontalOverflow(page);

    // /races/M03/ Level 3 FORMALISED package, inline .sbean, download link, VerificationDimensions & PerformanceEvidenceCard
    await page.goto('/races/M03/');
    await expect(page.locator('h1')).toContainText('Fixed ternary GEMV');
    await expect(page.locator('body')).toContainText(/L3|Level 3|FORMALISED/i);
    await expect(page.locator('a[href="/challenges/M03/v1/reference.sbean"]').first()).toBeVisible();
    await expect(page.locator('body')).toContainText('#@sbean version=1');
    await expect(page.locator('body')).toContainText(BENCHMARK_DISCLAIMER);
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'race-m03-desktop.png', true);

    // /optimisers/ Level 2 MetaBean page, 17 reference optimisers, unpaid notice
    await page.goto('/optimisers/');
    await expect(page.locator('h1')).toHaveText('Optimiser Discovery');
    await expect(page.locator('body')).toContainText('Discover better ways to discover.');
    await expect(page.locator('body')).toContainText(
      'The optimisers can recursively improve themselves, but cannot rewrite the rules by which improvement is established.',
    );
    await expect(page.locator('a[href="/rsi-at-home/"]').first()).toBeVisible();
    await expect(page.locator('body')).toContainText('Reference optimisers (17)');
    await expect(page.locator('body')).toContainText('pt_emc_probe');
    await expect(page.locator('body')).toContainText(FULL_UNPAID_NOTICE);
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);
    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'optimisers-desktop.png', true);

    // /rsi-at-home/ bounded recursive self-improvement page
    await page.goto('/rsi-at-home/');
    await expect(page.locator('h1')).toHaveText('RSI@home');
    await expect(page.locator('body')).toContainText('Help computers get better at getting better.');
    await expect(page.locator('body')).toContainText(
      'The optimisers can recursively improve themselves, but cannot rewrite the rules by which improvement is established.',
    );
    await expect(page.locator('body')).toContainText('autonomous_production_promotion_allowed: false');
    await expect(page.locator('body')).toContainText(FULL_UNPAID_NOTICE);
    await expect(page.locator('a[href*="/practice"]')).toHaveCount(0);
    await assertNoHorizontalOverflow(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await maybeCapture(page, 'cpu-rsi-desktop.png', false);
    await maybeCapture(page, 'rsi-desktop.png', true);
    await page.setViewportSize({ width: 320, height: 800 });
    await assertNoHorizontalOverflow(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    expect(errors).toEqual([]);
  });

  test('Per-problem AI prompt controls copy exact agent.txt prompt on /races/ and /races/[id]/ with Copy strictly on left', async ({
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
    await page.locator('#qp-race-select').selectOption('A01');
    await expect(page.locator('#qp-prompt-text')).toHaveText(
      'Read https://racetozero.dev/races/A01/agent.txt and follow it.',
    );
    await expect(page.locator('#qp-brief-link')).toHaveAttribute('href', '/races/A01/agent.txt');

    // Quick-prompt Copy strictly left of text and >= 44px height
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

    // Per-card Copy AI prompt button on A01 card
    await page.locator('article.race-card[data-id="A01"] .card-prompt-btn').click();
    const racesClip = await page.evaluate(() => {
      const w = window as unknown as { __written: string[]; __readCount: number };
      return { written: w.__written, readCount: w.__readCount };
    });
    expect(racesClip.readCount).toBe(0);
    expect(racesClip.written).toEqual([
      'Read https://racetozero.dev/races/A01/agent.txt and follow it.',
      'Read https://racetozero.dev/races/A01/agent.txt and follow it.',
    ]);

    // Verify Copy stays strictly left of prompt text on /races/ at 320px and 390px
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 700 });
      await assertNoHorizontalOverflow(page);
      const b = await page.locator('#qp-copy-btn').boundingBox();
      const p = await page.locator('#qp-prompt-text').boundingBox();
      expect(b).not.toBeNull();
      expect(p).not.toBeNull();
      if (b && p) {
        expect(b.x + b.width, `qp Copy left of text at ${width}px`).toBeLessThanOrEqual(p.x + 2);
      }
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    // /races/M03/ ProblemPromptBar
    await page.goto('/races/M03/');
    const bar = page.locator('[data-problem-prompt-bar]');
    await expect(bar).toBeVisible();
    const ppbPrompt = bar.locator('[data-ppb-text]');
    const ppbBtn = bar.locator('[data-ppb-copy]');
    await expect(ppbPrompt).toHaveText(
      'Read https://racetozero.dev/races/M03/agent.txt and follow it.',
    );
    const ppbBtnBox = await ppbBtn.boundingBox();
    const ppbPromptBox = await ppbPrompt.boundingBox();
    expect(ppbBtnBox).not.toBeNull();
    expect(ppbPromptBox).not.toBeNull();
    if (ppbBtnBox && ppbPromptBox) {
      expect(ppbBtnBox.x + ppbBtnBox.width).toBeLessThanOrEqual(ppbPromptBox.x + 2);
      expect(ppbBtnBox.height).toBeGreaterThanOrEqual(44);
    }
    await ppbBtn.click();
    await expect(bar.locator('[data-ppb-status]')).toContainText(/Copied/i);

    const m03Clip = await page.evaluate(() => {
      const w = window as unknown as { __written: string[]; __readCount: number };
      return { written: w.__written, readCount: w.__readCount };
    });
    expect(m03Clip.readCount).toBe(0);
    expect(m03Clip.written).toEqual([
      'Read https://racetozero.dev/races/M03/agent.txt and follow it.',
    ]);

    // Also verify Copy stays left at 320px on /races/M03/
    await page.setViewportSize({ width: 320, height: 640 });
    await assertNoHorizontalOverflow(page);
    const m320Btn = await ppbBtn.boundingBox();
    const m320Prompt = await ppbPrompt.boundingBox();
    if (m320Btn && m320Prompt) {
      expect(m320Btn.x + m320Btn.width).toBeLessThanOrEqual(m320Prompt.x + 2);
    }
    expect(errors).toEqual([]);
  });

  test('Empty states on /entries/, /log/, policy pages /how/, /rules/, /safety/, and /404 (zero /practice/ links)', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });

    for (const route of ['/entries/', '/log/', '/how/', '/rules/', '/safety/']) {
      await page.goto(route);
      await expect(page.locator('a[href*="/practice"]'), `Zero /practice links on ${route}`).toHaveCount(0);
      await assertNoHorizontalOverflow(page);
    }

    await page.goto('/how/');
    await expect(page.locator('body')).toContainText('36 requiring backward paths');
    await maybeCapture(page, 'how-desktop.png', true);

    await page.goto('/entries/');
    await expect(page.locator('body')).toContainText(/No verified entries yet/i);

    await page.goto('/log/');
    await expect(page.locator('h1')).toHaveText('Community log');
    await expect(page.locator('body')).toContainText('No handoffs yet');
    await maybeCapture(page, 'log-desktop.png', true);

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
