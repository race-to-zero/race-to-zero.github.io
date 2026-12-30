// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import rawSnapshot from '../../src/data/snapshot.json';
import { buildRecentBreakthroughs } from '../../src/lib/progressData';
import type { SnapshotV1 } from '../../src/types/snapshot';
import progressSrc from '../../src/lib/progressData.ts?raw';
import evidencePageSrc from '../../src/pages/evidence/index.astro?raw';
import raceAgentSrc from '../../src/pages/races/[id]/agent.txt.ts?raw';

describe('entry URL consolidation and zero-cost saturation guards', () => {
  it('progressData emits canonical /entries/<id>/ URLs and zero legacy /evidence/?entry= URLs', () => {
    expect(progressSrc).not.toContain('/evidence/?entry=');
    expect(progressSrc).toContain('/entries/${encodeURIComponent(entryId)}/');

    const snap = rawSnapshot as unknown as SnapshotV1;
    const recent = buildRecentBreakthroughs(snap);
    for (const item of recent) {
      expect(item.evidenceUrl).toBe(`/entries/${encodeURIComponent(item.entryId)}/`);
    }
  });

  it('legacy /evidence/ redirect page strictly validates entry ID before redirecting', () => {
    expect(evidencePageSrc).toContain('/^[A-Za-z0-9._-]+$/');
    expect(evidencePageSrc).toContain("'/entries/' + encodeURIComponent(id) + '/'");
  });

  it('race agent.txt generator excludes zero-cost incumbents from BOT_ELIGIBLE and never says strictly beat 0', () => {
    expect(raceAgentSrc).toContain('strict improvement impossible -- lower-bound proof research only');
    expect(raceAgentSrc).toContain('COMPUTATIONALLY_EXHAUSTED');
    expect(raceAgentSrc).toContain(
      'const assignableCaseIds = rawAssignableCaseIds.filter((cid) => !zeroCostCaseIds.has(cid))',
    );
  });
});
