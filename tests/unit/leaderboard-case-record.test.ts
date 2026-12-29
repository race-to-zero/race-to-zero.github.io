// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import fs from 'node:fs';
// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import rawSnapshot from '../../src/data/snapshot.json';
import type { SnapshotV1 } from '../../src/types/snapshot';

// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
const repoRoot = path.resolve(import.meta.dirname, '..', '..');
const snapshot = rawSnapshot as unknown as SnapshotV1;

describe('single-case verified record display', () => {
  it('handles case_incumbents and aggregate_incumbent_cost in leaderboard and HomeShowcase', () => {
    const lbSrc = fs.readFileSync(
      path.join(repoRoot, 'src/pages/leaderboard/index.astro'),
      'utf8',
    );
    const homeSrc = fs.readFileSync(
      path.join(repoRoot, 'src/components/HomeShowcase.astro'),
      'utf8',
    );

    for (const src of [lbSrc, homeSrc]) {
      expect(src).toContain('case_incumbents');
      expect(src).toContain("source === 'competitive_record'");
      expect(src).toContain('aggregate_incumbent_cost');
      expect(src).toContain('caseRecords');
      // Full-race filtering remains intact so a single-case cost is never compared against aggregate baseline.
      expect(src).toContain('!e.case_id || e.all_cases_present === true');
    }

    expect(lbSrc).toContain('Derived agg');
    expect(lbSrc).toContain('vs ${fmtNum(rec.baselineCost)}');
    expect(homeSrc).toContain('agg (');
  });

  it('renders competitive case records instead of "No submission yet" when present in snapshot', () => {
    const lbDist = path.join(repoRoot, 'dist/leaderboard/index.html');
    const homeDist = path.join(repoRoot, 'dist/index.html');
    if (!fs.existsSync(lbDist) || !fs.existsSync(homeDist)) {
      return;
    }

    const racesWithCaseRecord = snapshot.open_races.filter((r) =>
      Object.values(r.case_incumbents ?? {}).some((inc) => inc?.source === 'competitive_record'),
    );
    if (racesWithCaseRecord.length === 0) {
      return;
    }

    const lbHtml = fs.readFileSync(lbDist, 'utf8');
    const homeHtml = fs.readFileSync(homeDist, 'utf8');

    for (const race of racesWithCaseRecord) {
      const raceAnchor = `/races/${encodeURIComponent(race.id)}/`;
      const rowChunk = lbHtml
        .split(/<tr\b[^>]*>/)
        .slice(1)
        .map((chunk: string) => chunk.split('</tr>')[0] ?? '')
        .find((chunk: string) => chunk.includes(`href="${raceAnchor}"`));
      expect(rowChunk, `expected leaderboard row for ${race.id}`).toBeDefined();
      const rowHtml = rowChunk!;
      expect(rowHtml).not.toContain('No submission yet');
      if (typeof race.aggregate_incumbent_cost === 'number') {
        expect(rowHtml).toContain(race.aggregate_incumbent_cost.toLocaleString('en-US'));
        expect(rowHtml).toContain('Derived agg');
      }

      const featuredGridStart = homeHtml.indexOf('id="featured-grid"');
      const featuredGridChunk =
        featuredGridStart >= 0
          ? homeHtml.slice(featuredGridStart, homeHtml.indexOf('</section>', featuredGridStart))
          : '';
      const isFeaturedOnHome = featuredGridChunk.includes(`href="${raceAnchor}"`);
      for (const [caseId, inc] of Object.entries(race.case_incumbents ?? {})) {
        if (inc?.source !== 'competitive_record') continue;
        expect(rowHtml).toContain(`${caseId}: ${inc.cost.toLocaleString('en-US')}`);
        expect(rowHtml).toContain(`vs ${inc.baseline_cost.toLocaleString('en-US')}`);
        if (inc.entry_id) {
          expect(rowHtml).toContain(`/entries/${encodeURIComponent(inc.entry_id)}/`);
          if (isFeaturedOnHome) {
            expect(featuredGridChunk).toContain(`/entries/${encodeURIComponent(inc.entry_id)}/`);
          }
        }
        if (isFeaturedOnHome) {
          expect(featuredGridChunk).toContain(`${caseId}: ${inc.cost.toLocaleString('en-US')}`);
        }
      }
    }
  });
});
