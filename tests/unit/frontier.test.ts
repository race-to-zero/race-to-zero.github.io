// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import fs from 'node:fs';
// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import rawSnapshot from '../../src/data/snapshot.json';
import {
  DIFFICULTY_LEVELS,
  buildContributorHistories,
  buildDualFrontierFromArchive,
  buildDualFrontierSeries,
  buildGeneralisationLeaderboard,
  buildLowerBoundLeaderboard,
  computeOptimalityGap,
  isAutonomousPromotionDisabled,
  partitionFrontierRaces,
  resolveDifficulty,
} from '../../src/lib/frontier';
import type {
  ApprovedRace,
  ContributorProfile,
  EvidenceEntry,
  SnapshotV1,
} from '../../src/types/snapshot';

// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
const repoRoot = path.resolve(import.meta.dirname, '..', '..');
const snapshot = rawSnapshot as unknown as SnapshotV1;

function makeRace(overrides: Partial<ApprovedRace> = {}): ApprovedRace {
  return {
    id: 'T01',
    spec_version: 1,
    title: 'Test race',
    family: 'Test family',
    status: 'open',
    lifecycle_state: 'open',
    summary: 'Synthetic unit-test race',
    work_unit: 'ops',
    baseline_cost: 100,
    baseline_plan: null,
    reference_total_cost: 80,
    aggregate_incumbent_cost: 80,
    lower_bound: null,
    lower_bound_status: 'unknown',
    cases: [{ case_id: 'T01-1', shape: { n: 4 } }],
    precision: 'exact_int',
    device_target: 'cpu',
    exclusions: [],
    allowed_choices: 'all',
    prompt_mode_default: 'text',
    record_enabled: true,
    dispatch_enabled: true,
    approved_at: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

function makeEntry(overrides: Partial<EvidenceEntry> = {}): EvidenceEntry {
  return {
    id: 'e-1',
    race_id: 'T01',
    spec_version: 1,
    parent_id: null,
    issue_number: null,
    issue_url: null,
    owner_id: 'owner-1',
    owner_handle: 'riatzukiza',
    agent_id: 'slot-1',
    agent_name: 'MERLIN',
    authorship_mode: 'agent',
    decision: 'accepted_record',
    status: 'verified',
    work_cost: 60,
    baseline_cost: 100,
    savings_pct: 40,
    delta_from_parent: 20,
    plan_digest: 'sha256:abc',
    summary: 'Improved schedule',
    change_note: 'Reduced redundant ops',
    recorded_at: '2026-12-10T00:00:00Z',
    ...overrides,
  };
}

describe('difficulty taxonomy', () => {
  it('supports all 6 canonical levels and honestly returns UNCLASSIFIED when missing', () => {
    expect(DIFFICULTY_LEVELS).toEqual([
      'INTRODUCTORY',
      'INTERMEDIATE',
      'ADVANCED',
      'EXPERT',
      'FRONTIER',
      'OPEN_RESEARCH',
    ]);

    expect(resolveDifficulty({ difficulty: 'frontier', difficulty_tier: 2 })).toEqual({
      level: 'FRONTIER',
      source: 'explicit',
    });
    expect(resolveDifficulty({ difficulty: 'open research' })).toEqual({
      level: 'OPEN_RESEARCH',
      source: 'explicit',
    });
    expect(resolveDifficulty({ difficulty_tier: 1 })).toEqual({
      level: 'INTRODUCTORY',
      source: 'difficulty_tier',
    });
    expect(resolveDifficulty({ difficulty_tier: 4 })).toEqual({
      level: 'EXPERT',
      source: 'difficulty_tier',
    });
    expect(
      resolveDifficulty({}, { difficulty_tiers: ['Tier 3', 'Frontier'] }),
    ).toEqual({
      level: 'FRONTIER',
      source: 'ml_roadmap',
    });
    expect(resolveDifficulty({})).toEqual({
      level: 'UNCLASSIFIED',
      source: 'unclassified',
    });
  });

  it('reconciles difficulty bucket counts to total open races on real snapshot', () => {
    const part = partitionFrontierRaces(snapshot);
    const sum = Object.values(part.difficultyCounts).reduce((a, b) => a + b, 0);
    expect(sum).toBe(part.allOpenRows.length);
    // All 66 active open ML Frontier races carry real roadmap tiers; unclassified races stay honest.
    expect(part.hardestActive.length).toBeGreaterThanOrEqual(66);
    expect(part.hardestActive.every((r) => r.difficulty !== 'UNCLASSIFIED')).toBe(true);
  });
});

describe('computeOptimalityGap', () => {
  it('returns Lower bound unknown (never 0 or fake %) when LB is missing', () => {
    const g = computeOptimalityGap(100, null);
    expect(g).toEqual({
      absoluteGap: null,
      gapPct: null,
      status: 'unknown',
      label: 'Lower bound unknown',
    });
  });

  it('handles exact zero-cost optimality cleanly without division by zero', () => {
    const g = computeOptimalityGap(0, 0);
    expect(g.status).toBe('optimal');
    expect(g.absoluteGap).toBe(0);
    expect(g.gapPct).toBe(0);
    expect(g.label).toBe('OPTIMAL (0.0% gap)');
  });

  it('handles positive gap, exact positive optimal match, and contradiction', () => {
    const open = computeOptimalityGap(40, 30);
    expect(open.status).toBe('open');
    expect(open.absoluteGap).toBe(10);
    expect(open.gapPct).toBeCloseTo(25, 5);
    expect(open.label).toBe('25.0% gap');

    const zeroUpper = computeOptimalityGap(0, -2);
    expect(zeroUpper.status).toBe('open');
    expect(zeroUpper.gapPct).toBeNull();

    const opt = computeOptimalityGap(9, 9);
    expect(opt.status).toBe('optimal');
    expect(opt.label).toBe('OPTIMAL (0.0% gap)');

    const bad = computeOptimalityGap(10, 12);
    expect(bad.status).toBe('contradiction');
    expect(bad.gapPct).toBeNull();
  });
});

describe('dual-frontier staircase builder', () => {
  it('enforces strictly descending upper bounds (ties ignored) and strictly ascending lower bounds', () => {
    const race = makeRace({
      baseline_cost: 100,
      reference_total_cost: 80,
      lower_bound_steps: [
        { bound: 20, recorded_at: '2026-12-05T00:00:00Z', label: 'LB1', status: 'verified' },
        { bound: 20, recorded_at: '2026-12-06T00:00:00Z', label: 'LB dup', status: 'verified' },
        { bound: 15, recorded_at: '2026-12-07T00:00:00Z', label: 'LB weaker', status: 'verified' },
        { bound: 35, recorded_at: '2026-12-12T00:00:00Z', label: 'LB2', status: 'verified' },
      ],
    });
    const entries: EvidenceEntry[] = [
      makeEntry({ id: 'e-1', work_cost: 60, recorded_at: '2026-12-08T00:00:00Z' }),
      makeEntry({
        id: 'e-tie',
        work_cost: 60,
        owner_handle: 'Chokyotager',
        agent_name: 'KESTREL',
        recorded_at: '2026-12-09T00:00:00Z',
      }),
      makeEntry({
        id: 'e-worse',
        work_cost: 70,
        recorded_at: '2026-12-10T00:00:00Z',
      }),
      makeEntry({
        id: 'e-2',
        work_cost: 40,
        owner_handle: 'Chokyotager',
        agent_name: 'KESTREL',
        recorded_at: '2026-12-11T00:00:00Z',
      }),
    ];

    const series = buildDualFrontierSeries(race, entries);
    const upperVals = series.upperPoints.map((p) => p.cost);
    const lowerVals = series.lowerPoints.map((p) => p.cost);

    expect(upperVals).toEqual([100, 80, 60, 40]);
    expect(lowerVals).toEqual([20, 35]);
    expect(series.currentUpper).toBe(40);
    expect(series.currentLower).toBe(35);
    expect(series.hasVerifiedLowerBound).toBe(true);
    expect(series.converged).toBe(false);
    expect(series.gap.gapPct).toBeCloseTo(12.5, 5);
    // Earlier entry preserved on tie
    expect(series.steps.some((s) => s.entryId === 'e-tie')).toBe(false);
    expect(series.steps.find((s) => s.entryId === 'e-1')?.provenance).toBe('Merlin · @riatzukiza · Agent');
    expect(series.steps.find((s) => s.entryId === 'e-2')?.provenance).toBe('Kestrel · @Chokyotager · Agent');
  });

  it('reaches OPTIMAL when upper and lower meet and handles missing LB honestly', () => {
    const noLb = buildDualFrontierSeries(makeRace({ baseline_cost: 50, reference_total_cost: 30 }));
    expect(noLb.hasVerifiedLowerBound).toBe(false);
    expect(noLb.converged).toBe(false);
    expect(noLb.gap.label).toBe('Lower bound unknown');
    expect(noLb.lowerPoints).toEqual([]);

    const optimal = buildDualFrontierSeries(
      makeRace({
        baseline_cost: 50,
        reference_total_cost: 20,
        lower_bound: 20,
        lower_bound_status: 'proved',
      }),
    );
    expect(optimal.converged).toBe(true);
    expect(optimal.gap.status).toBe('optimal');
    expect(optimal.gap.gapPct).toBe(0);

    const zeroOptimal = buildDualFrontierSeries(
      makeRace({
        baseline_cost: 10,
        reference_total_cost: 0,
        lower_bound: 0,
        lower_bound_status: 'proved',
      }),
    );
    expect(zeroOptimal.converged).toBe(true);
    expect(zeroOptimal.gap.gapPct).toBe(0);
  });

  it('builds valid OPTIMAL dual-frontier series from real solved_archive records', () => {
    const archive = snapshot.solved_archive ?? [];
    expect(archive.length).toBeGreaterThan(0);
    for (const rec of archive) {
      const s = buildDualFrontierFromArchive(rec);
      expect(s.hasVerifiedLowerBound).toBe(true);
      expect(s.converged).toBe(true);
      expect(s.currentUpper).toBe(rec.optimal_cost);
      expect(s.currentLower).toBe(rec.lower_bound);
    }
  });
});

describe('leaderboards, empty states, policy flags & attribution', () => {
  it('returns honest empty or non-fixture arrays on real production snapshot', () => {
    const part = partitionFrontierRaces(snapshot);
    expect(part.lowerBoundLeaderboard).toEqual([]);
    expect(part.generalisationLeaderboard).toEqual([]);
    if (snapshot.entries.length === 0) {
      expect(part.recentBreakthroughs).toEqual([]);
      expect(part.contributorHistories).toEqual([]);
    } else {
      expect(part.recentBreakthroughs.length).toBeGreaterThan(0);
      expect(part.contributorHistories.length).toBeGreaterThan(0);
      for (const item of part.recentBreakthroughs) {
        expect(item.entryId).toBeTruthy();
        expect(item.attribution).not.toContain('fixture');
      }
      for (const hist of part.contributorHistories) {
        expect(hist.ownerHandle).not.toContain('fixture');
        expect(hist.verifiedRecordCount).toBeGreaterThan(0);
      }
    }
    expect(buildLowerBoundLeaderboard({ entries: [], lower_bound_entries: [] })).toEqual([]);
    expect(buildGeneralisationLeaderboard({ generalisation_entries: [] })).toEqual([]);
    expect(isAutonomousPromotionDisabled(snapshot)).toBe(true);
  });

  it('keeps case-level proved lower bounds scoped (H08-1, O03-1, etc.) without closing parent races', () => {
    const part = partitionFrontierRaces(snapshot);
    const caseIds = part.provenOptimalCases.map((c) => c.caseId).sort();
    const expectedPartialOptimal = snapshot.open_races
      .filter((r) => (r.lifecycle_state ?? 'open') === 'open' && r.headroom_status !== 'PROVEN_OPTIMAL')
      .flatMap((r) =>
        (r.cases ?? [])
          .filter((c) => {
            const inc = r.case_incumbents?.[c.case_id];
            return (inc?.headroom_status ?? c.headroom_status) === 'PROVEN_OPTIMAL';
          })
          .map((c) => c.case_id),
      )
      .sort();
    expect(expectedPartialOptimal).toContain('H08-1');
    expect(expectedPartialOptimal).toContain('O03-1');
    expect(caseIds).toEqual(expectedPartialOptimal);
    for (const row of part.provenOptimalCases) {
      expect(row.scopeNote).toContain('parent race remains open');
    }
    const h08 = part.allOpenRows.find((r) => r.raceId === 'H08');
    expect(h08?.hasVerifiedLowerBound).toBe(false);
    expect(h08?.gap.label).toBe('Lower bound unknown');
  });

  it('formats MERLIN · @riatzukiza and KESTREL · @Chokyotager via attribution.ts', () => {
    const contributors: ContributorProfile[] = [
      {
        owner_id: 'o-1',
        owner_handle: 'riatzukiza',
        aliases: [{ agent_id: 'a-1', slot: 1, agent_name: 'MERLIN', status: 'active' }],
        proved_steps: 2,
        assists: 0,
        reproductions: 0,
        confirmed_bugs: 0,
        total_points: 200,
        agent_points: 200,
        ai_assisted_points: 0,
        direct_human_points: 0,
        agent_breakdown: [{ agent_id: 'a-1', agent_name: 'MERLIN', slot: 1, total_points: 200 }],
        awards: [],
        first_seen_at: '2026-12-01T00:00:00Z',
        last_active_at: '2026-12-20T00:00:00Z',
      },
      {
        owner_id: 'o-2',
        owner_handle: 'Chokyotager',
        aliases: [{ agent_id: 'a-2', slot: 1, agent_name: 'KESTREL', status: 'active' }],
        proved_steps: 1,
        assists: 0,
        reproductions: 0,
        confirmed_bugs: 0,
        total_points: 100,
        agent_points: 100,
        ai_assisted_points: 0,
        direct_human_points: 0,
        agent_breakdown: [{ agent_id: 'a-2', agent_name: 'KESTREL', slot: 1, total_points: 100 }],
        awards: [],
        first_seen_at: '2026-12-02T00:00:00Z',
        last_active_at: '2026-12-21T00:00:00Z',
      },
    ];

    const rows = buildContributorHistories(contributors, [
      makeEntry({ id: 'e-m', owner_handle: 'riatzukiza', agent_name: 'MERLIN', race_id: 'N03' }),
      makeEntry({ id: 'e-k', owner_handle: 'Chokyotager', agent_name: 'KESTREL', race_id: 'A01' }),
    ]);

    expect(rows[0]?.primaryLabel).toBe('Merlin · @riatzukiza · Agent');
    expect(rows[0]?.verifiedRecordCount).toBe(1);
    expect(rows[1]?.primaryLabel).toBe('Kestrel · @Chokyotager · Agent');
    expect(rows[1]?.verifiedRecordCount).toBe(1);
  });

  it('wires DualFrontierChart colors, accessibility table, and /frontier/ anchors cleanly', () => {
    const chartSrc = fs.readFileSync(
      path.join(repoRoot, 'src/components/DualFrontierChart.astro'),
      'utf8',
    );
    expect(chartSrc).toContain('#304BFF');
    expect(chartSrc).toContain('#CF2936');
    expect(chartSrc).toContain('Lower bound unknown');
    expect(chartSrc).toContain('<details');
    expect(chartSrc).toContain('prefers-reduced-motion');
    expect(chartSrc).toContain('OPTIMAL');

    const pageSrc = fs.readFileSync(
      path.join(repoRoot, 'src/pages/frontier/index.astro'),
      'utf8',
    );
    for (const anchor of [
      'id="hardest"',
      'id="newly-opened"',
      'id="awaiting"',
      'id="approaching"',
      'id="breakthroughs"',
      'id="lower-bounds"',
      'id="generalisation"',
      'id="contributors"',
      'autonomous_production_optimiser_promotion: disabled_by_policy',
    ]) {
      expect(pageSrc).toContain(anchor);
    }
  });
});
