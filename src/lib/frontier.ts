// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { formatAttribution, formatContributorSummary } from './attribution';
import type {
  ApprovedRace,
  AuthorshipMode,
  ContributorProfile,
  DifficultyLevel,
  EvidenceEntry,
  GeneralisationEntry,
  LowerBoundEntry,
  LowerBoundStep,
  MlFrontierFamily,
  SnapshotV1,
  SolvedArchiveRecord,
} from '../types/snapshot';

export const DIFFICULTY_LEVELS: readonly DifficultyLevel[] = [
  'INTRODUCTORY',
  'INTERMEDIATE',
  'ADVANCED',
  'EXPERT',
  'FRONTIER',
  'OPEN_RESEARCH',
] as const;

export type ClassifiedDifficulty = DifficultyLevel | 'UNCLASSIFIED';

export const DIFFICULTY_META: Readonly<
  Record<
    ClassifiedDifficulty,
    { label: string; shortLabel: string; rank: number; badgeClass: string; description: string }
  >
> = {
  INTRODUCTORY: {
    label: 'Introductory',
    shortLabel: 'Introductory',
    rank: 1,
    badgeClass: 'badge badge-open',
    description: 'Accessible entry-level contracts and small structural bounds.',
  },
  INTERMEDIATE: {
    label: 'Intermediate',
    shortLabel: 'Intermediate',
    rank: 2,
    badgeClass: 'badge badge-draft',
    description: 'Non-trivial algebraic or scheduling reductions beyond greedy baselines.',
  },
  ADVANCED: {
    label: 'Advanced',
    shortLabel: 'Advanced',
    rank: 3,
    badgeClass: 'badge badge-review',
    description: 'Multi-step kernels and tighter exact arithmetic or reuse spaces.',
  },
  EXPERT: {
    label: 'Expert',
    shortLabel: 'Expert',
    rank: 4,
    badgeClass: 'badge badge-review',
    description: 'Deep circuit, tensor, or compiler optimization subproblems.',
  },
  FRONTIER: {
    label: 'Frontier',
    shortLabel: 'Frontier',
    rank: 5,
    badgeClass: 'badge badge-timing',
    description: 'High-leverage machine learning and algorithmic frontier families.',
  },
  OPEN_RESEARCH: {
    label: 'Open Research',
    shortLabel: 'Open Research',
    rank: 6,
    badgeClass: 'badge badge-timing',
    description: 'Unresolved complexity or algorithmic structure with open mathematical bounds.',
  },
  UNCLASSIFIED: {
    label: 'Unclassified',
    shortLabel: 'Unclassified',
    rank: 0,
    badgeClass: 'badge badge-draft',
    description: 'No explicit difficulty rating published in this snapshot yet.',
  },
};

export function normalizeDifficulty(raw?: string | null): DifficultyLevel | null {
  if (!raw || typeof raw !== 'string') return null;
  const key = raw.trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (key === 'INTRODUCTORY') return 'INTRODUCTORY';
  if (key === 'INTERMEDIATE') return 'INTERMEDIATE';
  if (key === 'ADVANCED') return 'ADVANCED';
  if (key === 'EXPERT') return 'EXPERT';
  if (key === 'FRONTIER') return 'FRONTIER';
  if (key === 'OPEN_RESEARCH') return 'OPEN_RESEARCH';
  return null;
}

function difficultyFromNumericTier(tier: number | null | undefined): DifficultyLevel | null {
  if (typeof tier !== 'number' || !Number.isFinite(tier)) return null;
  const n = Math.round(tier);
  if (n <= 0) return null;
  if (n === 1) return 'INTRODUCTORY';
  if (n === 2) return 'INTERMEDIATE';
  if (n === 3) return 'ADVANCED';
  if (n === 4) return 'EXPERT';
  if (n === 5) return 'FRONTIER';
  return 'OPEN_RESEARCH';
}

function difficultyFromMlTierStrings(
  tiers: readonly string[] | null | undefined,
): DifficultyLevel | null {
  if (!Array.isArray(tiers) || tiers.length === 0) return null;
  let bestRank = 0;
  let bestLevel: DifficultyLevel | null = null;
  for (const raw of tiers) {
    const clean = String(raw ?? '').trim().toLowerCase();
    let candidate: DifficultyLevel | null = null;
    if (clean === 'open research' || clean === 'open_research') {
      candidate = 'OPEN_RESEARCH';
    } else if (clean === 'frontier') {
      candidate = 'FRONTIER';
    } else {
      const m = /^tier\s*(\d+)$/.exec(clean);
      if (m) {
        candidate = difficultyFromNumericTier(Number(m[1]));
      }
    }
    if (candidate && DIFFICULTY_META[candidate].rank > bestRank) {
      bestRank = DIFFICULTY_META[candidate].rank;
      bestLevel = candidate;
    }
  }
  return bestLevel;
}

export interface DifficultyResolution {
  level: ClassifiedDifficulty;
  source: 'explicit' | 'difficulty_tier' | 'ml_roadmap' | 'unclassified';
}

/**
 * Resolves a race's 6-level difficulty classification without inventing fake ratings.
 * Falls back honestly to UNCLASSIFIED when no explicit rating, numeric tier, or
 * ML Frontier roadmap tier exists in the snapshot.
 */
export function resolveDifficulty(
  race: Pick<ApprovedRace, 'difficulty' | 'difficulty_tier'>,
  mlFamily?: Pick<MlFrontierFamily, 'difficulty_tiers'> | null,
): DifficultyResolution {
  const explicit = normalizeDifficulty(race.difficulty);
  if (explicit) {
    return { level: explicit, source: 'explicit' };
  }
  const fromNum = difficultyFromNumericTier(race.difficulty_tier);
  if (fromNum) {
    return { level: fromNum, source: 'difficulty_tier' };
  }
  const fromMl = difficultyFromMlTierStrings(mlFamily?.difficulty_tiers);
  if (fromMl) {
    return { level: fromMl, source: 'ml_roadmap' };
  }
  return { level: 'UNCLASSIFIED', source: 'unclassified' };
}

