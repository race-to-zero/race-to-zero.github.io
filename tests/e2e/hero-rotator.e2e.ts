// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from '@playwright/test';

const REQUIRED_FOUNDER_TERMS = [
  'phone',
  'algorithm',
  'AI',
  'drug discovery programme',
  'climate model',
  'molecular simulation',
  'robot',
];

const OPENING_DELAYS = [520, 440, 370, 320, 275, 235, 200];

function stepDurationMs(idx: number): number {
  if (idx === 99) return 2800;
  if (idx < OPENING_DELAYS.length) return OPENING_DELAYS[idx]!;
  const t = (idx - 6) / 92;
  return Math.max(30, Math.round(200 * Math.pow(30 / 200, t)));
}

test.describe('Landing page hero word rotator (100 targets, accelerating ramp)', () => {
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

  test('Accelerates across 100 unique targets to <=45ms peak, snaps onto computer, and loops', async ({
    page,
  }) => {
    const baseTime = new Date('2026-12-29T00:00:00Z');
    await page.clock.install({ time: baseTime });
    await page.clock.pauseAt(baseTime);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // Record exact text mutations and fake-clock timestamps via MutationObserver.
    await page.evaluate(() => {
      const el = document.getElementById('hero-rotator');
      const log: Array<{ text: string; at: number; snap: boolean }> = [];
      (window as unknown as { __rotLog: typeof log }).__rotLog = log;
      if (!el) return;
      const obs = new MutationObserver(() => {
        log.push({
          text: (el.textContent || '').trim(),
          at: Date.now(),
          snap: el.classList.contains('is-snap'),
        });
      });
      obs.observe(el, { childList: true, characterData: true, subtree: true });
    });

    const rotator = page.locator('#hero-rotator');
    await expect(rotator).toHaveText('computer');

    // Run full initial dwell (1400ms) + all 99 accelerating targets + 2800ms landing dwell -> loops to phone.
    const totalRampMs = 1400 + Array.from({ length: 100 }, (_, i) => stepDurationMs(i)).reduce((a, b) => a + b, 0);
    await page.clock.runFor(totalRampMs);

    const log = await page.evaluate(
      () =>
        (window as unknown as { __rotLog: Array<{ text: string; at: number; snap: boolean }> })
          .__rotLog,
    );

    // 100 items seen (index 0..99) plus the looped "phone" (index 100).
    expect(log).toHaveLength(101);
    const seen = log.slice(0, 100).map((e) => e.text);
    const loopedFirst = log[100]!.text;

    expect(new Set(seen.map((s) => s.toLowerCase())).size).toBe(100);
    expect(seen[99]).toBe('computer');
    expect(loopedFirst).toBe('phone');

    for (let i = 0; i < REQUIRED_FOUNDER_TERMS.length; i++) {
      expect(seen[i], `Founder term at index ${i}`).toBe(REQUIRED_FOUNDER_TERMS[i]);
    }

    // Measure actual intervals spent on each target: intervals[i] = log[i+1].at - log[i].at.
    const intervals = Array.from({ length: 100 }, (_, i) => log[i + 1]!.at - log[i]!.at);
    // Initial dwell before index 0 ("phone").
    const initialDwell = log[0]!.at - baseTime.getTime();
    expect(initialDwell).toBe(1400);

    // Iconic opening terms stay readable & deliberate.
    expect(intervals[0]).toBe(520); // phone
    expect(intervals[1]).toBe(440); // algorithm
    expect(intervals[2]).toBe(370); // AI
    expect(intervals[3]).toBe(320); // drug discovery programme
    expect(intervals[4]).toBe(275); // climate model
    expect(intervals[5]).toBe(235); // molecular simulation
    expect(intervals[6]).toBe(200); // robot

    // Hard racing acceleration: late intervals strictly faster than early, reaching <= 45ms peak!
    const earlyAvg = intervals.slice(0, 7).reduce((a, b) => a + b, 0) / 7;
    const lateSlice = intervals.slice(90, 99);
    const lateAvg = lateSlice.reduce((a, b) => a + b, 0) / lateSlice.length;
    const peakMin = Math.min(...intervals.slice(0, 99));
    expect(lateAvg).toBeLessThan(earlyAvg / 6);
    expect(peakMin).toBeLessThanOrEqual(45);
    expect(intervals[98]).toBeLessThanOrEqual(45);

    // Monotonic non-increasing step delays from 0..98.
    for (let i = 1; i < 99; i++) {
      expect(intervals[i], `Monotonic acceleration at ${i}`).toBeLessThanOrEqual(intervals[i - 1]!);
    }

    // Crisp instant snap at high velocity and landing dwell ~2800ms on "computer".
    expect(intervals[99]).toBe(2800);
    await expect(rotator).toHaveText('phone');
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

  test('Keeps zero horizontal overflow and zero Copy-button bounce at 320px, 390px, and 1440px', async ({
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
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');

      const copyBefore = await page.locator('#copy-btn').boundingBox();
      expect(copyBefore).not.toBeNull();

      // Advance cleanly to index 3 ("drug discovery programme").
      await page.clock.runFor(1400 + stepDurationMs(0) + stepDurationMs(1) + stepDurationMs(2));
      await expect(page.locator('#hero-rotator')).toHaveText('drug discovery programme');

      if (captureDir && (width === 320 || width === 1440)) {
        await page.screenshot({ path: `${captureDir}/rotator-accel-drug-${width}.png`, fullPage: false });
      }

      const overflowDrug = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(
        overflowDrug.scrollWidth,
        `No overflow at ${width}px (drug discovery programme)`,
      ).toBeLessThanOrEqual(overflowDrug.clientWidth + 1);

      const copyDrug = await page.locator('#copy-btn').boundingBox();
      expect(copyDrug).not.toBeNull();
      if (copyBefore && copyDrug) {
        expect(
          Math.abs(copyDrug.y - copyBefore.y),
          `No Copy button bounce at ${width}px`,
        ).toBeLessThanOrEqual(2);
      }

      // Advance cleanly to index 5 ("molecular simulation").
      await page.clock.runFor(stepDurationMs(3) + stepDurationMs(4));
      await expect(page.locator('#hero-rotator')).toHaveText('molecular simulation');

      const overflowMol = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(
        overflowMol.scrollWidth,
        `No overflow at ${width}px (molecular simulation)`,
      ).toBeLessThanOrEqual(overflowMol.clientWidth + 1);
    }
  });
});
