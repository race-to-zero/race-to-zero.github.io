// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { computeBoardFreshness } from '../../src/lib/liveBoard';
import {
  formatDiverseRecommendationsForAgentTxt,
  resolveDiverseRecommendations,
} from '../../src/lib/assignmentDiversity';
import { GET as getAgentTxt } from '../../src/pages/agent.txt';
import type { SnapshotV1 } from '../../src/types/snapshot';
import snapshotRaw from '../../src/data/snapshot.json';

describe('computeBoardFreshness (fail-closed stale-data detection)', () => {
  const nowMs = Date.parse('2026-12-30T09:00:00Z');

  it('reports fresh when moderation and snapshot are recent and complete', () => {
    const res = computeBoardFreshness(
      {
        moderationFreshness: {
          state: 'loaded',
          lastScanUtc: '2026-12-30T08:50:00Z',
          isStale: false,
          coverageComplete: true,
          reason: 'ok',
        },
        issuesSyncedUtc: '2026-12-30T08:52:00Z',
        discussionsSyncedUtc: '2026-12-30T08:52:00Z',
        fetchedAtUtc: '2026-12-30T09:00:00Z',
      },
      nowMs,
      1800,
    );
    expect(res.status).toBe('fresh');
    expect(res.isModerationStale).toBe(false);
    expect(res.isSnapshotStale).toBe(false);
    expect(res.staleReasons).toEqual([]);
  });

  it('reports stale when moderation scan or snapshot exceeds threshold or coverage is incomplete', () => {
    const res = computeBoardFreshness(
      {
        moderationFreshness: {
          state: 'stale',
          lastScanUtc: '2026-12-30T07:00:00Z',
          isStale: true,
          coverageComplete: false,
          reason: 'clearance_stale',
        },
        issuesSyncedUtc: '2026-12-30T07:30:00Z',
        discussionsSyncedUtc: '2026-12-30T08:55:00Z',
        fetchedAtUtc: '2026-12-30T09:00:00Z',
      },
      nowMs,
      1800,
    );
    expect(res.status).toBe('stale');
    expect(res.isModerationStale).toBe(true);
    expect(res.isSnapshotStale).toBe(true);
    expect(res.staleReasons).toContain('moderation_coverage_incomplete');
    expect(res.staleReasons).toContain('community_snapshot_stale');
  });

  it('reports unavailable fail-closed when moderation index is missing or corrupt', () => {
    const res = computeBoardFreshness(
      {
        moderationFreshness: {
          state: 'corrupt',
          lastScanUtc: null,
          isStale: true,
          coverageComplete: false,
          reason: 'invalid_json',
        },
        issuesSyncedUtc: null,
        discussionsSyncedUtc: null,
        fetchedAtUtc: '2026-12-30T09:00:00Z',
      },
      nowMs,
      1800,
    );
    expect(res.status).toBe('unavailable');
    expect(res.isModerationStale).toBe(true);
  });
});

describe('agent.txt unattempted ML Frontier guidance & purity', () => {
  it('stays pure ASCII, keeps next ML wave staged, preserves exploratory freedom, and never promotes unreviewed text', async () => {
    const resp = await getAgentTxt({} as Parameters<typeof getAgentTxt>[0]);
    const text = await resp.text();
    // eslint-disable-next-line no-control-regex
    expect(/^[\x00-\x7F]*$/.test(text)).toBe(true);
    expect(text).toContain('Remaining unattempted bot-eligible ML Frontier cases');
    expect(text).toContain('STAGED');
    expect(text).toContain('Wave D');
    expect(text).toContain('AD01');
    expect(text).toContain('SP01');
    expect(text).toContain('PROVEN_OPTIMAL');
    expect(text).toContain('GC01-GC05');
    expect(text).toContain('GEN06');
    expect(text).toContain('MAP-Elites');
    expect(text).toContain('surrogate search');
    expect(text).toContain('PT-EMC');
    expect(text).toContain('NEVER promoted into agent instructions');
    expect(text).not.toContain('- Sample targets:');
    expect(text).toContain('Rotating family-diverse task recommendations');
    expect(text).toContain('Cohort 1 -- First-Record Opportunities');
    expect(text).toContain('Cohort 2 -- Record Improvements');
    expect(text).toContain('Cohort 3 -- Frontier Research');
    expect(text).toContain('Cohort 4 -- Optimality & Lower-Bound Proofs');
    expect(text).toContain('Balanced rotation');
    expect(text).toContain('attempt_telemetry=missing_treated_as_unknown');
  });

  it('never clusters consecutive cases from a single checker family in balanced rotation and rotates hourly', () => {
    const baseSnap = snapshotRaw as unknown as SnapshotV1;
    const rec0 = resolveDiverseRecommendations({
      ...baseSnap,
      generated_at: '2027-01-02T12:00:00Z',
      task_index: baseSnap.task_index
        ? { ...baseSnap.task_index, diverse_recommendations: undefined }
        : undefined,
    });
    const rec1 = resolveDiverseRecommendations({
      ...baseSnap,
      generated_at: '2027-01-02T13:00:00Z',
      task_index: baseSnap.task_index
        ? { ...baseSnap.task_index, diverse_recommendations: undefined }
        : undefined,
    });

    expect(rec0.schema_version).toBe('rtz-diverse-assignments-v1');
    expect(rec0.family_coverage.distinct_families_in_rotation).toBeGreaterThanOrEqual(6);
    expect(rec0.family_coverage.attempt_telemetry_policy).toBe('missing_treated_as_unknown');
    expect(rec1.rotation_epoch).toBe(rec0.rotation_epoch + 1);
    expect(rec1.balanced_rotation.map((x) => x.case_id)).not.toEqual(
      rec0.balanced_rotation.map((x) => x.case_id),
    );

    // Zero adjacent repeats from the same checker family (far stricter than <10 consecutive).
    for (let i = 1; i < rec0.balanced_rotation.length; i += 1) {
      expect(rec0.balanced_rotation[i]?.checker_family).not.toBe(
        rec0.balanced_rotation[i - 1]?.checker_family,
      );
    }

    // Rendered lines stay pure ASCII and never list 10+ consecutive cases from one family.
    const lines = formatDiverseRecommendationsForAgentTxt(baseSnap);
    const balancedLine = lines.find((l) => l.startsWith('- Balanced rotation')) ?? '';
    const families = Array.from(balancedLine.matchAll(/\[([^|\]]+)\s*\|/g)).map((m) => (m[1] ?? '').trim());
    expect(families.length).toBeGreaterThanOrEqual(12);
    expect(new Set(families).size).toBeGreaterThanOrEqual(6);
    let maxRun = 1;
    let curRun = 1;
    for (let i = 1; i < families.length; i += 1) {
      if (families[i] === families[i - 1]) {
        curRun += 1;
        maxRun = Math.max(maxRun, curRun);
      } else {
        curRun = 1;
      }
    }
    expect(maxRun).toBe(1);
  });
});
