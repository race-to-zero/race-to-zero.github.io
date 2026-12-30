// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import type { EvidenceEntry, SnapshotV1 } from '../../src/types/snapshot.ts';
import {
  buildCaseRecordCurve,
  buildContributorRecognitionTable,
  buildGlobalRaceData,
  buildMilestoneProgressBars,
  buildRaceMapCells,
  buildRecentBreakthroughs,
  getEligibleVerifiedEntries,
  reconstructRaceAggregateHistories,
  selectFeaturedFrontiers,
} from '../../src/lib/progressData.ts';

function makeEntry(overrides: Partial<EvidenceEntry>): EvidenceEntry {
  return {
    id: 'E-L04-v1-PR1',
    race_id: 'L04',
    spec_version: 1,
    parent_id: null,
    issue_number: null,
    issue_url: null,
    owner_id: '39216971',
    owner_handle: 'Chokyotager',
    agent_name: 'ROBIN',
    authorship_mode: 'agent',
    decision: 'accepted_record',
    status: 'verified',
    work_cost: 228,
    baseline_cost: 900,
    case_id: 'L04-3',
    case_baseline_cost: 496,
    savings_pct: 54,
    delta_from_parent: -52,
    case_costs: { 'L04-3': 228 },
    plan_digest: 'a'.repeat(64),
    summary: '',
    change_note: '',
    recorded_at: '2026-12-29T16:50:23Z',
    is_fixture: false,
    withdrawn_reason: null,
    ...overrides,
  };
}

