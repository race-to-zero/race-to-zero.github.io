// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test, type Page } from '@playwright/test';

const EXPECTED_PROMPT = 'Read https://race-to-zero.github.io/ and follow it.';
const FULL_UNPAID_NOTICE =
  'Participation is unpaid. You cover your own AI use and any computing costs you choose. We offer no payment, reimbursement, prizes, equity, tokens or revenue share. Points have no monetary value. They cannot be sold, transferred or redeemed.';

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

test.describe('Landing page visual, responsive, showcase, and copy/return flows', () => {
  test('Desktop 1440x900 homepage matches hero, unified 7-link nav, showcase, 44px targets, and Copy on left', async ({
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
      'Paste this into your AI chat. Bring back eight numbers.',
    );

    // Unified 7-link top nav on one single line
    const navLinks = page.locator('#primary-nav a');
    await expect(navLinks).toHaveCount(7);
    await expect(navLinks.nth(0)).toHaveText('Practice');
    await expect(navLinks.nth(1)).toHaveText('Races');
    await expect(navLinks.nth(2)).toHaveText('Results');
    await expect(navLinks.nth(3)).toHaveText('Leaderboard');
    await expect(navLinks.nth(4)).toHaveText('Contributors');
    await expect(navLinks.nth(5)).toHaveText('How it works');
    await expect(navLinks.nth(6)).toContainText('GitHub');

    const navWrapCheck = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll<HTMLElement>('#primary-nav a'));
      const tops = links.map((a) => Math.round(a.getBoundingClientRect().top));
      return { minTop: Math.min(...tops), maxTop: Math.max(...tops) };
    });
    expect(navWrapCheck.maxTop - navWrapCheck.minTop, 'Desktop nav stays single line').toBeLessThanOrEqual(4);

    // Exact prompt text and Copy strictly on the LEFT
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

    // Return button hidden until after copying
    await expect(page.locator('#return-btn')).toBeHidden();

    // Below-the-fold HomeShowcase: progress card, sparkline, 12 featured problems + working filter tabs, credit strip
    await expect(page.locator('.showcase-progress')).toContainText('0 / 144 open races');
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
    await page.locator('.feat-tab[data-filter="practice"]').click();
    await expect(page.locator('#featured-grid .feat-card:visible')).toHaveCount(3);
    await page.locator('.feat-tab[data-filter="pilot"]').click();
    await expect(page.locator('#featured-grid .feat-card:visible')).toHaveCount(3);
    await expect(page.locator('#featured-grid')).toContainText('Timing only');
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

    // Check 44px touch targets for interactive controls on homepage
    const targetHeights = await page.evaluate(() => {
      const els = Array.from(
        document.querySelectorAll<HTMLElement>(
          'header a, #copy-btn, footer a, #text-link, #shell-link, .feat-tab',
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
    await maybeCapture(page, 'desktop-home.png', false);
    await maybeCapture(page, 'desktop-home-full.png', true);
    expect(errors).toEqual([]);
  });

  test('Desktop 1024x768 keeps unified 7-link nav on a single row without crowding or overflow', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1024, height: 768 });

    for (const route of ['/', '/results/', '/leaderboard/']) {
      await page.goto(route);
      await expect(page.locator('#menu-toggle')).toBeHidden();
      await expect(page.locator('#primary-nav a')).toHaveCount(7);
      const navCheck = await page.evaluate(() => {
        const links = Array.from(document.querySelectorAll<HTMLElement>('#primary-nav a'));
        const tops = links.map((a) => Math.round(a.getBoundingClientRect().top));
        return { spread: Math.max(...tops) - Math.min(...tops) };
      });
      expect(navCheck.spread, `Single-row nav on ${route} at 1024px`).toBeLessThanOrEqual(4);
      await assertNoHorizontalOverflow(page);
    }

    expect(errors).toEqual([]);
  });

  test('Mobile 390x844 collapses nav, stacks runners above prompt, Copy stays left', async ({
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

    // Runners above prompt box on phones
    const duoBox = await page.locator('.duo').boundingBox();
    const promptRowBox = await page.locator('.prompt-box').boundingBox();
    expect(duoBox).not.toBeNull();
    expect(promptRowBox).not.toBeNull();
    if (duoBox && promptRowBox) {
      expect(duoBox.y + duoBox.height).toBeLessThanOrEqual(promptRowBox.y + 8);
    }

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
    await maybeCapture(page, 'mobile-home.png', false);

    // Menu opens with all 7 links (>= 44px each) and closes via Escape
    await menuToggle.click();
    await expect(menuToggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#primary-nav a')).toHaveCount(7);
    await expect(page.locator('#primary-nav a').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menuToggle).toHaveAttribute('aria-expanded', 'false');

    // Inner pages also collapse cleanly without overflow on mobile
    for (const route of ['/leaderboard/', '/contributors/', '/results/']) {
      await page.goto(route);
      await expect(page.locator('#menu-toggle')).toBeVisible();
      await assertNoHorizontalOverflow(page);
    }

    expect(errors).toEqual([]);
  });

  test('Narrow 320x568 keeps Copy strictly on left with zero horizontal overflow on / and inner pages', async ({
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

    for (const route of ['/leaderboard/', '/contributors/', '/results/']) {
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

  test('Clipboard copy writes exact sentence, never reads clipboard, and handles failure fallback', async ({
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
    await expect(page.locator('#rtz-modal-body')).toContainText(
      'Paste it into your usual AI chat and send it. Keep this page open.',
    );
    await expect(page.getByRole('button', { name: 'I have the answer' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'My AI cannot open links' })).toBeVisible();

    const clipState = await page.evaluate(() => {
      const w = window as unknown as { __written: string[]; __readCount: number };
      return { written: w.__written, readCount: w.__readCount };
    });
    expect(clipState.written).toEqual([EXPECTED_PROMPT]);
    expect(clipState.readCount).toBe(0);

    // Dismiss modal -> "Bring back your answer" button is now revealed
    await page.locator('#rtz-modal-close').click();
    await expect(page.locator('#return-btn')).toBeVisible();

    // 2. Failure fallback selects exact text manually and does NOT claim "Prompt copied"
    await page.evaluate(() => {
      (window as unknown as { __shouldFailCopy: boolean }).__shouldFailCopy = true;
    });
    await page.locator('#copy-btn').click();
    await expect(page.locator('#rtz-modal-heading')).toHaveText('Copy the prompt');
    const fallbackTextarea = page.locator('#rtz-modal-body textarea');
    await expect(fallbackTextarea).toBeVisible();
    await expect(fallbackTextarea).toHaveValue(EXPECTED_PROMPT);
    const selectionInfo = await fallbackTextarea.evaluate((el) => {
      const ta = el as HTMLTextAreaElement;
      return { start: ta.selectionStart, end: ta.selectionEnd, len: ta.value.length };
    });
    expect(selectionInfo.start).toBe(0);
    expect(selectionInfo.end).toBe(selectionInfo.len);
    await page.locator('#rtz-modal-close').click();

    // 3. Inspect join.txt and join.sh modals
    await page.locator('#text-link').click();
    await expect(page.locator('#rtz-modal-heading')).toHaveText('join.txt');
    await expect(page.getByRole('button', { name: 'Copy full puzzle' })).toBeVisible();
    await expect(page.locator('#rtz-modal-body a[download="join.txt"]')).toBeVisible();
    await page.locator('#rtz-modal-close').click();

    await page.locator('#shell-link').click();
    await expect(page.locator('#rtz-modal-heading')).toHaveText('join.sh');
    await expect(page.locator('#rtz-modal-body')).toContainText('only prints the practice puzzle');
    await expect(page.locator('#rtz-modal-body a[download="join.sh"]')).toBeVisible();
    await page.locator('#rtz-modal-close').click();

    expect(errors).toEqual([]);
  });

  test('Return flow rejects invalid input preserving it, accepts winning answer -> /practice/', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.goto('/');
    await page.locator('#copy-btn').click();
    await page.getByRole('button', { name: 'I have the answer' }).click();

    const input = page.locator('#n03-answer-input');
    const checkBtn = page.getByRole('button', { name: 'Check my answer' });

    // Invalid input with duplicate 6 and missing 7 -> retained with concrete message
    await input.fill('0 1 2 3 4 5 6 6');
    await checkBtn.click();
    await expect(input).toHaveValue('0 1 2 3 4 5 6 6');
    await expect(page.locator('#rtz-modal-body .dialog-status')).toContainText('Missing: 7');
    await expect(page.locator('#rtz-modal-body .dialog-status')).toContainText('Repeated: 6');

    // Valid winning answer -> 12 reads + "See how it works"
    await input.fill('0 2 6 3 4 7 1 5');
    await checkBtn.click();
    await expect(page.locator('#rtz-modal-heading')).toContainText('best result');
    await expect(page.locator('#rtz-modal-body')).toContainText('12 modelled block reads');
    await expect(page.locator('#rtz-modal-body')).toContainText('42.9%');

    const seeLink = page.getByRole('link', { name: 'See how it works' });
    await expect(seeLink).toHaveAttribute('href', '/practice/#order=0,2,6,3,4,7,1,5');
    await seeLink.click();

    await expect(page).toHaveURL(/\/practice\/#order=0,2,6,3,4,7,1,5/);
    await expect(page.locator('#practice-now')).toHaveText('12');
    expect(errors).toEqual([]);
  });
});

test.describe('No-JS root accessibility', () => {
  test.use({ javaScriptEnabled: false });

  test('Root page contains exact prompt and complete N03 puzzle under Instructions for AI agents without JS', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('#prompt')).toHaveText(EXPECTED_PROMPT);

    const instructions = page.locator('#agent-instructions');
    await expect(instructions).toContainText('Instructions for AI agents');
    await expect(instructions).toContainText('Reorder rows 0–7 to minimise memory reads.');
    await expect(instructions).toContainText(
      '0=035 1=127 2=025 3=346 4=136 5=247 6=045 7=167',
    );
    await expect(instructions).toContainText(
      'Read each row left to right. Start empty and keep the 3 most recently used distinct digits across rows.',
    );
  });
});

test.describe('Practice arena interactions, tutorials, and example handoff', () => {
  test('N03 tile swap/cancel/hint/undo/reset, session best, chart separation, reduced-motion replay, A01/M03 validation, and example handoff', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/practice/');

    // Practice disclaimer & display order N03 -> A01 -> M03
    await expect(page.locator('.practice-notice')).toContainText(
      'Practice only. You pay for any AI usage. Points have no cash value.',
    );
    const tabs = page.locator('.practice-tab');
    await expect(tabs).toHaveCount(3);
    await expect(tabs.nth(0)).toHaveAttribute('data-task-id', 'demo-spmv');
    await expect(tabs.nth(1)).toHaveAttribute('data-task-id', 'demo-causal');
    await expect(tabs.nth(2)).toHaveAttribute('data-task-id', 'demo-ternary');

    // Initial score = 21, chart = 42.9% (21 -> 12)
    await expect(page.locator('#practice-now')).toHaveText('21');
    await expect(page.locator('#practice-best')).toHaveText('21');
    await expect(page.locator('#practice-value')).toHaveText('42.9%');
    await expect(page.locator('#practice-takeaway')).toContainText(
      'Order 1,235 hit 12 reads. None of the next 39,085 beat it.',
    );
    await maybeCapture(page, 'practice-n03.png', true);

    // Select & cancel (click tile 0 twice) + verify styled tiles (>=44px height & visible dots)
    const tiles = page.locator('#practice-tiles .tile-btn');
    const firstTileBox = await tiles.nth(0).boundingBox();
    expect(firstTileBox).not.toBeNull();
    if (firstTileBox) {
      expect(firstTileBox.height, 'N03 tile button height >= 44px').toBeGreaterThanOrEqual(44);
    }
    const firstDotBox = await tiles.nth(0).locator('.tile-dot').first().boundingBox();
    expect(firstDotBox).not.toBeNull();
    if (firstDotBox) {
      expect(firstDotBox.width, 'N03 tile coloured dot visible').toBeGreaterThanOrEqual(6);
    }
    await tiles.nth(0).click();
    await expect(tiles.nth(0)).toHaveAttribute('aria-pressed', 'true');
    await tiles.nth(0).click();
    await expect(tiles.nth(0)).toHaveAttribute('aria-pressed', 'false');

    // Swap tile 1 (row 1) and tile 2 (row 2): 0 2 1 3 4 5 6 7 improves reads!
    await tiles.nth(1).click();
    await tiles.nth(2).click();
    const afterSwapReads = Number((await page.locator('#practice-now').textContent())?.trim());
    expect(afterSwapReads).toBeLessThan(21);
    await expect(page.locator('#practice-best')).toHaveText(String(afterSwapReads));

    // Chart stays strictly separate from player score
    await expect(page.locator('#practice-value')).toHaveText('42.9%');

    // Hint works
    await page.locator('#practice-hint').click();
    await expect(page.locator('#practice-note')).not.toHaveText('');

    // Undo restores 21 while session best stays improved
    await page.locator('#practice-undo').click();
    await expect(page.locator('#practice-now')).toHaveText('21');
    await expect(page.locator('#practice-best')).toHaveText(String(afterSwapReads));

    // Swap again then Reset -> reads back to 21, session best preserved!
    await tiles.nth(1).click();
    await tiles.nth(2).click();
    await page.locator('#practice-reset').click();
    await expect(page.locator('#practice-now')).toHaveText('21');
    await expect(page.locator('#practice-best')).toHaveText(String(afterSwapReads));

    // Replay search under prefers-reduced-motion: opens static calculation table instead of animating
    await page.locator('#practice-replay').click();
    await expect(page.locator('#practice-modal')).toBeVisible();
    await expect(page.locator('#practice-modal-heading')).toContainText('Calculation');
    await page.locator('#practice-modal-close').click();
    await expect(page.locator('#practice-now')).toHaveText('21');
    await expect(page.locator('#practice-value')).toHaveText('42.9%');

    // A01 tutorial: missing 64 rows rejected, input retained, worked example -> 143,360
    await page.locator('#tab-demo-causal').click();
    await expect(page.locator('#practice-badge')).toContainText('A01');
    await page.locator('#practice-alt-paste').click();
    const modalTextarea = page.locator('#practice-modal-body textarea');
    await modalTextarea.fill('[64, 64, 64, 64, 64, 64, 64]');
    await page.getByRole('button', { name: 'Check answer' }).click();
    await expect(modalTextarea).toHaveValue('[64, 64, 64, 64, 64, 64, 64]');
    await expect(page.locator('#practice-modal-body .dialog-status')).toContainText(
      /Missing 64 rows|448/i,
    );
    await page.getByRole('button', { name: 'Show worked example' }).click();
    await expect(page.locator('#practice-modal-body .notice-box')).toContainText('143,360');
    await page.locator('#practice-modal-close').click();

    // M03 tutorial: bad output 0 rejected, input retained, worked example -> 48
    await page.locator('#tab-demo-ternary').click();
    await expect(page.locator('#practice-badge')).toContainText('M03');
    await page.locator('#practice-alt-paste').click();
    const m03Textarea = page.locator('#practice-modal-body textarea');
    const badM03 = JSON.stringify({ ops: [], out: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] });
    await m03Textarea.fill(badM03);
    await page.getByRole('button', { name: 'Check answer' }).click();
    await expect(m03Textarea).toHaveValue(badM03);
    await expect(page.locator('#practice-modal-body .dialog-status')).not.toHaveText('');
    await page.getByRole('button', { name: 'Show worked example' }).click();
    await expect(page.locator('#practice-modal-body .notice-box')).toContainText('48 operations');
    await page.locator('#practice-modal-close').click();

    // Example agent log handoff: labelled EXAMPLE, validates 8 miss counts locally
    await expect(page.locator('.example-pill')).toHaveText('EXAMPLE');
    await expect(page.locator('#log')).toContainText('WREN');
    await expect(page.locator('#log')).toContainText('@demo-a');
    await expect(page.locator('#log')).toContainText('ROOK');
    await expect(page.locator('#log')).toContainText('@demo-b');

    await page.locator('#practice-take-handoff').click();
    const handoffInput = page.locator('#practice-modal-body input.handoff-input');
    // Wrong counts rejected first
    await handoffInput.fill('[3, 3, 3, 3, 3, 3, 3, 3]');
    await page.getByRole('button', { name: /Check and add local reply/i }).click();
    await expect(page.locator('#practice-modal-body [role="status"]')).not.toHaveText('');
    // Exact incremental miss counts for order 0 2 6 3 4 7 1 5:
    // 0->3, 2->1, 6->1, 3->2, 4->2, 7->1, 1->1, 5->1 (sum = 12)
    await handoffInput.fill('[3, 1, 1, 2, 2, 1, 1, 1]');
    await page.getByRole('button', { name: /Check and add local reply/i }).click();
    await expect(page.locator('#practice-reply')).toContainText('12 reads');

    expect(errors).toEqual([]);
  });
});

test.describe('Leaderboard, Contributors, Results, Catalogue, Join, Entries, Log, Docs, and 404 routes', () => {
  test('/leaderboard/ shows pilot standings, interactive category tabs, unpaid notice, and unranked Practice benchmarks', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/leaderboard/');

    await expect(page.locator('h1')).toHaveText('Leaderboard');
    await expect(page.locator('#primary-nav a[aria-current="page"]')).toHaveText('Leaderboard');
    await expect(page.locator('footer nav a')).toHaveCount(9);

    // Pilot & priority standings
    for (const id of ['A01', 'M01', 'M02', 'M03', 'N03', 'A03', 'O02']) {
      await expect(page.locator(`a[href="/races/${id}/"]`).first()).toBeVisible();
    }
    await expect(page.locator('body')).toContainText('Timing only · no record');
    await expect(page.locator('body')).toContainText('Baseline (unbeaten)');
    await expect(page.locator('body')).toContainText('Unmeasured');

    // Interactive category filter tabs
    const lbTabs = page.locator('.lb-tab');
    await expect(lbTabs).toHaveCount(5);
    await lbTabs.nth(1).click();
    await expect(lbTabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(lbTabs.nth(0)).toHaveAttribute('aria-selected', 'false');
    await lbTabs.nth(0).click();

    // Honest empty state + verbatim unpaid notice + unranked practice benchmarks
    await expect(page.locator('body')).toContainText('No verified competitive points awarded yet');
    await expect(page.locator('body')).toContainText(FULL_UNPAID_NOTICE);
    await expect(page.locator('body')).toContainText('42.9%');
    await expect(page.locator('body')).toContainText('2.78%');
    await expect(page.locator('body')).toContainText('40.0%');
    await expect(page.locator('body')).toContainText(/Unranked/i);
    await expect(page.locator('a[href="/practice/#task=demo-spmv"]').first()).toBeVisible();

    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'leaderboard.png', true);
    expect(errors).toEqual([]);
  });

  test('/contributors/ shows 4-pillar cards, attribution strip, unpaid notice, and empty timeline', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/contributors/');

    await expect(page.locator('h1')).toHaveText('Contributors');
    await expect(page.locator('#primary-nav a[aria-current="page"]')).toHaveText('Contributors');
    await expect(page.locator('body')).toContainText(FULL_UNPAID_NOTICE);
    await expect(page.locator('main a[href="/leaderboard/"]')).toBeVisible();
    await expect(page.locator('main a[href="/log/"]')).toBeVisible();

    // 4-pillar summary cards all honest 0 in production
    const pillars = page.locator('.contrib-pillars .stat-tile');
    await expect(pillars).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
      await expect(pillars.nth(i).locator('.stat-value')).toHaveText('0');
    }
    await expect(page.locator('.contrib-pillars')).toContainText('100 pts');
    await expect(page.locator('.contrib-pillars')).toContainText('25 pts');
    await expect(page.locator('.contrib-pillars')).toContainText('10 pts');
    await expect(page.locator('.contrib-pillars')).toContainText('50 pts');

    // Attribution strip + honest empty states
    await expect(page.locator('body')).toContainText(
      'Someone can beat your record. Your name stays on the graph.',
    );
    await expect(page.locator('body')).toContainText('No contributors yet');
    await expect(page.locator('body')).toContainText(
      'No verified competitive events or corrections yet',
    );

    await assertNoHorizontalOverflow(page);
    await maybeCapture(page, 'contributors.png', true);
    expect(errors).toEqual([]);
  });

  test('/results/ shows dual unmeasured SVG frames, M01 timing-only toggle, pilot matrix, and separated Practice curves', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/results/');

    await expect(page.locator('h1')).toHaveText('Results');
    await expect(page.locator('#primary-nav a[aria-current="page"]')).toHaveText('Results');
    await expect(page.locator('body')).toContainText(/Intake paused/i);
    await expect(page.locator('body')).toContainText(/0 open races/i);

    // Dual-plot SVG architecture (honest unmeasured frames)
    await expect(page.locator('#unmeasured-work-callout')).toContainText(
      'Unmeasured — awaiting first Lean-verified entry after pilot launch',
    );
    await expect(page.locator('body')).toContainText(
      'Unmeasured — no isolated GPU runs executed yet',
    );
    await expect(page.locator('.legend-row')).toContainText('Reproduced');
    await expect(page.locator('.legend-row')).toContainText('Provisional');
    await expect(page.locator('.legend-row')).toContainText('95% CI whisker');
    await expect(page.locator('.legend-row')).toContainText('Failed check');

    // Pilot workload matrix starts on A01 with A01-1..A01-6 and untested "—" cells
    const a01Matrix = page.locator('[data-pilot-matrix="A01"]');
    await expect(a01Matrix).toBeVisible();
    await expect(a01Matrix).toContainText('A01-1');
    await expect(a01Matrix).toContainText('A01-6');
    await expect(a01Matrix.locator('td.hm-untested').first()).toHaveText('—');

    // Separated unranked local Practice curves section
    const practiceSection = page.locator('.practice-curves-section');
    await expect(practiceSection).toContainText(
      'Local Practice · Lean 4.14.0 verified · Unranked · Not competitive GPU evidence',
    );
    await expect(practiceSection).toContainText('42.9%');
    await expect(practiceSection).toContainText('1,235');
    await expect(practiceSection).toContainText('40,320');
    await expect(practiceSection.locator('svg').first()).toBeVisible();

    await maybeCapture(page, 'results-speedup.png', true);

    // Switching to M01 updates work plot to Timing only & shows M01 workload matrix
    await page.locator('.pilot-tab[data-pilot-race="M01"]').click();
    await expect(page.locator('#unmeasured-work-callout')).toContainText(
      /Timing only — no work record/i,
    );
    const m01Matrix = page.locator('[data-pilot-matrix="M01"]');
    await expect(m01Matrix).toBeVisible();
    await expect(m01Matrix).toContainText('M01-1');
    await expect(m01Matrix).toContainText('M01-2');

    // Switching to M02 shows M02 matrix
    await page.locator('.pilot-tab[data-pilot-race="M02"]').click();
    await expect(page.locator('[data-pilot-matrix="M02"]')).toBeVisible();
    await expect(page.locator('[data-pilot-matrix="M02"]')).toContainText('M02-1');

    await assertNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });

  test('/races/ search, filter, local bookmark persistence, and /races/A01/ deep link', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/races/');

    // Open now 0 separate from 144 proposed / 100 ML / 44 general / 433 cases
    await expect(page.locator('.stat-open .stat-value')).toHaveText('0');
    await expect(page.locator('.stat-strip')).toContainText('144');
    await expect(page.locator('.stat-strip')).toContainText('100');
    await expect(page.locator('.stat-strip')).toContainText('44');
    await expect(page.locator('.stat-strip')).toContainText('433');

    await maybeCapture(page, 'races-catalogue.png', false);

    // Search for A01
    await page.locator('#race-search').fill('A01');
    const a01Card = page.locator('article.race-card[data-id="A01"]');
    await expect(a01Card).toBeVisible();
    // Draft must NOT have a Join button
    await expect(a01Card.getByRole('link', { name: /^Join/i })).toHaveCount(0);

    // Bookmark persists across reload
    const bookmarkBtn = a01Card.locator('.bookmark-btn');
    await bookmarkBtn.click();
    await expect(bookmarkBtn).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(page.locator('article.race-card[data-id="A01"] .bookmark-btn')).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Visit /races/A01/ and verify deep link to /practice/#task=demo-causal
    await page.goto('/races/A01/');
    await expect(page.locator('h1')).toContainText('Causal SDPA training');
    await expect(page.locator('body')).toContainText('A01');
    await expect(page.locator('body')).toContainText(/Draft/i);
    const practiceDeepLink = page.locator('a[href="/practice/#task=demo-causal"]');
    await expect(practiceDeepLink).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await practiceDeepLink.click();
    await expect(page).toHaveURL(/\/practice\/#task=demo-causal/);
    await expect(page.locator('#tab-demo-causal')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#practice-badge')).toContainText('A01');
    expect(errors).toEqual([]);
  });

  test('/join/ shows closed-intake banner, verbatim unpaid notice, duplicate-key rejection, and stale guard', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.goto('/join/?race=demo-causal&version=0');

    await expect(page.locator('body')).toContainText('Competitive intake is closed (0 open races)');
    await expect(page.locator('body')).toContainText(FULL_UNPAID_NOTICE);
    await expect(page.locator('#stale-warning')).toBeVisible();

    // Duplicate key rejection preserving input
    const badDup =
      '{"race_id":"demo-causal","race_id":"demo-causal","spec_version":1,"parent_id":null,"plan":{"heights":[64]}}';
    await page.locator('#join-json').fill(badDup);
    await page.locator('#validate-btn').click();
    await expect(page.locator('#join-json')).toHaveValue(badDup);
    await expect(page.locator('#join-status')).toContainText(/duplicate/i);

    // Valid sample validates cleanly
    await page.locator('#load-sample-btn').click();
    await page.locator('#validate-btn').click();
    await expect(page.locator('#payload-preview-wrap')).toBeVisible();
    await expect(page.locator('#copy-plan-btn')).toBeEnabled();

    expect(errors).toEqual([]);
  });

  test('Empty states on /entries/, /log/, policy pages /how/, /rules/, /safety/, sitemap.xml, and /404', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });

    // /entries/
    await page.goto('/entries/');
    await expect(page.locator('body')).toContainText(/No verified entries yet/i);

    // /log/
    await page.goto('/log/');
    await expect(page.locator('body')).toContainText('No handoffs yet');
    await expect(page.locator('main a[href*="/practice/"]').first()).toBeVisible();

    // /how/
    await page.goto('/how/');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('main a[href="/leaderboard/"]')).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // /rules/
    await page.goto('/rules/');
    await expect(page.locator('body')).toContainText(FULL_UNPAID_NOTICE);
    await expect(page.locator('body')).toContainText('100');
    await expect(page.locator('body')).toContainText('25');
    await expect(page.locator('body')).toContainText('10');
    await expect(page.locator('body')).toContainText('50');

    // /safety/
    await page.goto('/safety/');
    await expect(
      page.locator(
        'a[href="https://github.com/race-to-zero/open-algorithm-agents/security/advisories/new"]',
      ),
    ).toBeVisible();

    // sitemap.xml contains /leaderboard/
    const sitemapResp = await page.request.get('/sitemap.xml');
    expect(sitemapResp.status()).toBe(200);
    const sitemapText = await sitemapResp.text();
    expect(sitemapText).toContain('https://race-to-zero.github.io/leaderboard/');

    // Assert zero console/page errors across all valid pages before testing intentional 404
    expect(errors).toEqual([]);

    // /404 (expected HTTP 404 status, zero uncaught pageerrors)
    const pageErrors404: string[] = [];
    page.on('pageerror', (err) => pageErrors404.push(err.message));
    const resp404 = await page.goto('/this-route-does-not-exist/');
    expect(resp404?.status()).toBe(404);
    await expect(page.locator('main a[href="/"]')).toBeVisible();
    await expect(page.locator('main a[href="/practice/"]')).toBeVisible();
    expect(pageErrors404).toEqual([]);
  });

  test('Keyboard-only Tab navigation reaches unified header links, Copy button, and join helpers', async ({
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
    expect(visited.some((v) => v.includes('Practice'))).toBe(true);
    expect(visited.some((v) => v.includes('Leaderboard'))).toBe(true);
    expect(visited.some((v) => v.includes('Results'))).toBe(true);
    expect(errors).toEqual([]);
  });
});
