// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from '@playwright/test';

const REQUIRED_FOUNDER_TERMS = [
  'phone',
  'algorithm',
  'AI',
  'drug discovery',
  'climate model',
  'molecular sim',
  'robot',
];

const OPENING_DELAYS = [520, 440, 370, 310, 260, 220, 185];

function stepDurationMs(idx: number): number {
  if (idx < OPENING_DELAYS.length) return OPENING_DELAYS[idx]!;
  if (idx <= 78) {
    const t = (idx - 6) / 72;
    return Math.max(75, Math.round(185 * Math.pow(75 / 185, t)));
  }
  return Math.round(75 + (460 - 75) * Math.pow((idx - 78) / 20, 2));
}

test.describe('Landing page hero word rotator (100 targets, once per load, smooth deceleration, single line)', () => {
  test('Initial SSR/no-JS heading preserves exact mission text and sr-only accessibility', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const h2 = page.locator('h2#hero-mission');
    await expect(h2).toContainText('Speed up every computer');
    await expect(h2.locator('.hero-blue')).toHaveText('on the planet.');
    await expect(h2.locator('.sr-only')).toHaveText('computer');

    const rotator = page.locator('#hero-rotator');
    await expect(rotator).toHaveAttribute('aria-hidden', 'true');
    await expect(rotator).toHaveText('computer');
  });

  test('Runs 100 unique <=15-char targets ONCE, decelerates smoothly, and stops permanently on computer', async ({
    page,
  }) => {
    const baseTime = new Date('2026-12-29T00:00:00Z');
    await page.clock.install({ time: baseTime });
    await page.clock.pauseAt(baseTime);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    await page.evaluate(() => {
      const el = document.getElementById('hero-rotator');
      const log: Array<{ text: string; at: number }> = [];
      (window as unknown as { __rotLog: typeof log }).__rotLog = log;
      if (!el) return;
      const obs = new MutationObserver(() => {
        log.push({
          text: (el.textContent || '').trim(),
          at: Date.now(),
        });
      });
      obs.observe(el, { childList: true, characterData: true, subtree: true });
    });

    const rotator = page.locator('#hero-rotator');
    await expect(rotator).toHaveText('computer');

    // Run full initial dwell (1200ms) + all 99 transitions + extra 10,000ms to confirm permanent stop.
    const totalRunMs =
      1200 +
      Array.from({ length: 99 }, (_, i) => stepDurationMs(i)).reduce((a, b) => a + b, 0) +
      10000;
    await page.clock.runFor(totalRunMs);

    const log = await page.evaluate(
      () =>
        (window as unknown as { __rotLog: Array<{ text: string; at: number }> }).__rotLog,
    );

    // Strictly 100 mutations (0..99) — never loops!
    expect(log).toHaveLength(100);
    const seen = log.map((e) => e.text);
    expect(new Set(seen.map((s) => s.toLowerCase())).size).toBe(100);
    expect(seen[99]).toBe('computer');
    for (const s of seen) {
      expect(s.length, `Target "${s}" should be <= 15 chars`).toBeLessThanOrEqual(15);
    }

    for (let i = 0; i < REQUIRED_FOUNDER_TERMS.length; i++) {
      expect(seen[i], `Founder term at index ${i}`).toBe(REQUIRED_FOUNDER_TERMS[i]);
    }

    // Check timing curve: 1200ms initial dwell, readable opening, <=85ms peak, smooth deceleration to >=350ms at end.
    const initialDwell = log[0]!.at - baseTime.getTime();
    expect(initialDwell).toBe(1200);

    const intervals = Array.from({ length: 99 }, (_, i) => log[i + 1]!.at - log[i]!.at);
    expect(intervals[0]).toBe(520);
    expect(intervals[6]).toBe(185);
    const peakMin = Math.min(...intervals);
    expect(peakMin).toBeLessThanOrEqual(85);
    expect(peakMin).toBeGreaterThanOrEqual(70);
    expect(intervals[98]).toBeGreaterThanOrEqual(350);
    expect(intervals[98]!).toBeGreaterThan(peakMin * 4);

    // Verify monotonic deceleration across final 20 words (79..98).
    for (let i = 79; i < 99; i++) {
      expect(intervals[i], `Smooth deceleration at ${i}`).toBeGreaterThanOrEqual(intervals[i - 1]!);
    }

    // Trigger visibilitychange after completion — MUST remain stopped on "computer".
    await page.evaluate(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.clock.runFor(5000);
    await expect(rotator).toHaveText('computer');
    const finalCount = await page.evaluate(
      () => (window as unknown as { __rotLog: Array<{ text: string; at: number }> }).__rotLog.length,
    );
    expect(finalCount).toBe(100);
  });

  test('Stays static on "computer" under prefers-reduced-motion: reduce', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const rotator = page.locator('#hero-rotator');
    await expect(rotator).toHaveText('computer');
    await page.waitForTimeout(2300);
    await expect(rotator).toHaveText('computer');
  });

  test('Keeps single-line heading, zero horizontal overflow, and zero Copy-button bounce across 320..1440px', async ({
    page,
  }) => {
    const captureDir =
      (
        globalThis as {
          process?: { env?: Record<string, string | undefined> };
        }
      ).process?.env?.RTZ_ROTATOR_SHOT_DIR || '';
    const baseTime = new Date('2026-12-29T00:00:00Z');
    await page.clock.install({ time: baseTime });
    await page.clock.pauseAt(baseTime);

    for (const width of [320, 390, 768, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');

      const copyBefore = await page.locator('#copy-btn').boundingBox();
      const line1Before = await page.locator('.hero-line-1').boundingBox();
      expect(copyBefore).not.toBeNull();
      expect(line1Before).not.toBeNull();

      // Advance cleanly to index 3 ("drug discovery", 14 chars — one of the longest targets).
      await page.clock.runFor(1200 + stepDurationMs(0) + stepDurationMs(1) + stepDurationMs(2));
      await expect(page.locator('#hero-rotator')).toHaveText('drug discovery');

      if (captureDir && (width === 320 || width === 1440)) {
        await page.screenshot({ path: `${captureDir}/rotator-singleline-drug-${width}.png`, fullPage: false });
      }

      const overflowDrug = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(
        overflowDrug.scrollWidth,
        `No overflow at ${width}px (drug discovery)`,
      ).toBeLessThanOrEqual(overflowDrug.clientWidth + 1);

      const line1After = await page.locator('.hero-line-1').boundingBox();
      expect(line1After).not.toBeNull();
      if (line1Before && line1After) {
        expect(
          Math.abs(line1After.height - line1Before.height),
          `Single-line height unchanged at ${width}px (drug discovery)`,
        ).toBeLessThanOrEqual(2);
      }

      const copyDrug = await page.locator('#copy-btn').boundingBox();
      expect(copyDrug).not.toBeNull();
      if (copyBefore && copyDrug) {
        expect(
          Math.abs(copyDrug.y - copyBefore.y),
          `No Copy button bounce at ${width}px`,
        ).toBeLessThanOrEqual(2);
      }
    }
  });
});
