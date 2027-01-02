// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import rawSnapshot from '../../src/data/snapshot.json';
import { formatAttribution, formatContributorSummary } from '../../src/lib/attribution';
import { buildDualChartSeries } from '../../src/lib/charts';
import { computeProgressPct } from '../../src/lib/scoring';
import {
  aggregateSearchSpaceStatus,
  buildSearchSpaceSummary,
  getAssignableCaseIds,
  getExcludedCases,
  isCaseBotEligible,
} from '../../src/lib/searchSpaceStatus';
import { generateShareCardSvg } from '../../src/lib/shareCard';
import type { ContributorProfile, EvidenceEntry, SnapshotV1 } from '../../src/types/snapshot';

const snapshot = rawSnapshot as unknown as SnapshotV1;

describe('searchSpaceStatus helpers (Rules A & B)', () => {
  it('aggregates canonical family statuses including O02 partially_verifier_limited', () => {
    expect(aggregateSearchSpaceStatus([])).toBe('open');
    expect(aggregateSearchSpaceStatus(['open', 'open'])).toBe('open');
    expect(
      aggregateSearchSpaceStatus(['open', 'verifier_limited', 'potentially_verifier_limited']),
    ).toBe('partially_verifier_limited');
    expect(aggregateSearchSpaceStatus(['verifier_limited', 'verifier_limited'])).toBe(
      'verifier_limited',
    );
    expect(aggregateSearchSpaceStatus(['potentially_verifier_limited'])).toBe(
      'potentially_verifier_limited',
    );
    expect(aggregateSearchSpaceStatus(['formally_optimal', 'globally_optimal'])).toBe(
      'formally_optimal',
    );
    expect(aggregateSearchSpaceStatus(['closed', 'closed'])).toBe('closed');
  });

  it('builds exact O02 summary and enforces Rule B bot eligibility exclusions', () => {
    const o02Summary = buildSearchSpaceSummary([
      { caseId: 'O02-1', status: 'open' },
      { caseId: 'O02-2', status: 'verifier_limited' },
      { caseId: 'O02-3', status: 'potentially_verifier_limited' },
    ]);
    expect(o02Summary.status).toBe('partially_verifier_limited');
    expect(o02Summary.openCases).toEqual(['O02-1']);
    expect(o02Summary.limitedCases).toEqual(['O02-2']);
    expect(o02Summary.potentialCases).toEqual(['O02-3']);
    expect(o02Summary.detail).toBe(
      'Partially verifier-limited — 1 case open for improvement (O02-1)',
    );

    expect(isCaseBotEligible('open')).toBe(true);
    expect(isCaseBotEligible('potentially_verifier_limited')).toBe(true);
    expect(isCaseBotEligible('verifier_limited')).toBe(false);
    expect(isCaseBotEligible('formally_optimal')).toBe(false);
    expect(isCaseBotEligible('globally_optimal')).toBe(false);
    expect(isCaseBotEligible('closed')).toBe(false);
    expect(isCaseBotEligible('open', false)).toBe(false);
    expect(isCaseBotEligible('open', undefined, 'closed')).toBe(false);

    const mixedRace = {
      lifecycle_state: 'open',
      cases: [
        { case_id: 'O02-1', search_space_status: 'open' },
        { case_id: 'O02-2', search_space_status: 'verifier_limited' },
        { case_id: 'O02-3', search_space_status: 'potentially_verifier_limited' },
      ],
    };
    expect(getAssignableCaseIds(mixedRace)).toEqual(['O02-1', 'O02-3']);
    expect(getExcludedCases(mixedRace)).toEqual([
      { caseId: 'O02-2', status: 'verifier_limited' },
    ]);

    for (const closedStatus of ['verifier_limited', 'formally_optimal', 'closed'] as const) {
      expect(
        getAssignableCaseIds({
          lifecycle_state: 'open',
          cases: [
            { case_id: 'X-1', search_space_status: closedStatus },
            { case_id: 'X-2', search_space_status: closedStatus },
          ],
        }),
      ).toEqual([]);
    }
  });
});