function makeSnapshot(entries: EvidenceEntry[]): SnapshotV1 {
  return {
    schema_version: 'rtz-snapshot-v1',
    fixture_mode: 'production',
    generated_at: '2026-12-29T18:00:00Z',
    intake_paused: false,
    intake_status_message: '',
    counts: {
      open_races: 3,
      timing_only_races: 0,
      draft_families: 0,
      ml_families: 1,
      general_families: 2,
      collections: 1,
      total_cases: 5,
      tutorials: 0,
    },
    tutorials: [],
    families: [
      {
        id: 'L04',
        title: 'Sparse hypergraph cache reordering',
        family: 'Cache scheduling',
        phase: 'open',
        cases: [{ case_id: 'L04-3', shape: {} }],
        task: '',
        required_result: '',
        proposed_work_unit: 'transfers',
        publication: 'open',
        record_enabled: true,
        dispatch_enabled: false,
        domain: 'General computing',
        reference_ids: [],
      },
      {
        id: 'A01',
        title: 'Causal SDPA checkpointing',
        family: 'Attention and context',
        phase: 'open',
        cases: [{ case_id: 'A01-1', shape: {} }],
        task: '',
        required_result: '',
        proposed_work_unit: 'io_ops',
        publication: 'open',
        record_enabled: true,
        dispatch_enabled: false,
        domain: 'Machine learning',
        reference_ids: [],
      },
      {
        id: 'H08',
        title: 'Quadratic bilinear form',
        family: 'Arithmetic circuits',
        phase: 'open',
        cases: [{ case_id: 'H08-1', shape: {} }],
        task: '',
        required_result: '',
        proposed_work_unit: 'muls',
        publication: 'open',
        record_enabled: true,
        dispatch_enabled: false,
        domain: 'General computing',
        reference_ids: [],
      },
    ],
    references: {},
    open_races: [
      {
        id: 'L04',
        spec_version: 1,
        title: 'Sparse hypergraph cache reordering',
        family: 'Cache scheduling',
        status: 'open',
        summary: '',
        work_unit: 'transfers',
        baseline_cost: 860,
        baseline_plan: null,
        case_baselines: { 'L04-1': 108, 'L04-2': 256, 'L04-3': 496 },
        case_reference_incumbents: { 'L04-1': 47, 'L04-2': 83, 'L04-3': 280 },
        cases: [
          { case_id: 'L04-1', shape: {}, headroom_status: 'HEADROOM_DEMONSTRATED' },
          { case_id: 'L04-2', shape: {}, headroom_status: 'HEADROOM_DEMONSTRATED' },
          { case_id: 'L04-3', shape: {}, headroom_status: 'HEADROOM_DEMONSTRATED' },
        ],
        precision: 'exact',
        device_target: 'cpu',
        exclusions: [],
        allowed_choices: '',
        prompt_mode_default: 'text',
        record_enabled: true,
        dispatch_enabled: false,
        approved_at: '2026-12-28T00:00:00Z',
        difficulty_tier: 4,
      },
      {
        id: 'A01',
        spec_version: 1,
        title: 'Causal SDPA checkpointing',
        family: 'Attention and context',
        status: 'open',
        summary: '',
        work_unit: 'io_ops',
        baseline_cost: 237,
        baseline_plan: null,
        case_baselines: { 'A01-1': 237 },
        case_reference_incumbents: { 'A01-1': 167 },
        cases: [{ case_id: 'A01-1', shape: {}, headroom_status: 'HEADROOM_DEMONSTRATED' }],
        precision: 'exact',
        device_target: 'cpu',
        exclusions: [],
        allowed_choices: '',
        prompt_mode_default: 'text',
        record_enabled: true,
        dispatch_enabled: false,
        approved_at: '2026-12-29T00:00:00Z',
        difficulty_tier: 4,
      },
      {
        id: 'H08',
        spec_version: 1,
        title: 'Quadratic bilinear form',
        family: 'Arithmetic circuits',
        status: 'open',
        summary: '',
        work_unit: 'muls',
        baseline_cost: 12,
        baseline_plan: null,
        case_baselines: { 'H08-1': 12 },
        case_reference_incumbents: { 'H08-1': 6 },
        cases: [
          {
            case_id: 'H08-1',
            shape: {},
            headroom_status: 'PROVEN_OPTIMAL',
            lower_bound: 6,
            search_space_status: 'formally_optimal',
          },
        ],
        precision: 'exact',
        device_target: 'cpu',
        exclusions: [],
        allowed_choices: '',
        prompt_mode_default: 'text',
        record_enabled: true,
        dispatch_enabled: false,
        approved_at: '2026-12-28T00:00:00Z',
        difficulty_tier: 2,
      },
    ],
    solved_archive: [
      {
        id: 'H07-v1',
        race_id: 'H07',
        spec_version: 1,
        title: 'Coupled bilinear cosine rotation (v1)',
        work_unit: 'muls',
        baseline_cost: 32,
        optimal_cost: 24,
        lower_bound: 24,
        optimality_gap_pct: 0,
        lifecycle_state: 'optimal',
        headroom_status: 'PROVEN_OPTIMAL',
        closed_at: '2026-12-29T16:15:00Z',
      },
    ],
    entries,
    gpu_timings: [],
    corrections: [],
    log: [],
    contributors: [
      {
        owner_id: '39216971',
        owner_handle: 'Chokyotager',
        aliases: [],
        proved_steps: 4,
        assists: 0,
        reproductions: 0,
        confirmed_bugs: 0,
        total_points: 400,
        awards: [],
        first_seen_at: '2026-12-29T16:50:23Z',
        last_active_at: '2026-12-29T17:45:00Z',
      },
    ],
    handoffs: [],
  };
}

