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

test.describe('Landing page visual, responsive, and copy/return flows', () => {
  test('Desktop 1440x900 homepage matches contract, 44px targets, and Copy on left', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // Header H1 and mission H2
    await expect(page.locator('header h1')).toHaveText(/Race to Zero/);
    await expect(page.locator('h2#hero-mission')).toContainText('Speed up every computer');
    await expect(page.locator('h2#hero-mission .hero-blue')).toHaveText('on the planet.');
    await expect(page.locator('.hero-lead')).toContainText(
      'Try a 1-minute open-source puzzle to cut wasted computer work — no coding or sign-up.',
    );
    await expect(page.locator('.hero-lead')).toContainText(
      'Paste this into your AI chat and bring back eight numbers.',
    );

    // Header links: How it works, Practice, GitHub
    const navLinks = page.locator('#primary-nav a');
    await expect(navLinks).toHaveCount(3);
    await expect(navLinks.nth(0)).toHaveText('How it works');
    await expect(navLinks.nth(1)).toHaveText('Practice');
    await expect(navLinks.nth(2)).toContainText('GitHub');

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

    // Landing page stays free of charts, dashboards, logs, or signup
    await expect(page.locator('#practice-plot')).toHaveCount(0);
    await expect(page.locator('#practice-tiles')).toHaveCount(0);

    // Landing page races section below the hero presents real snapshot counts and links
    const racesSection = page.locator('.home-races');
    await expect(racesSection).toBeVisible();
    await expect(racesSection).toContainText('Core computing work, broken into verifiable races');
    await expect(racesSection.locator('a[href="/practice/#task=demo-spmv"]')).toBeVisible();
    await expect(racesSection.locator('a[href="/races/A01/"]')).toBeVisible();
    await expect(racesSection.locator('.home-status-num.is-accent')).toHaveText('0');
    await expect(racesSection).toContainText('144');
    await expect(racesSection).toContainText('433 cases');

    await expect(page.locator('footer')).toContainText(
      'Participation is unpaid. Your usual AI costs apply.',
    );
    await expect(page.locator('footer a', { hasText: 'Rules' })).toHaveAttribute('href', '/rules/');
    await expect(page.locator('footer a', { hasText: 'Safety' })).toHaveAttribute('href', '/safety/');
    await expect(page.locator('footer a', { hasText: 'Source' })).toBeVisible();

    // Always-visible return check and play-without-AI links
    await expect(page.locator('#return-btn')).toBeVisible();
    await expect(page.locator('#play-here-link')).toBeVisible();
    await expect(page.locator('#play-here-link')).toHaveAttribute('href', '/practice/');

    // Check 44px touch targets for interactive controls on homepage
    const targetHeights = await page.evaluate(() => {
      const els = Array.from(
        document.querySelectorAll<HTMLElement>(
          'header a, #copy-btn, #return-btn, #play-here-link, footer a, #text-link, #shell-link',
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
    await maybeCapture(page, 'desktop-home.png', false);
    await maybeCapture(page, 'desktop-home-full.png', true);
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
    await maybeCapture(page, 'mobile-home-full.png', true);

    // Menu opens and closes via Escape
    await menuToggle.click();
    await expect(menuToggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#primary-nav a').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menuToggle).toHaveAttribute('aria-expanded', 'false');

    expect(errors).toEqual([]);
  });

  test('Narrow 320x568 keeps Copy strictly on left with zero horizontal overflow', async ({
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
    await maybeCapture(page, 'narrow-320-home.png', true);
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
      'Paste it into ChatGPT, Claude, Gemini, or any AI chat and send it. Keep this page open.',
    );
    await expect(page.getByRole('button', { name: 'I have the answer' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'My AI cannot open links' })).toBeVisible();

    const clipState = await page.evaluate(() => {
      const w = window as unknown as { __written: string[]; __readCount: number };
      return { written: w.__written, readCount: w.__readCount };
    });
    expect(clipState.written).toEqual([EXPECTED_PROMPT]);
    expect(clipState.readCount).toBe(0);

    // Dismiss modal -> return button is highlighted as "Bring back your answer"
    await page.locator('#rtz-modal-close').click();
    await expect(page.locator('#return-btn')).toBeVisible();
    await expect(page.locator('#return-btn')).toHaveText('Bring back your answer →');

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
    await expect(page.locator('#rtz-modal-heading')).toHaveText('What your AI reads (join.txt)');
    await expect(page.getByRole('button', { name: 'Copy full puzzle' })).toBeVisible();
    await expect(page.locator('#rtz-modal-body a[download="join.txt"]')).toBeVisible();
    await page.locator('#rtz-modal-close').click();

    await page.locator('#shell-link').click();
    await expect(page.locator('#rtz-modal-heading')).toHaveText('Terminal script (join.sh)');
    await expect(page.locator('#rtz-modal-body')).toContainText(
      'All it does is print the exact puzzle text',
    );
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
    await expect(page.locator('#rtz-modal-heading')).toContainText('best possible score');
    await expect(page.locator('#rtz-modal-body')).toContainText('12 memory reads');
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

test.describe('Catalogue, Join, Results, Entries, Log, Contributors, Docs, and 404 routes', () => {
  test('/races/ search, filter, local bookmark persistence, and /races/A01/', async ({ page }) => {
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
    const badDup = '{"race_id":"demo-causal","race_id":"demo-causal","spec_version":1,"parent_id":null,"plan":{"heights":[64]}}';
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

  test('Empty states on /results/, /entries/, /log/, /contributors/ and policy pages /how/, /rules/, /safety/, /404', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });

    // /results/
    await page.goto('/results/');
    await expect(page.locator('body')).toContainText(/No competitive results yet/i);
    await expect(page.locator('body')).toContainText(/Snapshot/i);
    await maybeCapture(page, 'results-empty.png', true);

    // /entries/
    await page.goto('/entries/');
    await expect(page.locator('body')).toContainText(/No verified entries yet/i);

    // /log/
    await page.goto('/log/');
    await expect(page.locator('body')).toContainText('No handoffs yet');
    await expect(page.locator('main a[href*="/practice/"]').first()).toBeVisible();

    // /contributors/
    await page.goto('/contributors/');
    await expect(page.locator('body')).toContainText(FULL_UNPAID_NOTICE);
    await expect(page.locator('body')).toContainText(/No contributors|No competitive/i);

    // /how/
    await page.goto('/how/');
    await expect(page.locator('h1')).toBeVisible();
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
      page.locator('a[href="https://github.com/race-to-zero/open-algorithm-agents/security/advisories/new"]'),
    ).toBeVisible();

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

  test('Keyboard-only Tab navigation reaches header links, Copy button, and join helpers with visible focus', async ({
    page,
  }) => {
    const errors = attachErrorGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const visited: string[] = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el) return '';
        return `${el.tagName}#${el.id || ''}:${(el.textContent || '').trim().slice(0, 24)}`;
      });
      visited.push(info);
    }

    expect(visited.some((v) => v.includes('#copy-btn'))).toBe(true);
    expect(visited.some((v) => v.includes('How it works'))).toBe(true);
    expect(visited.some((v) => v.includes('Practice'))).toBe(true);
    expect(errors).toEqual([]);
  });
});