describe('synced production snapshot integrity (open races / 10 solved archive / assignable / PR #74)', () => {
  it('matches exact open race, solved archive, case, research issue, task_index, PR #74, and freshness invariants', () => {
    const activeOpen = snapshot.open_races.filter(
      (r) => (r.lifecycle_state ?? 'open') === 'open' && r.headroom_status !== 'PROVEN_OPTIMAL',
    );
    const solved = snapshot.solved_archive ?? [];
    expect(solved.length).toBeGreaterThanOrEqual(10);
    // Archived optimal families remain in snapshot.open_races with lifecycle_state='optimal' for historical continuity;
    // activeOpen excludes them so counts.open_races matches activeOpen.length.
    expect(snapshot.open_races.length).toBeGreaterThanOrEqual(211);
    expect(activeOpen.length).toBeGreaterThanOrEqual(200);
    expect(snapshot.counts.open_races).toBe(activeOpen.length);
    expect(snapshot.counts.primary_open_families).toBe(
      activeOpen.filter((r) => r.source !== 'classical' && r.source !== 'ml_frontier').length,
    );
    expect(snapshot.counts.classical_open_families).toBe(activeOpen.filter((r) => r.source === 'classical').length);
    const mlOpen = activeOpen.filter((r) => r.source === 'ml_frontier');
    expect(mlOpen.length).toBeGreaterThanOrEqual(66);
    expect(snapshot.counts.ml_frontier_open_count).toBe(mlOpen.length);
    expect(snapshot.counts.ml_frontier_total_families).toBeGreaterThanOrEqual(100);
    if (snapshot.counts.ml_frontier_roadmap_families !== undefined) {
      expect(snapshot.counts.ml_frontier_roadmap_families).toBe(100);
    }
    expect(snapshot.ml_frontier?.total_families).toBe(100);
    const mlStatus = snapshot.ml_frontier?.counts_by_status;
    expect(
      (mlStatus?.open ?? 0) + (mlStatus?.needs_new_verifier ?? 0) + (mlStatus?.research_draft ?? 0),
    ).toBe(100);
    expect(mlStatus?.open ?? 0).toBeGreaterThanOrEqual(68);
    const activeOpenIds = new Set(activeOpen.map((r) => r.id));
    const archivedMlIds = new Set(
      solved.map((s) => s.race_id).filter((id) => !activeOpenIds.has(id)),
    );
    const roadmapOpenIds = [
      ...(snapshot.ml_frontier?.ml_frontier_open_ids ?? [
        ...(snapshot.ml_frontier?.wave_a_open_ids ?? []),
        ...(snapshot.ml_frontier?.wave_b_open_ids ?? []),
      ]),
    ]
      .filter((id) => !archivedMlIds.has(id))
      .sort();
    const mlOpenIds = mlOpen.map((r) => r.id).sort();
    // Every active Gen I roadmap race must be present; Gen II+ races (ML101+) expand beyond the 100-family roadmap.
    for (const id of roadmapOpenIds) {
      expect(mlOpenIds).toContain(id);
    }
    const roadmapSet = new Set(roadmapOpenIds);
    const extraGen2Ids = mlOpenIds.filter((id) => !roadmapSet.has(id));
    for (const id of extraGen2Ids) {
      expect(id).toMatch(/^(?:ML(10[1-9]|1[1-9][0-9]|[2-9][0-9]{2,})|G4-[0-9]{2})$/);
    }
    let openCompetitiveCases = 0;
    let assignableCases = 0;
    let formallyOptimalCases = 0;
    for (const r of snapshot.open_races) {
      for (const c of (r.cases ?? []) as Array<{
        headroom_status?: string;
        lifecycle_state?: string;
        bot_eligible?: boolean;
      }>) {
        const isOpt =
          c.headroom_status === 'PROVEN_OPTIMAL' || (c.lifecycle_state ?? r.lifecycle_state ?? 'open') === 'optimal';
        if (isOpt) {
          formallyOptimalCases += 1;
        } else {
          openCompetitiveCases += 1;
        }
        if (c.bot_eligible === true) {
          assignableCases += 1;
        }
      }
    }
    expect(snapshot.counts.open_competitive_cases).toBe(openCompetitiveCases);
    expect(snapshot.counts.assignable_cases).toBe(assignableCases);
    expect(snapshot.counts.formally_optimal_cases).toBe(formallyOptimalCases);
    expect(snapshot.counts.solved_challenges).toBe(solved.length);

    const solvedIds = new Set(solved.map((s) => s.race_id));
    for (const optId of ['H05', 'H07', 'I05', 'I06', 'K04', 'ML061', 'ML062', 'N06', 'S02', 'S03']) {
      expect(solvedIds.has(optId)).toBe(true);
    }
    for (const item of solved) {
      expect(item.optimal_cost).toBe(item.lower_bound);
      expect(item.optimality_gap_pct).toBe(0);
      if (item.is_shipped_reference === false) {
        expect(item.solution_discoverer ?? '').toMatch(/PRs? #.*points preserved/i);
      } else {
        expect(item.solution_discoverer ?? '').toMatch(/0 pts/i);
      }
      expect(item.theorem).toBeTruthy();
    }

    const activeIds = new Set(activeOpen.map((r) => r.id));
    expect(activeIds.has('CL13')).toBe(true);
    expect(activeIds.has('O02')).toBe(true);
    expect(activeIds.has('O03')).toBe(true);
    expect(activeIds.has('N03')).toBe(true);
    for (const demoted of ['M03', 'M04', 'E08']) {
      expect(activeIds.has(demoted)).toBe(false);
    }
    for (const m2 of ['O04', 'A05', 'G02', 'F01', 'D03', 'S05', 'A01', 'CL01']) {
      expect(activeIds.has(m2)).toBe(true);
    }

    const researchIssues = snapshot.community?.research_issues?.issues ?? [];
    expect(researchIssues.length).toBeGreaterThanOrEqual(66);

    const tasks =
      (snapshot.task_index as unknown as {
        tasks?: Array<{
          race_id: string;
          case_id?: string;
          bot_eligible?: boolean;
          headroom_status?: string;
          status?: string;
        }>;
      })?.tasks ?? [];
    expect(tasks).toHaveLength(snapshot.counts.assignable_cases ?? 622);
    expect(tasks.every((t) => t.bot_eligible === true)).toBe(true);
    expect(tasks.some((t) => t.case_id === 'O02-2')).toBe(false);
    expect(tasks.some((t) => t.case_id === 'O03-1')).toBe(false);
    expect(tasks.some((t) => t.case_id === 'ML061-1')).toBe(false);
    expect(tasks.some((t) => t.case_id === 'ML062-3')).toBe(false);
    expect(tasks.some((t) => t.case_id === 'ML001-1')).toBe(false);
    expect(tasks.some((t) => t.case_id === 'ML002-1')).toBe(false);
    expect(tasks.every((t) => activeIds.has(t.race_id))).toBe(true);
    expect(tasks.every((t) => t.headroom_status !== 'PROVEN_OPTIMAL')).toBe(true);
    expect(tasks.every((t) => t.headroom_status !== 'VERIFIER_LIMITED')).toBe(true);
    expect(tasks.every((t) => t.status !== 'draft')).toBe(true);

    const o02 = snapshot.open_races.find((r) => r.id === 'O02');
    expect(o02).toBeDefined();
    expect(o02?.search_space_status).toBe('partially_verifier_limited');
    expect(getAssignableCaseIds(o02!)).toEqual(['O02-1', 'O02-3']);
    expect(getExcludedCases(o02!)).toEqual([
      { caseId: 'O02-2', status: 'verifier_limited' },
    ]);

    const o03 = snapshot.open_races.find((r) => r.id === 'O03');
    expect(o03).toBeDefined();
    expect(getAssignableCaseIds(o03!)).toEqual(['O03-2', 'O03-3']);
    expect(getExcludedCases(o03!)).toEqual([
      { caseId: 'O03-1', status: 'formally_optimal' },
    ]);

    if (snapshot.entries.length > 0) {
      expect(typeof o02?.aggregate_incumbent_cost).toBe('number');
      expect(o02?.aggregate_incumbent_cost).toBeLessThanOrEqual(425);
      // PR #74 preserved with >=100 pts (shipped references earn 0 pts)
      expect(snapshot.entries.some((e) => e.id === 'E-O02-v1-PR74' && e.work_cost === 31)).toBe(true);
      const choky = snapshot.contributors.find((c) => c.owner_handle === 'Chokyotager');
      expect(choky?.total_points).toBeGreaterThanOrEqual(100);
      expect(typeof snapshot.last_scientific_record_utc).toBe('string');
      expect(snapshot.last_scientific_record_utc).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
    } else {
      expect(o02?.aggregate_incumbent_cost).toBe(429);
      expect(snapshot.last_scientific_record_utc).toBeNull();
    }
    expect(typeof snapshot.last_synced_utc).toBe('string');
    expect(snapshot.intake_status_message).not.toMatch(/disabled_by_policy/i);
    for (const r of snapshot.open_races) {
      expect(r.device_target).not.toMatch(/disabled_by_policy/i);
      expect(r.summary).not.toMatch(/disabled_by_policy/i);
    }
  });
});

describe('synthetic PR #74 verified-entry render contract (in-memory only)', () => {
  it('renders E-O02-v1-PR74 with merge_commit_sha, 100 pts, and freshness cleanly', () => {
    const mergeSha = 'a'.repeat(40);
    const pr74Entry: EvidenceEntry & { merge_commit_sha: string } = {
      id: 'E-O02-v1-PR74',
      discovery_id: 'RTZ-000074',
      race_id: 'O02',
      spec_version: 1,
      parent_id: null,
      issue_number: 4,
      issue_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/4',
      owner_id: '39216971',
      owner_handle: 'Chokyotager',
      authorship_mode: 'human',
      decision: 'accepted_record',
      status: 'verified',
      formal_status: 'verified',
      performance_evidence: 'T0',
      gpu_benchmarking: 'planned',
      work_cost: 31,
      baseline_cost: 42,
      case_id: 'O02-1',
      case_baseline_cost: 42,
      all_cases_present: false,
      savings_pct: computeProgressPct(31, 42),
      delta_from_parent: -11,
      theorem: 'checkTopKHammingLeK_sound',
      lean_version: '4.14.0',
      axioms: ['Classical.choice', 'Quot.sound', 'propext'],
      plan_digest: 'b'.repeat(64),
      summary: 'Verified 31-comparator top-3 network on 16 wires beating baseline 42.',
      change_note: 'Direct unrestricted network verified via Hamming-weight <= 3 principle.',
      recorded_at: '2026-12-29T12:00:00Z',
      merge_commit_sha: mergeSha,
    };

    const contributor: ContributorProfile = {
      owner_id: '39216971',
      owner_handle: 'Chokyotager',
      aliases: [],
      proved_steps: 1,
      assists: 0,
      reproductions: 0,
      confirmed_bugs: 0,
      total_points: 100,
      direct_human_points: 100,
      agent_breakdown: [],
      awards: [],
      first_seen_at: '2026-12-29T12:00:00Z',
      last_active_at: '2026-12-29T12:00:00Z',
    };

    const memSnap: SnapshotV1 = {
      ...snapshot,
      last_scientific_record_utc: '2026-12-29T12:00:00Z',
      entries: [pr74Entry],
      contributors: [contributor],
    };

    expect((memSnap.entries[0] as EvidenceEntry & { merge_commit_sha?: string }).merge_commit_sha).toBe(
      mergeSha,
    );
    expect(memSnap.last_scientific_record_utc).toBe('2026-12-29T12:00:00Z');
    expect(computeProgressPct(31, 42)).toBeCloseTo(26.19, 1);

    const attr = formatAttribution(pr74Entry);
    expect(attr).toBe('@Chokyotager · Human');
    expect(attr).not.toContain('undefined');

    const cSummary = formatContributorSummary(contributor);
    expect(cSummary.totalPoints).toBe(100);
    expect(cSummary.primaryLabel).toContain('@Chokyotager');

    const series = buildDualChartSeries(memSnap, 'O02');
    expect(series.showWorkChart).toBe(true);
    expect(series.workPoints.length).toBeGreaterThanOrEqual(0);

    const svg = generateShareCardSvg({
      raceId: pr74Entry.race_id,
      raceTitle: 'Top-k comparator network',
      specVersion: pr74Entry.spec_version,
      workUnit: 'comparators',
      baselineCost: pr74Entry.baseline_cost,
      newCost: pr74Entry.work_cost,
      agentName: 'Human',
      ownerHandle: pr74Entry.owner_handle,
      decisionLabel: 'accepted record',
      highlightedStep: pr74Entry.change_note,
      recordedAt: pr74Entry.recorded_at,
      entryId: pr74Entry.id,
    });
    expect(svg).toContain('<svg');
    expect(svg).toContain('O02');
    expect(svg).toContain('31');
    expect(svg).toContain('@Chokyotager');
    expect(svg).not.toMatch(/\b(undefined|NaN|Infinity)\b/);
  });
});