export type OptimalityGapStatus = 'optimal' | 'open' | 'unknown' | 'contradiction';

export interface OptimalityGapResult {
  absoluteGap: number | null;
  gapPct: number | null;
  status: OptimalityGapStatus;
  label: string;
}

/**
 * Computes gap between verified upper bound and proved lower bound.
 * Never fabricates 0% or guesses when lower bound is absent; handles zero-cost
 * exact matches cleanly without division by zero.
 */
export function computeOptimalityGap(
  upper: number | null | undefined,
  lower: number | null | undefined,
): OptimalityGapResult {
  if (
    typeof upper !== 'number' ||
    !Number.isFinite(upper) ||
    typeof lower !== 'number' ||
    !Number.isFinite(lower)
  ) {
    return {
      absoluteGap: null,
      gapPct: null,
      status: 'unknown',
      label: 'Lower bound unknown',
    };
  }

  if (lower > upper) {
    return {
      absoluteGap: lower - upper,
      gapPct: null,
      status: 'contradiction',
      label: 'Integrity hold (lower > upper)',
    };
  }

  if (upper === lower) {
    return {
      absoluteGap: 0,
      gapPct: 0,
      status: 'optimal',
      label: 'OPTIMAL (0.0% gap)',
    };
  }

  const absoluteGap = upper - lower;
  if (upper === 0) {
    return {
      absoluteGap,
      gapPct: null,
      status: 'open',
      label: `${absoluteGap.toLocaleString('en-US')} unit gap`,
    };
  }

  const gapPct = (absoluteGap / upper) * 100;
  return {
    absoluteGap,
    gapPct,
    status: 'open',
    label: `${gapPct.toFixed(1)}% gap`,
  };
}

export type DualFrontierStepKind =
  | 'baseline'
  | 'reference'
  | 'upper_bound'
  | 'lower_bound'
  | 'optimal';

export interface DualFrontierStep {
  index: number;
  kind: DualFrontierStepKind;
  label: string;
  cost: number;
  upperCost: number | null;
  lowerCost: number | null;
  gap: OptimalityGapResult;
  provenance: string;
  recordedAt: string | null;
  entryId: string | null;
  theorem: string | null;
}

export interface DualFrontierSeries {
  raceId: string;
  specVersion: number;
  title: string;
  scopeLabel: string;
  workUnit: string | null;
  baselineCost: number | null;
  currentUpper: number | null;
  currentLower: number | null;
  hasVerifiedLowerBound: boolean;
  gap: OptimalityGapResult;
  converged: boolean;
  hasContradiction: boolean;
  steps: DualFrontierStep[];
  upperPoints: Array<{ stepIndex: number; cost: number; label: string; kind: DualFrontierStepKind }>;
  lowerPoints: Array<{ stepIndex: number; cost: number; label: string; kind: DualFrontierStepKind }>;
  isCaseScoped: boolean;
  caseId: string | null;
  sourceKind: 'open_race' | 'open_case' | 'solved_archive';
  href: string;
}

interface RawBoundEvent {
  kind: 'baseline' | 'reference' | 'upper_bound' | 'lower_bound';
  value: number;
  label: string;
  provenance: string;
  recordedAt: string | null;
  sortKey: number;
  tieKey: string;
  entryId: string | null;
  theorem: string | null;
}

const VALID_LB_STATUSES = new Set(['verified', 'proved']);

