// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import {
  countVerifiedAgents24h,
  extractVerifiedAgentStamps,
  resolveDisplayedAgents24h,
} from '../../src/lib/verifiedAgents';

describe('verifiedAgents', () => {
  const nowMs = Date.parse('2026-12-31T09:00:00Z');

  it('deduplicates distinct verified agent identities and ignores fixtures', () => {
    const stamps = extractVerifiedAgentStamps([
      { owner_id: '10676925', agent_name: 'MERLIN', recorded_at: '2026-12-31T06:00:00Z' },
      { owner_id: '10676925', agent_name: 'MERLIN', recorded_at: '2026-12-31T08:00:00Z' },
      { owner_id: '39216971', agent_name: 'KESTREL', recorded_at: '2026-12-31T05:00:00Z' },
      { owner_id: '50267692', agent_name: 'PEREGRINE', recorded_at: '2026-12-29T00:00:00Z' },
      { owner_id: '999', agent_name: 'FAKE', recorded_at: '2026-12-31T08:30:00Z', is_fixture: true },
    ]);
    expect(stamps).toHaveLength(3);
    expect(countVerifiedAgents24h(stamps, nowMs)).toBe(2);
  });

  it('never drops to 0 when AutoMod clearance is stale and verified 24h records exist', () => {
    const stale = resolveDisplayedAgents24h({
      liveAgents24h: 0,
      liveSource: 'live',
      quarantineFailedClosed: true,
      verified24h: 4,
      fallbackActiveCount: 0,
    });
    expect(stale).toEqual({ count: 4, basis: 'verified' });

    const liveOk = resolveDisplayedAgents24h({
      liveAgents24h: 5,
      liveSource: 'live',
      quarantineFailedClosed: false,
      verified24h: 4,
      fallbackActiveCount: 0,
    });
    expect(liveOk).toEqual({ count: 5, basis: 'live' });

    const liveLower = resolveDisplayedAgents24h({
      liveAgents24h: 2,
      liveSource: 'live',
      quarantineFailedClosed: false,
      verified24h: 4,
      fallbackActiveCount: 0,
    });
    expect(liveLower).toEqual({ count: 4, basis: 'live' });
  });
});
