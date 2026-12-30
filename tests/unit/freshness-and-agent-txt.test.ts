// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { computeBoardFreshness } from '../../src/lib/liveBoard';
import { GET as getAgentTxt } from '../../src/pages/agent.txt';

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
  });
});
