// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildRecentBreakthroughs } from '../../src/lib/progressData';
import type { SnapshotV1 } from '../../src/types/snapshot';

const repoRoot = resolve(import.meta.dirname, '..', '..');

describe('entry URL consolidation and zero-cost saturation guards', () => {
  it('progressData emits canonical /entries/<id>/ URLs and zero legacy /evidence/?entry= URLs', () => {
    const src = readFileSync(resolve(repoRoot, 'src/lib/progressData.ts'), 'utf8');
    expect(src).not.toContain('/evidence/?entry=');
    expect(src).toContain('/entries/${encodeURIComponent(entryId)}/');

    const snap = JSON.parse(readFileSync(resolve(repoRoot, 'src/data/snapshot.json'), 'utf8')) as SnapshotV1;
    const recent = buildRecentBreakthroughs(snap);
    for (const item of recent) {
      expect(item.evidenceUrl).toBe(`/entries/${encodeURIComponent(item.entryId)}/`);
    }
  });

  it('legacy /evidence/ redirect page strictly validates entry ID before redirecting', () => {
    const page = readFileSync(resolve(repoRoot, 'src/pages/evidence/index.astro'), 'utf8');
    expect(page).toContain('/^[A-Za-z0-9._-]+$/');
    expect(page).toContain("'/entries/' + encodeURIComponent(id) + '/'");
  });

  it('race agent.txt generator excludes zero-cost incumbents from BOT_ELIGIBLE and never says strictly beat 0', () => {
    const agentSrc = readFileSync(resolve(repoRoot, 'src/pages/races/[id]/agent.txt.ts'), 'utf8');
    expect(agentSrc).toContain('strict improvement impossible -- lower-bound proof research only');
    expect(agentSrc).toContain('COMPUTATIONALLY_EXHAUSTED');
    expect(agentSrc).toContain('const assignableCaseIds = rawAssignableCaseIds.filter((cid) => !zeroCostCaseIds.has(cid))');
  });
});