function parseIsoMs(iso?: string | null): number | null {
  if (!iso || typeof iso !== 'string') return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

function isFiniteNonNeg(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0;
}

function formatEntryProvenance(entry: Pick<EvidenceEntry, 'owner_handle' | 'agent_name' | 'authorship_mode'>): string {
  return formatAttribution({
    owner_handle: entry.owner_handle,
    agent_name: entry.agent_name ?? null,
    authorship_mode: (entry.authorship_mode ?? null) as AuthorshipMode | null,
  });
}

function assembleSeries(params: {
  raceId: string;
  specVersion: number;
  title: string;
  scopeLabel: string;
  workUnit: string | null;
  baselineCost: number | null;
  rawEvents: RawBoundEvent[];
  isCaseScoped: boolean;
  caseId: string | null;
  sourceKind: 'open_race' | 'open_case' | 'solved_archive';
  href: string;
}): DualFrontierSeries {
  const kindOrder: Record<RawBoundEvent['kind'], number> = {
    baseline: 0,
    reference: 1,
    upper_bound: 2,
    lower_bound: 3,
  };

  const sorted = params.rawEvents.slice().sort((a, b) => {
    if (a.sortKey !== b.sortKey) return a.sortKey - b.sortKey;
    const ko = kindOrder[a.kind] - kindOrder[b.kind];
    if (ko !== 0) return ko;
    return a.tieKey.localeCompare(b.tieKey);
  });

  const steps: DualFrontierStep[] = [];
  const upperPoints: DualFrontierSeries['upperPoints'] = [];
  const lowerPoints: DualFrontierSeries['lowerPoints'] = [];

  let currentUpper: number | null = null;
  let currentLower: number | null = null;

  for (const ev of sorted) {
    if (ev.kind === 'lower_bound') {
      // Lower-bound staircase is strictly ascending (ignore weaker or duplicate bounds).
      if (currentLower !== null && ev.value <= currentLower) continue;
      currentLower = ev.value;
    } else {
      // Upper-bound staircase is strictly descending (preserve earlier entry on ties).
      if (currentUpper !== null && ev.value >= currentUpper) continue;
      currentUpper = ev.value;
    }

    const gap = computeOptimalityGap(currentUpper, currentLower);
    const stepKind: DualFrontierStepKind =
      gap.status === 'optimal' && ev.kind !== 'baseline' ? 'optimal' : ev.kind;
    const stepIndex = steps.length;

    steps.push({
      index: stepIndex,
      kind: stepKind,
      label: ev.label,
      cost: ev.value,
      upperCost: currentUpper,
      lowerCost: currentLower,
      gap,
      provenance: ev.provenance,
      recordedAt: ev.recordedAt,
      entryId: ev.entryId,
      theorem: ev.theorem,
    });

    if (ev.kind === 'lower_bound') {
      lowerPoints.push({
        stepIndex,
        cost: ev.value,
        label: ev.label,
        kind: stepKind,
      });
    } else {
      upperPoints.push({
        stepIndex,
        cost: ev.value,
        label: ev.label,
        kind: stepKind,
      });
    }
  }

  const finalGap = computeOptimalityGap(currentUpper, currentLower);
  const hasVerifiedLowerBound = currentLower !== null;

  return {
    raceId: params.raceId,
    specVersion: params.specVersion,
    title: params.title,
    scopeLabel: params.scopeLabel,
    workUnit: params.workUnit,
    baselineCost: params.baselineCost,
    currentUpper,
    currentLower,
    hasVerifiedLowerBound,
    gap: finalGap,
    converged: finalGap.status === 'optimal',
    hasContradiction: finalGap.status === 'contradiction',
    steps,
    upperPoints,
    lowerPoints,
    isCaseScoped: params.isCaseScoped,
    caseId: params.caseId,
    sourceKind: params.sourceKind,
    href: params.href,
  };
}

export interface BuildDualFrontierOptions {
  lowerBoundSteps?: readonly LowerBoundStep[] | null;
  caseId?: string | null;
}

/**
 * Builds a dual-frontier series for an open race from baseline, shipped reference,
 * verified upper-bound record entries, and verified lower-bound proofs.
 * Enforces strictly descending upper bounds and strictly ascending lower bounds.
 */
export function buildDualFrontierSeries(
  race: ApprovedRace,
  entries: readonly EvidenceEntry[] = [],
  options: BuildDualFrontierOptions = {},
): DualFrontierSeries {
  const targetCaseId = options.caseId ?? null;
  const rawEvents: RawBoundEvent[] = [];

  if (targetCaseId) {
    const caseSpec = race.cases.find((c) => c.case_id === targetCaseId) ?? null;
    const inc = race.case_incumbents?.[targetCaseId] ?? null;
    const baseCost =
      inc && isFiniteNonNeg(inc.baseline_cost)
        ? inc.baseline_cost
        : isFiniteNonNeg(race.case_baselines?.[targetCaseId])
          ? race.case_baselines![targetCaseId]!
          : null;
    const refCost =
      inc && isFiniteNonNeg(inc.reference_cost)
        ? inc.reference_cost
        : isFiniteNonNeg(race.case_reference_incumbents?.[targetCaseId])
          ? race.case_reference_incumbents![targetCaseId]!
          : null;

    if (baseCost !== null) {
      rawEvents.push({
        kind: 'baseline',
        value: baseCost,
        label: 'Frozen baseline',
        provenance: 'Frozen baseline (0 pts)',
        recordedAt: race.approved_at ?? null,
        sortKey: -2_000_000_000_000,
        tieKey: '000-baseline',
        entryId: null,
        theorem: null,
      });
    }
    if (refCost !== null) {
      rawEvents.push({
        kind: 'reference',
        value: refCost,
        label: 'Shipped reference',
        provenance: 'Shipped reference (0 pts)',
        recordedAt: race.approved_at ?? null,
        sortKey: -1_999_999_999_000,
        tieKey: '001-reference',
        entryId: null,
        theorem: null,
      });
    }

    const matchingEntries = entries.filter(
      (e) =>
        e.race_id === race.id &&
        e.case_id === targetCaseId &&
        e.status === 'verified' &&
        e.work_cost !== null &&
        Number.isFinite(e.work_cost) &&
        e.work_cost >= 0,
    );

    matchingEntries.forEach((e, idx) => {
      const ts = parseIsoMs(e.recorded_at) ?? idx;
      if (e.entry_kind === 'lower_bound') {
        rawEvents.push({
          kind: 'lower_bound',
          value: e.work_cost!,
          label: e.summary || 'Verified lower bound',
          provenance: formatEntryProvenance(e),
          recordedAt: e.recorded_at ?? null,
          sortKey: ts,
          tieKey: `lb-${e.id}`,
          entryId: e.id,
          theorem: e.theorem ?? null,
        });
      } else if (e.decision === 'accepted_record') {
        rawEvents.push({
          kind: 'upper_bound',
          value: e.work_cost!,
          label: e.summary || `Verified record ${e.id}`,
          provenance: formatEntryProvenance(e),
          recordedAt: e.recorded_at ?? null,
          sortKey: ts,
          tieKey: `ub-${e.id}`,
          entryId: e.id,
          theorem: e.theorem ?? null,
        });
      }
    });

    const caseLb = inc?.lower_bound ?? caseSpec?.lower_bound ?? null;
    const caseLbStatus = String(
      inc?.lower_bound_status ?? caseSpec?.lower_bound_status ?? '',
    ).toLowerCase();
    if (isFiniteNonNeg(caseLb) && VALID_LB_STATUSES.has(caseLbStatus)) {
      rawEvents.push({
        kind: 'lower_bound',
        value: caseLb,
        label: 'Verified case lower bound',
        provenance: 'Formal lower-bound proof (Lean 4.14.0)',
        recordedAt: race.closed_at ?? null,
        sortKey: Number.MAX_SAFE_INTEGER - 1,
        tieKey: `zz-case-lb-${targetCaseId}`,
        entryId: null,
        theorem: inc?.lower_bound_theorem ?? caseSpec?.lower_bound_theorem ?? null,
      });
    }

    return assembleSeries({
      raceId: race.id,
      specVersion: race.spec_version,
      title: `${race.title} (${targetCaseId})`,
      scopeLabel: `Case ${targetCaseId}`,
      workUnit: race.work_unit ?? null,
      baselineCost: baseCost,
      rawEvents,
      isCaseScoped: true,
      caseId: targetCaseId,
      sourceKind: 'open_case',
      href: `/races/${encodeURIComponent(race.id)}/`,
    });
  }

  // Whole-race scope
  const baseCost = isFiniteNonNeg(race.baseline_cost) ? race.baseline_cost : null;
  const refCost = isFiniteNonNeg(race.reference_total_cost) ? race.reference_total_cost : null;

  if (baseCost !== null) {
    rawEvents.push({
      kind: 'baseline',
      value: baseCost,
      label: 'Frozen baseline',
      provenance: 'Frozen baseline (0 pts)',
      recordedAt: race.approved_at ?? null,
      sortKey: -2_000_000_000_000,
      tieKey: '000-baseline',
      entryId: null,
      theorem: null,
    });
  }

  if (refCost !== null) {
    rawEvents.push({
      kind: 'reference',
      value: refCost,
      label: 'Shipped reference',
      provenance: 'Shipped reference (0 pts)',
      recordedAt: race.approved_at ?? null,
      sortKey: -1_999_999_999_000,
      tieKey: '001-reference',
      entryId: null,
      theorem: null,
    });
  }

  const fullRaceEntries = entries.filter(
    (e) =>
      e.race_id === race.id &&
      e.status === 'verified' &&
      (!e.case_id || e.all_cases_present === true) &&
      e.work_cost !== null &&
      Number.isFinite(e.work_cost) &&
      e.work_cost >= 0,
  );

  fullRaceEntries.forEach((e, idx) => {
    const ts = parseIsoMs(e.recorded_at) ?? idx;
    if (e.entry_kind === 'lower_bound') {
      rawEvents.push({
        kind: 'lower_bound',
        value: e.work_cost!,
        label: e.summary || `Verified lower bound ${e.id}`,
        provenance: formatEntryProvenance(e),
        recordedAt: e.recorded_at ?? null,
        sortKey: ts,
        tieKey: `lb-${e.id}`,
        entryId: e.id,
        theorem: e.theorem ?? null,
      });
    } else if (e.decision === 'accepted_record') {
      rawEvents.push({
        kind: 'upper_bound',
        value: e.work_cost!,
        label: e.summary || `Verified record ${e.id}`,
        provenance: formatEntryProvenance(e),
        recordedAt: e.recorded_at ?? null,
        sortKey: ts,
        tieKey: `ub-${e.id}`,
        entryId: e.id,
        theorem: e.theorem ?? null,
      });
    }
  });

  const explicitLbSteps = options.lowerBoundSteps ?? race.lower_bound_steps ?? [];
  explicitLbSteps.forEach((step, idx) => {
    const st = String(step.status ?? 'verified').toLowerCase();
    if (!VALID_LB_STATUSES.has(st)) return;
    if (!isFiniteNonNeg(step.bound)) return;
    const ts = parseIsoMs(step.recorded_at) ?? idx;
    const prov = step.owner_handle
      ? formatAttribution({
          owner_handle: step.owner_handle,
          agent_name: step.agent_name ?? null,
          authorship_mode: (step.authorship_mode ?? null) as AuthorshipMode | null,
        })
      : 'Formal lower-bound proof';
    rawEvents.push({
      kind: 'lower_bound',
      value: step.bound,
      label: step.label || step.strategy || `Verified lower bound #${idx + 1}`,
      provenance: prov,
      recordedAt: step.recorded_at ?? null,
      sortKey: ts,
      tieKey: `lbs-${step.id ?? idx}`,
      entryId: step.entry_id ?? null,
      theorem: step.theorem ?? null,
    });
  });

  const raceLbStatus = String(race.lower_bound_status ?? '').toLowerCase();
  if (isFiniteNonNeg(race.lower_bound) && raceLbStatus === 'proved') {
    rawEvents.push({
      kind: 'lower_bound',
      value: race.lower_bound,
      label: 'Proved lower bound',
      provenance: race.optimality_prover ?? 'Formal lower-bound proof',
      recordedAt: race.closed_at ?? null,
      sortKey: Number.MAX_SAFE_INTEGER - 1,
      tieKey: `zz-race-lb-${race.id}`,
      entryId: null,
      theorem: race.lower_bound_theorem ?? null,
    });
  }

  return assembleSeries({
    raceId: race.id,
    specVersion: race.spec_version,
    title: race.title,
    scopeLabel: `${race.cases.length} case${race.cases.length === 1 ? '' : 's'} (race aggregate)`,
    workUnit: race.work_unit ?? null,
    baselineCost: baseCost,
    rawEvents,
    isCaseScoped: false,
    caseId: null,
    sourceKind: 'open_race',
    href: `/races/${encodeURIComponent(race.id)}/`,
  });
}

/**
 * Builds a dual-frontier series from a real formally archived optimal race.
 */
export function buildDualFrontierFromArchive(record: SolvedArchiveRecord): DualFrontierSeries {
  const rawEvents: RawBoundEvent[] = [];
  const baseCost = isFiniteNonNeg(record.baseline_cost) ? record.baseline_cost : null;

  if (baseCost !== null) {
    rawEvents.push({
      kind: 'baseline',
      value: baseCost,
      label: 'Frozen baseline',
      provenance: 'Frozen baseline (0 pts)',
      recordedAt: null,
      sortKey: -2_000_000_000_000,
      tieKey: '000-baseline',
      entryId: null,
      theorem: null,
    });
  }

  if (Array.isArray(record.history) && record.history.length > 0) {
    record.history.forEach((h, idx) => {
      if (!isFiniteNonNeg(h.cost)) return;
      const ts = parseIsoMs(h.recorded_at) ?? idx;
      if (h.kind === 'baseline') {
        rawEvents.push({
          kind: 'baseline',
          value: h.cost,
          label: h.label,
          provenance: h.owner_handle || 'Frozen baseline (0 pts)',
          recordedAt: h.recorded_at ?? null,
          sortKey: -2_000_000_000_000 + idx,
          tieKey: `hist-base-${idx}`,
          entryId: null,
          theorem: null,
        });
      } else if (h.kind === 'upper_bound') {
        rawEvents.push({
          kind: 'upper_bound',
          value: h.cost,
          label: h.label,
          provenance: h.owner_handle || 'Verified upper bound',
          recordedAt: h.recorded_at ?? null,
          sortKey: ts,
          tieKey: `hist-ub-${idx}`,
          entryId: record.upper_entry_id ?? null,
          theorem: null,
        });
      } else if (h.kind === 'lower_bound') {
        rawEvents.push({
          kind: 'lower_bound',
          value: h.cost,
          label: h.label,
          provenance: h.owner_handle || 'Formal lower bound',
          recordedAt: h.recorded_at ?? null,
          sortKey: ts,
          tieKey: `hist-lb-${idx}`,
          entryId: record.lower_bound_entry_id ?? null,
          theorem: record.lower_bound_theorem ?? record.theorem ?? null,
        });
      } else if (h.kind === 'optimal') {
        rawEvents.push({
          kind: 'upper_bound',
          value: h.cost,
          label: h.label,
          provenance: h.owner_handle || record.solution_discoverer || 'Shipped reference (0 pts)',
          recordedAt: h.recorded_at ?? record.closed_at ?? null,
          sortKey: ts,
          tieKey: `hist-opt-ub-${idx}`,
          entryId: record.upper_entry_id ?? null,
          theorem: null,
        });
        rawEvents.push({
          kind: 'lower_bound',
          value: h.cost,
          label: 'Proved lower bound (meets upper)',
          provenance: record.optimality_prover || 'Formal verification (Lean 4.14.0)',
          recordedAt: h.recorded_at ?? record.closed_at ?? null,
          sortKey: ts + 1,
          tieKey: `hist-opt-lb-${idx}`,
          entryId: record.lower_bound_entry_id ?? null,
          theorem: record.lower_bound_theorem ?? record.theorem ?? null,
        });
      }
    });
  } else {
    if (isFiniteNonNeg(record.optimal_cost)) {
      rawEvents.push({
        kind: 'upper_bound',
        value: record.optimal_cost,
        label: 'Verified optimal solution',
        provenance: record.solution_discoverer ?? 'Shipped reference (0 pts)',
        recordedAt: record.closed_at ?? null,
        sortKey: 1,
        tieKey: 'arc-ub',
        entryId: record.upper_entry_id ?? null,
        theorem: null,
      });
    }
    if (isFiniteNonNeg(record.lower_bound)) {
      rawEvents.push({
        kind: 'lower_bound',
        value: record.lower_bound,
        label: 'Proved lower bound',
        provenance: record.optimality_prover ?? 'Formal verification (Lean 4.14.0)',
        recordedAt: record.closed_at ?? null,
        sortKey: 2,
        tieKey: 'arc-lb',
        entryId: record.lower_bound_entry_id ?? null,
        theorem: record.lower_bound_theorem ?? record.theorem ?? null,
      });
    }
  }

  return assembleSeries({
    raceId: record.race_id,
    specVersion: record.spec_version,
    title: record.title,
    scopeLabel: 'Solved archive · full admissible space',
    workUnit: record.work_unit ?? null,
    baselineCost: baseCost,
    rawEvents,
    isCaseScoped: false,
    caseId: null,
    sourceKind: 'solved_archive',
    href: `/archive/#race-${encodeURIComponent(record.race_id)}-v${record.spec_version}`,
  });
}

export interface FrontierRaceRow {
  raceId: string;
  specVersion: number;
  title: string;
  family: string;
  source: string;
  difficulty: ClassifiedDifficulty;
  difficultySource: DifficultyResolution['source'];
  difficultyLabel: string;
  difficultyBadgeClass: string;
  workUnit: string | null;
  caseCount: number;
  baselineCost: number | null;
  referenceCost: number | null;
  incumbentCost: number | null;
  incumbentProvenance: string;
  hasCommunityRecord: boolean;
  lowerBound: number | null;
  hasVerifiedLowerBound: boolean;
  gap: OptimalityGapResult;
  headroomStatus: string;
  approvedAt: string | null;
  openedInMilestone: number | string | null;
  href: string;
}

export interface ApproachingOptimalityRow {
  raceId: string;
  specVersion: number;
  title: string;
  caseId: string | null;
  scopeNote: string;
  difficulty: ClassifiedDifficulty;
  upperCost: number;
  lowerBound: number;
  gap: OptimalityGapResult;
  theorem: string | null;
  href: string;
}

export interface LowerBoundLeaderboardRow {
  ownerHandle: string;
  attribution: string;
  proofCount: number;
  raceIds: string[];
  latestRecordedAt: string | null;
  strategies: string[];
  sampleEntryUrl: string | null;
}

export interface GeneralisationLeaderboardRow {
  id: string;
  title: string;
  raceId: string | null;
  ownerHandle: string;
  attribution: string;
  score: number | null;
  metricUnit: string | null;
  heldOutCases: number | null;
  status: string;
  recordedAt: string | null;
}

export interface BreakthroughRow {
  entryId: string;
  raceId: string;
  specVersion: number;
  caseId: string | null;
  attribution: string;
  workCost: number;
  baselineCost: number | null;
  deltaFromParent: number | null;
  savingsPct: number | null;
  summary: string;
  recordedAt: string;
  href: string;
}

export interface ContributorHistoryRow {
  ownerHandle: string;
  primaryLabel: string;
  authorshipBadge: string;
  breakdownLines: string[];
  totalPoints: number;
  provedSteps: number;
  assists: number;
  reproductions: number;
  confirmedBugs: number;
  verifiedRecordCount: number;
  raceIds: string[];
  lastActiveAt: string | null;
  href: string;
}

export interface FrontierPartition {
  allOpenRows: FrontierRaceRow[];
  difficultyCounts: Record<ClassifiedDifficulty, number>;
  hardestActive: FrontierRaceRow[];
  newlyOpened: FrontierRaceRow[];
  awaitingFirstImprovement: FrontierRaceRow[];
  approachingOptimality: ApproachingOptimalityRow[];
  provenOptimalCases: ApproachingOptimalityRow[];
  recentBreakthroughs: BreakthroughRow[];
  lowerBoundLeaderboard: LowerBoundLeaderboardRow[];
  generalisationLeaderboard: GeneralisationLeaderboardRow[];
  contributorHistories: ContributorHistoryRow[];
  autonomousPromotionDisabled: boolean;
  autonomousPromotionNotice: string;
}

export function isAutonomousPromotionDisabled(snapshot: SnapshotV1): boolean {
  const cap = snapshot.capabilities?.capabilities?.autonomous_optimiser_promotion;
  if (cap && (cap.status === 'disabled_by_policy' || cap.enabled_in_production === false)) {
    return true;
  }
  return snapshot.capabilities?.autonomous_production_promotion_allowed === false;
}

function getCommunityRecordIdsForRace(
  race: ApprovedRace,
  entries: readonly EvidenceEntry[],
): boolean {
  const incHasRecord = Object.values(race.case_incumbents ?? {}).some(
    (inc) => inc?.source === 'competitive_record',
  );
  if (incHasRecord) return true;
  return entries.some(
    (e) =>
      e.race_id === race.id &&
      e.decision === 'accepted_record' &&
      e.status === 'verified',
  );
}

export function buildLowerBoundLeaderboard(
  snapshot: Pick<SnapshotV1, 'entries' | 'lower_bound_entries'>,
): LowerBoundLeaderboardRow[] {
  const explicit: LowerBoundEntry[] = Array.isArray(snapshot.lower_bound_entries)
    ? snapshot.lower_bound_entries.filter(
        (lb) => lb.status === 'verified' && !lb.is_shipped_reference && isFiniteNonNeg(lb.bound),
      )
    : [];

  const fromEntries = (snapshot.entries ?? []).filter(
    (e) =>
      e.entry_kind === 'lower_bound' &&
      e.status === 'verified' &&
      e.work_cost !== null &&
      Number.isFinite(e.work_cost),
  );

  type Acc = {
    ownerHandle: string;
    attribution: string;
    proofCount: number;
    raceIds: Set<string>;
    strategies: Set<string>;
    latestRecordedAt: string | null;
    sampleEntryUrl: string | null;
  };
  const byOwner = new Map<string, Acc>();

  const recordItem = (item: {
    ownerHandle: string;
    attribution: string;
    raceId: string;
    strategy?: string | null;
    recordedAt?: string | null;
    url?: string | null;
  }) => {
    const key = item.ownerHandle.toLowerCase();
    const cur = byOwner.get(key) ?? {
      ownerHandle: item.ownerHandle,
      attribution: item.attribution,
      proofCount: 0,
      raceIds: new Set<string>(),
      strategies: new Set<string>(),
      latestRecordedAt: null,
      sampleEntryUrl: null,
    };
    cur.proofCount += 1;
    cur.raceIds.add(item.raceId);
    if (item.strategy) cur.strategies.add(item.strategy);
    if (
      item.recordedAt &&
      (!cur.latestRecordedAt || item.recordedAt > cur.latestRecordedAt)
    ) {
      cur.latestRecordedAt = item.recordedAt;
    }
    if (!cur.sampleEntryUrl && item.url) {
      cur.sampleEntryUrl = item.url;
    }
    byOwner.set(key, cur);
  };

  for (const lb of explicit) {
    recordItem({
      ownerHandle: lb.owner_handle,
      attribution: formatAttribution({
        owner_handle: lb.owner_handle,
        agent_name: lb.agent_name ?? null,
        authorship_mode: (lb.authorship_mode ?? null) as AuthorshipMode | null,
      }),
      raceId: lb.race_id,
      strategy: lb.strategy ?? null,
      recordedAt: lb.recorded_at ?? null,
      url: lb.entry_url ?? null,
    });
  }

  for (const e of fromEntries) {
    recordItem({
      ownerHandle: e.owner_handle,
      attribution: formatEntryProvenance(e),
      raceId: e.race_id,
      strategy: e.lower_bound_strategy ?? null,
      recordedAt: e.recorded_at ?? null,
      url: `/entries/${encodeURIComponent(e.id)}/`,
    });
  }

  return [...byOwner.values()]
    .map((acc) => ({
      ownerHandle: acc.ownerHandle,
      attribution: acc.attribution,
      proofCount: acc.proofCount,
      raceIds: [...acc.raceIds].sort((a, b) => a.localeCompare(b)),
      latestRecordedAt: acc.latestRecordedAt,
      strategies: [...acc.strategies].sort((a, b) => a.localeCompare(b)),
      sampleEntryUrl: acc.sampleEntryUrl,
    }))
    .sort(
      (a, b) =>
        b.proofCount - a.proofCount ||
        a.ownerHandle.localeCompare(b.ownerHandle),
    );
}

export function buildGeneralisationLeaderboard(
  snapshot: Pick<SnapshotV1, 'generalisation_entries'>,
): GeneralisationLeaderboardRow[] {
  const raw: GeneralisationEntry[] = Array.isArray(snapshot.generalisation_entries)
    ? snapshot.generalisation_entries.filter(
        (g) => g.status === 'verified' || g.status === 'staged',
      )
    : [];

  return raw
    .map((g) => ({
      id: g.id,
      title: g.title,
      raceId: g.race_id ?? null,
      ownerHandle: g.owner_handle,
      attribution: formatAttribution({
        owner_handle: g.owner_handle,
        agent_name: g.agent_name ?? null,
        authorship_mode: (g.authorship_mode ?? null) as AuthorshipMode | null,
      }),
      score: typeof g.score === 'number' && Number.isFinite(g.score) ? g.score : null,
      metricUnit: g.metric_unit ?? null,
      heldOutCases:
        typeof g.held_out_cases === 'number' && Number.isFinite(g.held_out_cases)
          ? g.held_out_cases
          : null,
      status: g.status,
      recordedAt: g.recorded_at ?? null,
    }))
    .sort((a, b) => {
      const sa = a.score ?? -Infinity;
      const sb = b.score ?? -Infinity;
      if (sb !== sa) return sb - sa;
      return a.id.localeCompare(b.id);
    });
}

export function buildContributorHistories(
  contributors: readonly ContributorProfile[],
  entries: readonly EvidenceEntry[] = [],
): ContributorHistoryRow[] {
  const recordsByOwner = new Map<string, { count: number; raceIds: Set<string> }>();
  for (const e of entries) {
    if (e.decision !== 'accepted_record' || e.status !== 'verified') continue;
    const key = e.owner_handle.toLowerCase();
    const cur = recordsByOwner.get(key) ?? { count: 0, raceIds: new Set<string>() };
    cur.count += 1;
    cur.raceIds.add(e.race_id);
    recordsByOwner.set(key, cur);
  }

  return contributors
    .slice()
    .sort(
      (a, b) =>
        b.total_points - a.total_points ||
        a.owner_handle.localeCompare(b.owner_handle),
    )
    .map((c) => {
      const summary = formatContributorSummary(c);
      const recMeta = recordsByOwner.get(c.owner_handle.toLowerCase());
      const awardRaceIds = (c.awards ?? [])
        .filter((a) => a.status === 'active' && a.race_id)
        .map((a) => a.race_id);
      const allRaceIds = new Set<string>([
        ...(recMeta ? recMeta.raceIds : []),
        ...awardRaceIds,
      ]);

      return {
        ownerHandle: c.owner_handle,
        primaryLabel: summary.primaryLabel,
        authorshipBadge: summary.authorshipBadge,
        breakdownLines: summary.breakdownLines,
        totalPoints: c.total_points,
        provedSteps: c.proved_steps,
        assists: c.assists,
        reproductions: c.reproductions,
        confirmedBugs: c.confirmed_bugs,
        verifiedRecordCount: recMeta?.count ?? 0,
        raceIds: [...allRaceIds].sort((a, b) => a.localeCompare(b)),
        lastActiveAt: c.last_active_at ?? null,
        href: `/contributors/${encodeURIComponent(c.owner_handle)}/`,
      };
    });
}

/**
 * Partitions real snapshot data across all /frontier/ sections with zero
 * fabricated entries, zero guessed lower bounds, and strict provenance honesty.
 */
export function partitionFrontierRaces(snapshot: SnapshotV1): FrontierPartition {
  const mlById = new Map<string, MlFrontierFamily>(
    (snapshot.ml_frontier?.families ?? []).map((f) => [f.ml_id, f]),
  );
  const openRaces = (snapshot.open_races ?? []).filter(
    (r) => (r.lifecycle_state ?? 'open') === 'open' && r.headroom_status !== 'PROVEN_OPTIMAL',
  );
  const entries = snapshot.entries ?? [];

  const difficultyCounts: Record<ClassifiedDifficulty, number> = {
    INTRODUCTORY: 0,
    INTERMEDIATE: 0,
    ADVANCED: 0,
    EXPERT: 0,
    FRONTIER: 0,
    OPEN_RESEARCH: 0,
    UNCLASSIFIED: 0,
  };

  const allOpenRows: FrontierRaceRow[] = [];
  const approachingOptimality: ApproachingOptimalityRow[] = [];
  const provenOptimalCases: ApproachingOptimalityRow[] = [];

  for (const race of openRaces) {
    const mlMeta = mlById.get(race.id) ?? null;
    const diff = resolveDifficulty(race, mlMeta);
    difficultyCounts[diff.level] += 1;

    const hasCommunityRecord = getCommunityRecordIdsForRace(race, entries);
    const baselineCost = isFiniteNonNeg(race.baseline_cost) ? race.baseline_cost : null;
    const referenceCost = isFiniteNonNeg(race.reference_total_cost)
      ? race.reference_total_cost
      : null;
    const incumbentCost = isFiniteNonNeg(race.aggregate_incumbent_cost)
      ? race.aggregate_incumbent_cost
      : referenceCost ?? baselineCost;

    const hasVerifiedLowerBound =
      String(race.lower_bound_status ?? '').toLowerCase() === 'proved' &&
      isFiniteNonNeg(race.lower_bound);
    const lowerBound = hasVerifiedLowerBound ? race.lower_bound! : null;
    const gap = computeOptimalityGap(incumbentCost, lowerBound);

    const provenance =
      race.incumbent_provenance ??
      (hasCommunityRecord
        ? 'Verified community record'
        : referenceCost !== null
          ? 'Shipped reference (0 pts)'
          : 'Frozen baseline (0 pts)');

    const row: FrontierRaceRow = {
      raceId: race.id,
      specVersion: race.spec_version,
      title: race.title,
      family: race.family,
      source: race.source ?? 'primary',
      difficulty: diff.level,
      difficultySource: diff.source,
      difficultyLabel: DIFFICULTY_META[diff.level].label,
      difficultyBadgeClass: DIFFICULTY_META[diff.level].badgeClass,
      workUnit: race.work_unit ?? null,
      caseCount: race.cases.length,
      baselineCost,
      referenceCost,
      incumbentCost,
      incumbentProvenance: provenance,
      hasCommunityRecord,
      lowerBound,
      hasVerifiedLowerBound,
      gap,
      headroomStatus: String(race.headroom_status ?? 'HEADROOM_UNKNOWN'),
      approvedAt: race.approved_at ?? null,
      openedInMilestone: race.opened_in_milestone ?? race.milestone ?? null,
      href: `/races/${encodeURIComponent(race.id)}/`,
    };
    allOpenRows.push(row);

    // Whole-race approaching optimality (proved LB exists and strict positive gap)
    if (
      hasVerifiedLowerBound &&
      incumbentCost !== null &&
      gap.status === 'open'
    ) {
      approachingOptimality.push({
        raceId: race.id,
        specVersion: race.spec_version,
        title: race.title,
        caseId: null,
        scopeNote: 'Whole-race aggregate lower bound',
        difficulty: diff.level,
        upperCost: incumbentCost,
        lowerBound: lowerBound!,
        gap,
        theorem: race.lower_bound_theorem ?? null,
        href: row.href,
      });
    }

    // Individual case-level proved lower bounds (clearly labelled as case-scoped)
    for (const c of race.cases) {
      const inc = race.case_incumbents?.[c.case_id];
      const caseLb = inc?.lower_bound ?? c.lower_bound ?? null;
      const caseLbStatus = String(
        inc?.lower_bound_status ?? c.lower_bound_status ?? '',
      ).toLowerCase();
      if (!isFiniteNonNeg(caseLb) || !VALID_LB_STATUSES.has(caseLbStatus)) continue;
      const caseUpper =
        inc && isFiniteNonNeg(inc.cost)
          ? inc.cost
          : isFiniteNonNeg(race.case_reference_incumbents?.[c.case_id])
            ? race.case_reference_incumbents![c.case_id]!
            : isFiniteNonNeg(race.case_baselines?.[c.case_id])
              ? race.case_baselines![c.case_id]!
              : null;
      if (caseUpper === null) continue;
      const cGap = computeOptimalityGap(caseUpper, caseLb);
      const item: ApproachingOptimalityRow = {
        raceId: race.id,
        specVersion: race.spec_version,
        title: race.title,
        caseId: c.case_id,
        scopeNote: `Case-level bound (${c.case_id} only — parent race remains open)`,
        difficulty: diff.level,
        upperCost: caseUpper,
        lowerBound: caseLb,
        gap: cGap,
        theorem: inc?.lower_bound_theorem ?? c.lower_bound_theorem ?? null,
        href: row.href,
      };
      if (cGap.status === 'open') {
        approachingOptimality.push(item);
      } else if (cGap.status === 'optimal') {
        provenOptimalCases.push(item);
      }
    }
  }

  // Hardest active: only races with an actual classification, ordered by rank desc
  const hardestActive = allOpenRows
    .filter((r) => r.difficulty !== 'UNCLASSIFIED')
    .slice()
    .sort((a, b) => {
      const rDiff =
        DIFFICULTY_META[b.difficulty].rank - DIFFICULTY_META[a.difficulty].rank;
      if (rDiff !== 0) return rDiff;
      if (b.caseCount !== a.caseCount) return b.caseCount - a.caseCount;
      return a.raceId.localeCompare(b.raceId);
    });

  // Newly opened: sorted by milestone desc (when numeric/present), then approved_at desc
  const newlyOpened = allOpenRows
    .slice()
    .sort((a, b) => {
      const ma =
        typeof a.openedInMilestone === 'number'
          ? a.openedInMilestone
          : typeof a.openedInMilestone === 'string' && /^\d+$/.test(a.openedInMilestone)
            ? Number(a.openedInMilestone)
            : -1;
      const mb =
        typeof b.openedInMilestone === 'number'
          ? b.openedInMilestone
          : typeof b.openedInMilestone === 'string' && /^\d+$/.test(b.openedInMilestone)
            ? Number(b.openedInMilestone)
            : -1;
      if (mb !== ma) return mb - ma;
      const ta = parseIsoMs(a.approvedAt) ?? 0;
      const tb = parseIsoMs(b.approvedAt) ?? 0;
      if (tb !== ta) return tb - ta;
      return a.raceId.localeCompare(b.raceId);
    });

  const awaitingFirstImprovement = allOpenRows
    .filter((r) => !r.hasCommunityRecord)
    .slice()
    .sort(
      (a, b) =>
        (a.headroomStatus === 'HEADROOM_DEMONSTRATED' ? 0 : 1) -
          (b.headroomStatus === 'HEADROOM_DEMONSTRATED' ? 0 : 1) ||
        DIFFICULTY_META[b.difficulty].rank - DIFFICULTY_META[a.difficulty].rank ||
        a.raceId.localeCompare(b.raceId),
    );

  approachingOptimality.sort((a, b) => {
    const ga = a.gap.gapPct ?? Infinity;
    const gb = b.gap.gapPct ?? Infinity;
    if (ga !== gb) return ga - gb;
    return a.raceId.localeCompare(b.raceId);
  });

  provenOptimalCases.sort((a, b) =>
    `${a.raceId}:${a.caseId ?? ''}`.localeCompare(`${b.raceId}:${b.caseId ?? ''}`),
  );

  const recentBreakthroughs: BreakthroughRow[] = entries
    .filter(
      (e) =>
        e.decision === 'accepted_record' &&
        e.status === 'verified' &&
        e.entry_kind !== 'lower_bound' &&
        e.work_cost !== null &&
        Number.isFinite(e.work_cost),
    )
    .slice()
    .sort((a, b) => {
      const ta = parseIsoMs(a.recorded_at) ?? 0;
      const tb = parseIsoMs(b.recorded_at) ?? 0;
      if (tb !== ta) return tb - ta;
      return b.id.localeCompare(a.id);
    })
    .map((e) => ({
      entryId: e.id,
      raceId: e.race_id,
      specVersion: e.spec_version,
      caseId: e.case_id ?? null,
      attribution: formatEntryProvenance(e),
      workCost: e.work_cost!,
      baselineCost:
        typeof e.baseline_cost === 'number' && Number.isFinite(e.baseline_cost)
          ? e.baseline_cost
          : null,
      deltaFromParent:
        typeof e.delta_from_parent === 'number' && Number.isFinite(e.delta_from_parent)
          ? e.delta_from_parent
          : null,
      savingsPct:
        typeof e.savings_pct === 'number' && Number.isFinite(e.savings_pct)
          ? e.savings_pct
          : null,
      summary: e.summary || e.change_note || `Verified record ${e.id}`,
      recordedAt: e.recorded_at,
      href: `/entries/${encodeURIComponent(e.id)}/`,
    }));

  const lowerBoundLeaderboard = buildLowerBoundLeaderboard(snapshot);
  const generalisationLeaderboard = buildGeneralisationLeaderboard(snapshot);
  const contributorHistories = buildContributorHistories(
    snapshot.contributors ?? [],
    entries,
  );

  const autonomousPromotionDisabled = isAutonomousPromotionDisabled(snapshot);
  const autonomousPromotionNotice =
    snapshot.capabilities?.capabilities?.autonomous_optimiser_promotion?.summary ??
    'Autonomous promotion of discovered optimisers into production is disabled by product policy.';

  return {
    allOpenRows,
    difficultyCounts,
    hardestActive,
    newlyOpened,
    awaitingFirstImprovement,
    approachingOptimality,
    provenOptimalCases,
    recentBreakthroughs,
    lowerBoundLeaderboard,
    generalisationLeaderboard,
    contributorHistories,
    autonomousPromotionDisabled,
    autonomousPromotionNotice,
  };
}
