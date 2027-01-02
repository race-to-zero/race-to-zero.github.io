// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { getAssignableCaseIds } from './searchSpaceStatus';
import type {
  DiverseAssignmentCohort,
  DiverseRecommendationItem,
  DiverseRecommendations,
  SnapshotV1,
} from '../types/snapshot';

const EXCLUDED_HEADROOM = new Set(['PROVEN_OPTIMAL', 'VERIFIER_LIMITED']);
const EXCLUDED_SAT = new Set(['PROVEN_OPTIMAL', 'VERIFIER_LIMITED']);
const OPTIMALITY_SAT = new Set(['SEARCH_PLATEAU', 'LOWER_BOUND_PENDING', 'COMPUTATIONALLY_EXHAUSTED']);

const COHORT_ORDER: DiverseAssignmentCohort[] = [
  'first_record_opportunities',
  'record_improvements',
  'frontier_research',
  'optimality_and_lower_bounds',
];

const COHORT_TAG: Record<string, string> = {
  first_record_opportunities: 'first-record',
  record_improvements: 'improve',
  frontier_research: 'frontier',
  optimality_and_lower_bounds: 'lower-bound',
};

export function computeRotationEpoch(generatedAt: string | undefined | null): number {
  const raw = String(generatedAt ?? '').trim();
  if (raw) {
    const ms = Date.parse(raw);
    if (Number.isFinite(ms)) {
      return Math.floor(ms / 3_600_000);
    }
  }
  // Stable deterministic FNV-1a 32-bit fallback when timestamp is unparseable.
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i += 1) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

function rotateArray<T>(items: T[], shift: number): T[] {
  const n = items.length;
  if (n <= 1) return items.slice();
  const s = ((shift % n) + n) % n;
  return s === 0 ? items.slice() : items.slice(s).concat(items.slice(0, s));
}

function parseTier(val: unknown, diffLabel?: unknown): number | null {
  if (typeof val === 'number' && Number.isInteger(val)) return val;
  if (typeof val === 'string') {
    const m = /tier\s*(\d+)/i.exec(val);
    if (m && m[1] !== undefined) return Number.parseInt(m[1], 10);
    const up = val.trim().toUpperCase().replace(/-/g, '_');
    const map: Record<string, number> = {
      INTRODUCTORY: 1,
      INTERMEDIATE: 2,
      ADVANCED: 3,
      EXPERT: 4,
      FRONTIER: 5,
      OPEN_RESEARCH: 5,
    };
    const mapped = map[up];
    if (mapped !== undefined) return mapped;
    if (/^\d+$/.test(val.trim())) return Number.parseInt(val.trim(), 10);
  }
  if (typeof diffLabel === 'string') {
    const up = diffLabel.trim().toUpperCase().replace(/-/g, '_');
    const map: Record<string, number> = {
      INTRODUCTORY: 1,
      INTERMEDIATE: 2,
      ADVANCED: 3,
      EXPERT: 4,
      FRONTIER: 5,
      OPEN_RESEARCH: 5,
    };
    const mapped = map[up];
    if (mapped !== undefined) return mapped;
  }
  return null;
}

function interleaveByFamily<T extends { checker_family: string; race_id: string; case_id: string }>(
  items: T[],
  epoch: number,
  limit: number,
  familyBandFn?: (fam: string) => number,
): T[] {
  if (items.length === 0) return [];
  const byFam = new Map<string, T[]>();
  for (const item of items) {
    const cf = item.checker_family || 'unknown';
    const arr = byFam.get(cf) ?? [];
    arr.push(item);
    byFam.set(cf, arr);
  }
  for (const [cf, bucket] of byFam.entries()) {
    bucket.sort((a, b) => a.race_id.localeCompare(b.race_id) || a.case_id.localeCompare(b.case_id));
    byFam.set(cf, rotateArray(bucket, epoch));
  }
  const fams = Array.from(byFam.keys()).sort();
  let orderedFams: string[];
  if (familyBandFn) {
    const bands = new Map<number, string[]>();
    for (const f of fams) {
      const b = familyBandFn(f);
      const arr = bands.get(b) ?? [];
      arr.push(f);
      bands.set(b, arr);
    }
    orderedFams = Array.from(bands.keys())
      .sort((a, b) => a - b)
      .flatMap((b) => rotateArray(bands.get(b)!, epoch));
  } else {
    orderedFams = rotateArray(fams, epoch);
  }

  const out: T[] = [];
  let round = 0;
  while (out.length < limit) {
    let added = false;
    for (const f of orderedFams) {
      const bucket = byFam.get(f);
      const item = bucket?.[round];
      if (item !== undefined) {
        out.push(item);
        added = true;
        if (out.length >= limit) break;
      }
    }
    if (!added) break;
    round += 1;
  }
  return out;
}

