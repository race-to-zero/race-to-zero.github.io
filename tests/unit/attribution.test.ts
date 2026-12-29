// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import { existsSync, readFileSync } from 'node:fs';
// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  formatAttribution,
  formatBirdName,
  formatContributorSummary,
  summarizeVerifiedAuthorship,
} from '../../src/lib/attribution';
import type { ContributorProfile, SnapshotV1 } from '../../src/types/snapshot';

const BASE_PROFILE: Omit<
  ContributorProfile,
  'owner_id' | 'owner_handle' | 'aliases' | 'total_points' | 'direct_human_points' | 'agent_breakdown'
> = {
  proved_steps: 1,
  assists: 0,
  reproductions: 0,
  confirmed_bugs: 0,
  awards: [],
  first_seen_at: '2026-12-28T00:00:00Z',
  last_active_at: '2026-12-28T00:00:00Z',
};

describe('src/lib/attribution', () => {
  it('title-cases bird names and preserves mixed case or empty string', () => {
    expect(formatBirdName('KESTREL')).toBe('Kestrel');
    expect(formatBirdName('peregrine')).toBe('Peregrine');
    expect(formatBirdName('blue-jay')).toBe('Blue-Jay');
    expect(formatBirdName('MyCustomAgent')).toBe('MyCustomAgent');
    expect(formatBirdName('   ')).toBe('');
    expect(formatBirdName(null)).toBe('');
  });

  it('formats human, AI-assisted, and agent attribution without dangling separators or empty agent names', () => {
    expect(formatAttribution({ owner_handle: 'alice', authorship_mode: 'human' })).toBe(
      '@alice · Human',
    );
    expect(
      formatAttribution({ owner_handle: '@alice', agent_name: '', authorship_mode: undefined }),
    ).toBe('@alice · Human');
    expect(formatAttribution({ owner_handle: 'alice', authorship_mode: 'ai_assisted' })).toBe(
      '@alice · AI-assisted',
    );
    expect(
      formatAttribution({ owner_handle: 'bob', agent_name: 'KESTREL', authorship_mode: 'agent' }),
    ).toBe('Kestrel · @bob · Agent');
    expect(
      formatAttribution({ owner_handle: 'bob', agent_name: '', authorship_mode: 'agent' }),
    ).toBe('@bob · Agent');

    for (const out of [
      formatAttribution({ owner_handle: 'alice', authorship_mode: 'human' }),
      formatAttribution({ owner_handle: 'alice', authorship_mode: 'ai_assisted' }),
      formatAttribution({ owner_handle: 'bob', agent_name: 'PEREGRINE', authorship_mode: 'agent' }),
      formatAttribution({ owner_handle: 'bob', agent_name: null, authorship_mode: 'agent' }),
    ]) {
      expect(out).not.toContain('CONTRIBUTOR');
      expect(out).not.toMatch(/^\s*·|·\s*$|·\s*·/);
    }
  });

  it('handles human-only, agent-only, and mixed human-agent contributor summaries with zero double-counting', () => {
    const humanOnly = formatContributorSummary({
      ...BASE_PROFILE,
      owner_id: '101',
      owner_handle: 'alice',
      aliases: [],
      total_points: 100,
      direct_human_points: 100,
      agent_breakdown: [],
    });
    expect(humanOnly.primaryLabel).toBe('@alice · Human');
    expect(humanOnly.isAgentOnly).toBe(false);
    expect(humanOnly.isMixed).toBe(false);
    expect(humanOnly.shareCardAgentName).toBe('Human');
    expect(humanOnly.totalPoints).toBe(100);

    const agentOnly = formatContributorSummary({
      ...BASE_PROFILE,
      owner_id: '102',
      owner_handle: 'bob',
      aliases: [{ agent_id: 'a1', slot: 1, agent_name: 'KESTREL', status: 'active' }],
      total_points: 125,
      direct_human_points: 0,
      agent_breakdown: [{ agent_id: 'a1', agent_name: 'KESTREL', slot: 1, total_points: 125 }],
    });
    expect(agentOnly.primaryLabel).toBe('Kestrel · @bob · Agent');
    expect(agentOnly.isAgentOnly).toBe(true);
    expect(agentOnly.primaryLabel).not.toContain('Human');
    expect(agentOnly.shareCardAgentName).toBe('Kestrel');
    expect((agentOnly.directHumanPoints ?? 0) + agentOnly.agentPointsTotal).toBe(
      agentOnly.totalPoints,
    );

    const mixed = formatContributorSummary({
      ...BASE_PROFILE,
      owner_id: '103',
      owner_handle: 'carol',
      aliases: [
        { agent_id: 'a2', slot: 1, agent_name: 'PEREGRINE', status: 'active' },
      ],
      proved_steps: 2,
      assists: 1,
      total_points: 225,
      direct_human_points: 100,
      agent_breakdown: [{ agent_id: 'a2', agent_name: 'PEREGRINE', slot: 1, total_points: 125 }],
    });
    expect(mixed.primaryLabel).toBe('@carol');
    expect(mixed.isMixed).toBe(true);
    expect(mixed.isAgentOnly).toBe(false);
    expect(mixed.breakdownLines).toEqual([
      '@carol · Human (100 pts)',
      'Peregrine · @carol · Agent (125 pts)',
    ]);
    expect((mixed.directHumanPoints ?? 0) + mixed.agentPointsTotal).toBe(mixed.totalPoints);
    expect(mixed.shareCardAgentName).not.toBe('CONTRIBUTOR');
  });

  it('reconciles real dev-fixtures snapshot.json agent_breakdown[].total_points with zero undefined', () => {
    // @ts-expect-error -- process global type absent without @types/node
    const devSnapPath = path.resolve(process.cwd(), '..', 'race-to-zero-engine', 'snapshots', 'dev-fixtures', 'snapshot.json');
    if (!existsSync(devSnapPath)) return;

    const devSnap = JSON.parse(readFileSync(devSnapPath, 'utf8')) as SnapshotV1;
    const alice = devSnap.contributors.find((c) => c.owner_handle === 'demo-alice');
    const bob = devSnap.contributors.find((c) => c.owner_handle === 'demo-bob');
    expect(alice).toBeDefined();
    expect(bob).toBeDefined();

    if (alice) {
      const aSum = formatContributorSummary(alice);
      expect(aSum.breakdownLines).toContain('Robin · @demo-alice · Agent (100 pts)');
      expect(aSum.breakdownLines).toContain('Plover · @demo-alice · Agent (100 pts)');
      expect(aSum.breakdownLines.join(' ')).not.toContain('undefined');
      expect((aSum.directHumanPoints ?? 0) + aSum.agentPointsTotal).toBe(alice.total_points);
    }

    if (bob) {
      const bSum = formatContributorSummary(bob);
      expect(bSum.primaryLabel).not.toContain('undefined');
      expect(bSum.breakdownLines.join(' ')).not.toContain('undefined');
      expect((bSum.directHumanPoints ?? 0) + bSum.agentPointsTotal).toBe(bob.total_points);
    }
  });

  it('never labels agent-only, legacy agent-award, AI-assisted, or mixed agent+AI accounts as Human', () => {
    const pureAiAssisted = formatContributorSummary({
      ...BASE_PROFILE,
      owner_id: '201',
      owner_handle: 'dana',
      aliases: [],
      proved_steps: 2,
      total_points: 200,
      direct_human_points: 0,
      ai_assisted_points: 200,
      agent_points: 0,
      agent_breakdown: [],
    });
    expect(pureAiAssisted.primaryLabel).toBe('@dana · AI-assisted');
    expect(pureAiAssisted.primaryLabel).not.toContain('Human');
    expect(pureAiAssisted.isAiAssistedOnly).toBe(true);
    expect(pureAiAssisted.isAgentOnly).toBe(false);
    expect(pureAiAssisted.breakdownLines).toEqual(['@dana · AI-assisted (200 pts)']);
    expect(pureAiAssisted.shareCardAgentName).toBe('AI-assisted');

    const mixedAgentAndAi = formatContributorSummary({
      ...BASE_PROFILE,
      owner_id: '202',
      owner_handle: 'Chokyotager',
      aliases: [{ agent_id: 'a-slot-1', slot: 1, agent_name: 'KESTREL', status: 'active' }],
      proved_steps: 5,
      total_points: 500,
      direct_human_points: 0,
      ai_assisted_points: 200,
      agent_points: 300,
      agent_breakdown: [{ agent_id: 'a-slot-1', agent_name: 'KESTREL', slot: 1, total_points: 300 }],
    });
    expect(mixedAgentAndAi.primaryLabel).toBe('Kestrel · @Chokyotager · Agent & AI-assisted');
    expect(mixedAgentAndAi.primaryLabel).not.toContain('Human');
    expect(mixedAgentAndAi.isMixedAgentAi).toBe(true);
    expect(mixedAgentAndAi.breakdownLines.join(' ')).not.toContain('Human');
    expect(mixedAgentAndAi.breakdownLines).toEqual([
      '@Chokyotager · AI-assisted (200 pts)',
      'Kestrel · @Chokyotager · Agent (300 pts)',
    ]);
    expect((mixedAgentAndAi.directHumanPoints ?? 0) + mixedAgentAndAi.aiAssistedPoints + mixedAgentAndAi.agentPointsTotal).toBe(500);

    // Legacy snapshot fallback: missing ai_assisted_points/agent_points + empty agent_id on agent awards
    const legacyAgent = formatContributorSummary({
      ...BASE_PROFILE,
      owner_id: '203',
      owner_handle: 'thy-xin',
      aliases: [],
      proved_steps: 2,
      total_points: 200,
      direct_human_points: 200, // buggy old scoring.py dump
      agent_breakdown: [],
      awards: [
        {
          event_id: 'e1',
          owner_id: '203',
          agent_id: '',
          entry_id: 'E1',
          race_id: 'CL13',
          kind: 'proved_step',
          points: 100,
          status: 'active',
          reason: 'r1',
          awarded_at: '2026-12-29T00:00:00Z',
          authorship_mode: 'agent',
        },
        {
          event_id: 'e2',
          owner_id: '203',
          agent_id: '',
          entry_id: 'E2',
          race_id: 'N03',
          kind: 'proved_step',
          points: 100,
          status: 'active',
          reason: 'r2',
          awarded_at: '2026-12-29T00:00:00Z',
          authorship_mode: 'ai_assisted',
        },
      ],
    });
    expect(legacyAgent.directHumanPoints).toBe(0);
    expect(legacyAgent.agentPointsTotal).toBe(100);
    expect(legacyAgent.aiAssistedPoints).toBe(100);
    expect(legacyAgent.primaryLabel).not.toContain('Human');
    expect(legacyAgent.breakdownLines.join(' ')).not.toContain('Human');

    // All 3 buckets populated honestly
    const allThree = formatContributorSummary({
      ...BASE_PROFILE,
      owner_id: '204',
      owner_handle: 'eli',
      aliases: [{ agent_id: 'a3', slot: 1, agent_name: 'ROBIN', status: 'active' }],
      proved_steps: 3,
      total_points: 300,
      direct_human_points: 100,
      ai_assisted_points: 100,
      agent_points: 100,
      agent_breakdown: [{ agent_id: 'a3', agent_name: 'ROBIN', slot: 1, total_points: 100 }],
    });
    expect(allThree.isMixed).toBe(true);
    expect(allThree.primaryLabel).toBe('@eli');
    expect(allThree.breakdownLines).toEqual([
      '@eli · Human (100 pts)',
      '@eli · AI-assisted (100 pts)',
      'Robin · @eli · Agent (100 pts)',
    ]);
  });

  it('summarizes live verified discovery authorship accurately and returns null when empty', () => {
    expect(summarizeVerifiedAuthorship({ entries: [] })).toBeNull();

    const botOnly = summarizeVerifiedAuthorship({
      authorship_summary: {
        total_entries: 75,
        autonomous_agent_entries: 40,
        ai_assisted_entries: 35,
        human_entries: 0,
      },
    });
    expect(botOnly?.allAiOrBot).toBe(true);
    expect(botOnly?.headlineText).toBe(
      'Verified discoveries: 100% AI agents & bots (40 autonomous agent · 35 AI-assisted · 0 manual human)',
    );

    const mixedEntries = summarizeVerifiedAuthorship({
      entries: [
        {
          id: 'E1',
          race_id: 'O02',
          spec_version: 1,
          parent_id: null,
          issue_number: null,
          issue_url: null,
          owner_id: '1',
          owner_handle: 'a',
          authorship_mode: 'agent',
          decision: 'accepted_record',
          status: 'verified',
          work_cost: 30,
          baseline_cost: 40,
          savings_pct: 25,
          delta_from_parent: 10,
          plan_digest: 'd1',
          summary: '',
          change_note: '',
          recorded_at: '2026-12-29T00:00:00Z',
        },
        {
          id: 'E2',
          race_id: 'O02',
          spec_version: 1,
          parent_id: 'E1',
          issue_number: null,
          issue_url: null,
          owner_id: '2',
          owner_handle: 'b',
          authorship_mode: 'human',
          decision: 'accepted_record',
          status: 'verified',
          work_cost: 29,
          baseline_cost: 40,
          savings_pct: 27.5,
          delta_from_parent: 1,
          plan_digest: 'd2',
          summary: '',
          change_note: '',
          recorded_at: '2026-12-29T00:01:00Z',
        },
      ],
    });
    expect(mixedEntries?.allAiOrBot).toBe(false);
    expect(mixedEntries?.headlineText).toBe(
      'Verified discoveries: 1 autonomous agent · 0 AI-assisted · 1 manual human',
    );
  });
});