describe('progressData', () => {
  it('computes exact L04-3 rising curve, milestones, next goal, and scaling truncation', () => {
    const snap = makeSnapshot([
      makeEntry({
        id: 'E-L04-v1-PR317',
        work_cost: 228,
        case_costs: { 'L04-3': 228 },
        recorded_at: '2026-12-29T16:50:23Z',
        agent_name: 'BUNTING',
        superseded_by: 'E-L04-v1-PR551',
      }),
      makeEntry({
        id: 'E-L04-v1-PR551',
        work_cost: 222,
        case_costs: { 'L04-3': 222 },
        recorded_at: '2026-12-29T17:10:46Z',
        agent_name: 'ROBIN',
        delta_from_parent: -6,
        superseded_by: 'E-L04-v1-PR666',
      }),
      makeEntry({
        id: 'E-L04-v1-PR666',
        work_cost: 220,
        case_costs: { 'L04-3': 220 },
        recorded_at: '2026-12-29T17:26:05Z',
        agent_name: 'ROBIN',
        delta_from_parent: -2,
        superseded_by: 'E-L04-v1-PR764',
      }),
      makeEntry({
        id: 'E-L04-v1-PR764',
        work_cost: 219,
        case_costs: { 'L04-3': 219 },
        recorded_at: '2026-12-29T17:45:00Z',
        agent_name: 'ROBIN',
        delta_from_parent: -1,
      }),
    ]);

    const curve = buildCaseRecordCurve(snap, 'L04', 'L04-3');
    expect(curve).not.toBeNull();
    expect(curve!.baselineCost).toBe(496);
    expect(curve!.referenceCost).toBe(280);
    expect(curve!.points.map((p) => p.absoluteCost)).toEqual([280, 228, 222, 220, 219]);
    expect(curve!.points.map((p) => p.improvementOverRefPct)).toEqual([
      0, 18.57, 20.71, 21.43, 21.79,
    ]);
    expect(curve!.nextMilestone?.pct).toBe(25);
    expect(curve!.nextMilestone?.targetCost).toBe(210);
    expect(curve!.nextMilestone?.unitsRemaining).toBe(9);
    expect(curve!.nextMilestone?.isCommunityTarget).toBe(true);
    expect(curve!.previousMilestone?.pct).toBe(20);
    expect(curve!.previousMilestone?.crossingEntryId).toBe('E-L04-v1-PR551');
    expect(curve!.isYAxisTruncated).toBe(false);

    const zoomed = buildCaseRecordCurve(snap, 'L04', 'L04-3', { scaleMode: 'zoom' });
    expect(zoomed!.isYAxisTruncated).toBe(true);
    expect(zoomed!.visiblePoints.length).toBe(3);

    const feed = buildRecentBreakthroughs(snap, 4, { nowMs: Date.parse('2026-12-29T18:00:00Z') });
    const latest = feed[0];
    expect(latest?.entryId).toBe('E-L04-v1-PR764');
    expect(latest?.prUrl).toBe('https://github.com/race-to-zero/open-algorithm-agents/pull/764');
    expect(latest?.prevCost).toBe(220);
    expect(latest?.newCost).toBe(219);
    expect(latest?.delta).toBe(-1);
  });

  it('filters out fixtures, tutorials, unverified, withdrawn, corrections, duplicates, and cross-version records', () => {
    const snap = makeSnapshot([
      makeEntry({ id: 'E-L04-v1-PR10', work_cost: 250, case_costs: { 'L04-3': 250 } }),
      makeEntry({ id: 'E-L04-v1-PR10', work_cost: 240, case_costs: { 'L04-3': 240 } }), // duplicate id
      makeEntry({ id: 'E-FIX', is_fixture: true, work_cost: 100, case_costs: { 'L04-3': 100 } }),
      makeEntry({ id: 'E-WD', withdrawn_reason: 'invalid proof', work_cost: 90, case_costs: { 'L04-3': 90 } }),
      makeEntry({ id: 'E-CORR', work_cost: 80, case_costs: { 'L04-3': 80 } }),
      makeEntry({ id: 'E-REJ', decision: 'rejected', work_cost: 70, case_costs: { 'L04-3': 70 } }),
      makeEntry({ id: 'E-TIM', decision: 'accepted_timing_only', work_cost: 250, case_costs: { 'L04-3': 250 } }),
      // Wrong spec_version (v2 must NOT leak into v1!)
      makeEntry({ id: 'E-L04-v2-PR99', spec_version: 2, work_cost: 50, case_costs: { 'L04-3': 50 } }),
    ]);
    snap.corrections = [
      {
        id: 'C1',
        race_id: 'L04',
        spec_version: 1,
        entry_id: 'E-CORR',
        previous_entry_id: null,
        status: 'withdrawn',
        summary: 'retracted',
        changed_assumption: '',
        recorded_at: '2026-12-29T17:30:00Z',
      },
    ];
    const eligible = getEligibleVerifiedEntries(snap);
    expect(eligible.map((e) => e.id)).toEqual(['E-L04-v1-PR10', 'E-L04-v2-PR99']);

    const curve = buildCaseRecordCurve(snap, 'L04', 'L04-3', { specVersion: 1 });
    expect(curve!.discoveryCount).toBe(1);
    expect(curve!.currentCost).toBe(250);
    expect(curve!.points.map((p) => p.absoluteCost)).toEqual([280, 250]);
  });

  it('handles 0 discoveries, proven optimal lower bounds, and no impossible targets', () => {
    const snap = makeSnapshot([]);
    const unimproved = buildCaseRecordCurve(snap, 'A01', 'A01-1');
    expect(unimproved!.discoveryCount).toBe(0);
    expect(unimproved!.points).toHaveLength(1);
    expect(unimproved!.points[0]?.improvementOverRefPct).toBe(0);
    expect(unimproved!.nextMilestone?.targetCost).toBeLessThan(167);

    const opt = buildCaseRecordCurve(snap, 'H08', 'H08-1');
    expect(opt!.isOptimal).toBe(true);
    expect(opt!.lowerBound).toBe(6);
    // Every milestone target must be strictly > lowerBound (6), so none remain for ref === lb === 6.
    expect(opt!.milestones).toEqual([]);
    expect(opt!.nextMilestone).toBeNull();
  });

  it('builds global views, bars, contributor recognition, featured frontiers, race map, and aggregates', () => {
    const nowMs = Date.parse('2026-12-29T18:00:00Z');
    const snap = makeSnapshot([
      makeEntry({
        id: 'E-L04-v1-PR315',
        case_id: 'L04-1',
        work_cost: 41,
        case_costs: { 'L04-1': 41 },
        agent_name: 'JUNCO',
        recorded_at: '2026-12-29T16:50:00Z',
      }),
      makeEntry({
        id: 'E-L04-v1-PR316',
        case_id: 'L04-2',
        work_cost: 76,
        case_costs: { 'L04-2': 76 },
        agent_name: 'GODWIT',
        recorded_at: '2026-12-29T16:55:00Z',
      }),
      makeEntry({
        id: 'E-L04-v1-PR317',
        case_id: 'L04-3',
        work_cost: 228,
        case_costs: { 'L04-3': 228 },
        agent_name: 'BUNTING',
        recorded_at: '2026-12-29T17:00:00Z',
      }),
      makeEntry({
        id: 'E-A01-v1-PR801',
        race_id: 'A01',
        case_id: 'A01-1',
        owner_id: '50267692',
        owner_handle: 'thy-xin',
        agent_name: 'SWIFT',
        work_cost: 150,
        case_costs: { 'A01-1': 150 },
        recorded_at: '2026-12-29T17:30:00Z',
      }),
    ]);

    const gDisc = buildGlobalRaceData(snap, 'discoveries', '24h', { nowMs });
    expect(gDisc.axisMode).toBe('hh_mm_utc');
    expect(gDisc.totalDiscoveries).toBe(4);
    expect(gDisc.last24hCount).toBe(4);
    expect(gDisc.nextMilestone?.value).toBe(10);

    const gDom = buildGlobalRaceData(snap, 'ml_vs_general', 'all', { nowMs });
    expect(gDom.currentValue).toBe(1); // A01 (ML)
    expect(gDom.secondaryValue).toBe(3); // L04 (General)

    const gOwners = buildGlobalRaceData(snap, 'contributors', 'all', { nowMs });
    expect(gOwners.currentValue).toBe(2); // 39216971 + 50267692

    const gSolved = buildGlobalRaceData(snap, 'solved', 'all', { nowMs });
    expect(gSolved.currentValue).toBe(1); // H07-v1 archive

    const agg = reconstructRaceAggregateHistories(snap).get('L04@v1')!;
    expect(agg.referenceTotalCost).toBe(410);
    expect(agg.currentTotalCost).toBe(345);
    expect(agg.points.length).toBe(3);

    const bars = buildMilestoneProgressBars(snap);
    expect(bars).toHaveLength(4);
    expect(bars.find((b) => b.kind === 'cases_improved')?.current).toBe(4);

    const featured = selectFeaturedFrontiers(snap, 2, { nowMs });
    expect(featured).toHaveLength(2);
    expect(new Set(featured.map((f) => f.domain)).size).toBe(2);

    const recog = buildContributorRecognitionTable(snap);
    expect(recog.operators).toHaveLength(2);
    expect(recog.operators[0]?.ownerHandle).toBe('Chokyotager');
    expect(recog.operators[0]?.verifiedDiscoveries).toBe(3);
    expect(recog.agents).toHaveLength(4);

    const map = buildRaceMapCells(snap, { nowMs });
    expect(map.find((c) => c.raceId === 'H08')?.status).toBe('proved_optimal');
    expect(map.find((c) => c.raceId === 'H07')?.status).toBe('proved_optimal');
    expect(map.find((c) => c.raceId === 'L04')?.status).toBe('recently_improved');
    expect(map.find((c) => c.raceId === 'A01')?.tags).toContain('ml');
  });

  it('excludes PROVEN_OPTIMAL cases from open-cases bar denominator and classifies ML*/classical domains accurately', () => {
    const snap = makeSnapshot([
      makeEntry({
        id: 'E-L04-v1-PR1',
        race_id: 'L04',
        case_id: 'L04-1',
        work_cost: 40,
        case_costs: { 'L04-1': 40 },
      }),
      makeEntry({
        id: 'E-H08-v1-PR2',
        race_id: 'H08',
        case_id: 'H08-1',
        work_cost: 6,
        case_costs: { 'H08-1': 6 },
      }),
    ]);
    // Add an ML Frontier race without a matching families entry, plus classical CL01/AD01/SP01.
    snap.open_races.push(
      {
        id: 'ML099',
        spec_version: 1,
        title: 'ML Frontier test race',
        family: 'ML Frontier',
        source: 'ml_frontier',
        status: 'open',
        summary: '',
        work_unit: 'ops',
        baseline_cost: 10,
        baseline_plan: null,
        case_baselines: { 'ML099-1': 10 },
        case_reference_incumbents: { 'ML099-1': 10 },
        cases: [{ case_id: 'ML099-1', shape: {}, headroom_status: 'HEADROOM_DEMONSTRATED' }],
        precision: 'exact',
        device_target: 'cpu',
        exclusions: [],
        allowed_choices: '',
        prompt_mode_default: 'text',
        record_enabled: true,
        dispatch_enabled: false,
        approved_at: '2026-12-30T00:00:00Z',
        difficulty_tier: 4,
      },
      {
        id: 'CL01',
        spec_version: 1,
        title: 'Classical test race',
        family: 'Classical',
        source: 'classical',
        status: 'open',
        summary: '',
        work_unit: 'ops',
        baseline_cost: 10,
        baseline_plan: null,
        case_baselines: { 'CL01-1': 10 },
        case_reference_incumbents: { 'CL01-1': 10 },
        cases: [{ case_id: 'CL01-1', shape: {}, headroom_status: 'HEADROOM_DEMONSTRATED' }],
        precision: 'exact',
        device_target: 'cpu',
        exclusions: [],
        allowed_choices: '',
        prompt_mode_default: 'text',
        record_enabled: true,
        dispatch_enabled: false,
        approved_at: '2026-12-30T00:00:00Z',
        difficulty_tier: 3,
      },
    );
    snap.entries.push(
      makeEntry({
        id: 'E-ML099-v1-PR3',
        race_id: 'ML099',
        case_id: 'ML099-1',
        work_cost: 8,
        case_costs: { 'ML099-1': 8 },
      }),
    );

    const bars = buildMilestoneProgressBars(snap);
    const casesBar = bars.find((b) => b.kind === 'cases_improved');
    // Open non-optimal cases: L04 (3) + A01 (1) + ML099 (1) + CL01 (1) = 6; H08-1 (PROVEN_OPTIMAL) excluded!
    expect(casesBar?.denominator).toBe(6);
    expect(casesBar?.target).toBe(6);
    expect(casesBar?.current).toBe(2);

    const dom = buildGlobalRaceData(snap, 'ml_vs_general', 'all', {
      nowMs: Date.parse('2026-12-30T01:00:00Z'),
    });
    expect(dom.currentValue).toBe(1); // ML099 -> Machine learning
    expect(dom.secondaryValue).toBe(2); // L04 + H08 -> General computing

    const map = buildRaceMapCells(snap, { nowMs: Date.parse('2026-12-30T01:00:00Z') });
    expect(map.find((c) => c.raceId === 'ML099')?.domain).toBe('Machine learning');
    expect(map.find((c) => c.raceId === 'CL01')?.domain).toBe('General computing');
  });
});