/**
 * Resolve `snapshot.task_index.diverse_recommendations`, or derive an identical
 * deterministic rotating family-diverse fallback when an older snapshot lacks it.
 */
export function resolveDiverseRecommendations(
  snapshot: SnapshotV1,
  cohortSize = 12,
  rotationSize = 24,
): DiverseRecommendations {
  const existing = snapshot.task_index?.diverse_recommendations;
  if (
    existing &&
    Array.isArray(existing.balanced_rotation) &&
    Array.isArray(existing.first_record_opportunities) &&
    existing.family_coverage
  ) {
    return existing;
  }

  const generatedAt = snapshot.generated_at ?? '';
  const epoch = computeRotationEpoch(generatedAt);

  // Build eligible task list from open_races (enriched with task_index metadata when present).
  const taskByCase = new Map<string, NonNullable<SnapshotV1['task_index']>['tasks'][number]>();
  for (const t of snapshot.task_index?.tasks ?? []) {
    if (t.race_id && t.case_id) {
      taskByCase.set(`${t.race_id}::${t.case_id}`, t);
    }
  }

  const eligible: DiverseRecommendationItem[] = [];
  const openRaces = Array.isArray(snapshot.open_races) ? snapshot.open_races : [];
  for (const r of openRaces) {
    if ((r.lifecycle_state ?? 'open') !== 'open' || r.status !== 'open') continue;
    const assignable = new Set(getAssignableCaseIds(r));
    if (assignable.size === 0) continue;
    const ciMap = r.case_incumbents ?? {};
    const cf = r.checker_family || r.family || 'unknown';
    for (const c of r.cases ?? []) {
      if (!assignable.has(c.case_id)) continue;
      const ci = ciMap[c.case_id];
      const ti = taskByCase.get(`${r.id}::${c.case_id}`);
      const hr = String(ci?.headroom_status ?? ti?.headroom_status ?? c.headroom_status ?? 'HEADROOM_UNKNOWN').toUpperCase();
      const sat = String(ti?.saturation_state ?? 'UNEXPLORED').toUpperCase();
      if (EXCLUDED_HEADROOM.has(hr) || EXCLUDED_SAT.has(sat)) continue;

      const hasRecord = Boolean(
        (typeof ti?.unique_verified_discoveries === 'number' && ti.unique_verified_discoveries > 0) ||
          ci?.entry_id ||
          ci?.source === 'competitive_record',
      );
      const discCount =
        typeof ti?.unique_verified_discoveries === 'number'
          ? ti.unique_verified_discoveries
          : hasRecord
            ? 1
            : 0;
      const priorAttempts =
        typeof ti?.prior_unsuccessful_attempts === 'number' ? ti.prior_unsuccessful_attempts : null;
      const recentAct = typeof ti?.recent_activity_count === 'number' ? ti.recent_activity_count : null;
      const diffTier = parseTier(
        ti?.difficulty_tier ?? c.difficulty_tier ?? r.difficulty_tier,
        c.difficulty ?? r.difficulty,
      );

      eligible.push({
        task_id: ti?.task_id ?? `${c.case_id}-v${r.spec_version}`,
        race_id: r.id,
        case_id: c.case_id,
        spec_version: r.spec_version,
        checker_family: ti?.checker_family || cf,
        family: r.family || cf,
        domain: ti?.domain || (r.source === 'ml_frontier' || /^ML\d{3}$/.test(r.id) ? 'Machine learning' : 'General computing'),
        headroom_status: hr,
        saturation_state: sat,
        difficulty_tier: diffTier,
        unique_verified_discoveries: discCount,
        baseline_cost: ci?.baseline_cost ?? ti?.baseline_cost ?? null,
        incumbent_cost: ci?.cost ?? ti?.incumbent_cost ?? null,
        verified_lower_bound: ci?.verified_lower_bound ?? ci?.lower_bound ?? ti?.verified_lower_bound ?? null,
        remaining_provable_gap: ci?.remaining_provable_gap ?? ti?.remaining_provable_gap ?? null,
        optimality_gap_pct: ci?.optimality_gap_pct ?? ti?.optimality_gap_pct ?? null,
        prior_unsuccessful_attempts: priorAttempts,
        recent_activity_count: recentAct,
        attempt_telemetry: priorAttempts === null ? 'unknown' : 'observed',
        cohort: 'first_record_opportunities',
      });
    }
  }

  const famTotal = new Map<string, number>();
  const famVerified = new Map<string, number>();
  for (const t of eligible) {
    famTotal.set(t.checker_family, (famTotal.get(t.checker_family) ?? 0) + 1);
    if (t.unique_verified_discoveries > 0) {
      famVerified.set(t.checker_family, (famVerified.get(t.checker_family) ?? 0) + 1);
    }
  }

  const searchEligible = eligible.filter((t) => t.saturation_state !== 'COMPUTATIONALLY_EXHAUSTED');

  const c1 = interleaveByFamily(
    searchEligible.filter((t) => t.unique_verified_discoveries === 0),
    epoch,
    cohortSize,
    (f) => {
      const cov = (famVerified.get(f) ?? 0) / Math.max(1, famTotal.get(f) ?? 1);
      return cov === 0 ? 0 : cov < 0.5 ? 1 : 2;
    },
  ).map((t) => ({ ...t, cohort: 'first_record_opportunities' as const }));

  const c2Pool = searchEligible.filter(
    (t) =>
      t.unique_verified_discoveries > 0 &&
      (t.headroom_status === 'HEADROOM_DEMONSTRATED' ||
        t.remaining_provable_gap === null ||
        t.remaining_provable_gap === undefined ||
        t.remaining_provable_gap > 0) &&
      !OPTIMALITY_SAT.has(t.saturation_state),
  );
  const c2 = interleaveByFamily(c2Pool, epoch + 1, cohortSize).map((t) => ({
    ...t,
    cohort: 'record_improvements' as const,
  }));

  const byFamSearch = new Map<string, DiverseRecommendationItem[]>();
  for (const t of searchEligible) {
    const arr = byFamSearch.get(t.checker_family) ?? [];
    arr.push(t);
    byFamSearch.set(t.checker_family, arr);
  }
  const c3Pool: DiverseRecommendationItem[] = [];
  const tier3Fams = new Set<string>();
  for (const [cf, bucket] of byFamSearch.entries()) {
    const hard = bucket.filter((t) => (t.difficulty_tier ?? 0) >= 3);
    if (hard.length > 0) {
      tier3Fams.add(cf);
      c3Pool.push(...hard);
    } else {
      const maxT = Math.max(...bucket.map((t) => t.difficulty_tier ?? -1));
      if (maxT >= 0) {
        c3Pool.push(...bucket.filter((t) => (t.difficulty_tier ?? -1) === maxT));
      } else {
        const sorted = bucket.slice().sort((a, b) => (b.baseline_cost ?? 0) - (a.baseline_cost ?? 0));
        c3Pool.push(...sorted.slice(0, Math.max(2, Math.floor(sorted.length / 4))));
      }
    }
  }
  const c3 = interleaveByFamily(c3Pool, epoch + 2, cohortSize, (f) => (tier3Fams.has(f) ? 0 : 1)).map((t) => ({
    ...t,
    cohort: 'frontier_research' as const,
  }));

  const c4Pool = eligible.filter(
    (t) =>
      OPTIMALITY_SAT.has(t.saturation_state) ||
      (typeof t.remaining_provable_gap === 'number' && t.remaining_provable_gap > 0) ||
      t.headroom_status === 'POTENTIALLY_VERIFIER_LIMITED',
  );
  const c4 = interleaveByFamily(c4Pool, epoch + 3, cohortSize).map((t) => ({
    ...t,
    cohort: 'optimality_and_lower_bounds' as const,
    formal_optimality_claimed: false,
    recommended_mode:
      t.saturation_state === 'COMPUTATIONALLY_EXHAUSTED' ||
      (typeof t.remaining_provable_gap === 'number' && t.remaining_provable_gap <= 2)
        ? 'optimality_certification'
        : 'lower_bound_discovery',
  }));

  const queues: Record<string, DiverseRecommendationItem[]> = {
    first_record_opportunities: c1,
    record_improvements: c2,
    frontier_research: c3,
    optimality_and_lower_bounds: c4,
    _fallback: interleaveByFamily(searchEligible.length > 0 ? searchEligible : eligible, epoch, eligible.length),
  };

  const numFams = famTotal.size;
  const perFamilyCap = numFams <= 1 ? rotationSize : Math.max(1, Math.ceil(rotationSize / numFams));
  const balanced: DiverseRecommendationItem[] = [];
  const used = new Set<string>();
  const rotFamCounts = new Map<string, number>();
  let prevFam: string | null = null;
  let cursor = 0;

  while (balanced.length < rotationSize) {
    const qOrder: string[] = [
      ...COHORT_ORDER.map((_, off) => COHORT_ORDER[(cursor + off) % COHORT_ORDER.length] ?? '_fallback'),
      '_fallback',
    ];
    const avail: Array<{ q: string; item: DiverseRecommendationItem }> = [];
    for (const q of qOrder) {
      const list = queues[q];
      if (!list) continue;
      for (const item of list) {
        const key = `${item.race_id}::${item.case_id}`;
        if (used.has(key)) continue;
        if ((rotFamCounts.get(item.checker_family) ?? 0) >= perFamilyCap) continue;
        avail.push({ q, item });
      }
    }
    if (avail.length === 0) break;
    const poolNow: Array<{ q: string; item: DiverseRecommendationItem }> =
      numFams >= 2 && prevFam !== null ? avail.filter((x) => x.item.checker_family !== prevFam) : avail;
    if (poolNow.length === 0) break;

    let minCnt = Infinity;
    for (const row of poolNow) {
      const cnt = rotFamCounts.get(row.item.checker_family) ?? 0;
      if (cnt < minCnt) minCnt = cnt;
    }
    const chosen = poolNow.find((row) => (rotFamCounts.get(row.item.checker_family) ?? 0) === minCnt);
    if (!chosen) break;
    used.add(`${chosen.item.race_id}::${chosen.item.case_id}`);
    rotFamCounts.set(chosen.item.checker_family, (rotFamCounts.get(chosen.item.checker_family) ?? 0) + 1);
    prevFam = chosen.item.checker_family;
    balanced.push(chosen.item);
    const cIdx = COHORT_ORDER.indexOf(chosen.q as DiverseAssignmentCohort);
    cursor = cIdx >= 0 ? (cIdx + 1) % COHORT_ORDER.length : (cursor + 1) % COHORT_ORDER.length;
  }

  const rotCountsObj: Record<string, number> = {};
  for (const [k, v] of Array.from(rotFamCounts.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
    rotCountsObj[k] = v;
  }
  const eligCountsObj: Record<string, number> = {};
  for (const [k, v] of Array.from(famTotal.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
    eligCountsObj[k] = v;
  }

  return {
    schema_version: 'rtz-diverse-assignments-v1',
    generated_at: generatedAt,
    rotation_epoch: epoch,
    first_record_opportunities: c1,
    record_improvements: c2,
    frontier_research: c3,
    optimality_and_lower_bounds: c4,
    balanced_rotation: balanced,
    family_coverage: {
      total_eligible_cases: eligible.length,
      total_eligible_families: numFams,
      distinct_families_in_rotation: rotFamCounts.size,
      max_per_family: Math.max(0, ...Array.from(rotFamCounts.values())),
      per_family_cap: perFamilyCap,
      rotation_family_counts: rotCountsObj,
      eligible_family_counts: eligCountsObj,
      attempt_telemetry_policy: 'missing_treated_as_unknown',
      inactivity_is_never_formal_optimality: true,
    },
  };
}

function formatCohortItems(items: DiverseRecommendationItem[], maxItems = 12): string {
  if (items.length === 0) return 'none currently in this cohort';
  return items
    .slice(0, maxItems)
    .map((x) => `${x.case_id} [${x.checker_family}]`)
    .join(', ');
}

/** Render compact pure-ASCII rotating family-diverse assignment lines for /agent.txt. */
export function formatDiverseRecommendationsForAgentTxt(snapshot: SnapshotV1): string[] {
  const rec = resolveDiverseRecommendations(snapshot);
  const cov = rec.family_coverage;
  const rotPreview = rec.balanced_rotation
    .map((x) => `${x.case_id} [${x.checker_family} | ${COHORT_TAG[x.cohort] ?? x.cohort}]`)
    .join(', ');

  return [
    `Rotating family-diverse task recommendations (schema: ${rec.schema_version} | epoch: ${rec.rotation_epoch} | ${cov.distinct_families_in_rotation}/${cov.total_eligible_families} checker families represented | max_per_family=${cov.max_per_family} | attempt_telemetry=${cov.attempt_telemetry_policy}):`,
    `- Balanced rotation (${rec.balanced_rotation.length} interleaved targets across all cohorts; zero consecutive same-family clustering): ${rotPreview || 'none'}`,
    `- Cohort 1 -- First-Record Opportunities (${rec.first_record_opportunities.length} zero-record open targets across families): ${formatCohortItems(rec.first_record_opportunities)}`,
    `- Cohort 2 -- Record Improvements (${rec.record_improvements.length} active-headroom targets with existing verified records): ${formatCohortItems(rec.record_improvements)}`,
    `- Cohort 3 -- Frontier Research (${rec.frontier_research.length} hard tier>=3 / top-tier targets balanced across checker families): ${formatCohortItems(rec.frontier_research)}`,
    `- Cohort 4 -- Optimality & Lower-Bound Proofs (${rec.optimality_and_lower_bounds.length} plateau/near-bound targets; inactivity or record coverage NEVER equals PROVEN_OPTIMAL): ${formatCohortItems(rec.optimality_and_lower_bounds)}`,
  ];
}
