// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import type { ContractClassification, HeadroomStatus, SearchSpaceStatus } from '../types/snapshot';

export const CANONICAL_HEADROOM_STATUSES = [
  'PROVEN_OPTIMAL',
  'VERIFIER_LIMITED',
  'POTENTIALLY_VERIFIER_LIMITED',
  'HEADROOM_DEMONSTRATED',
  'HEADROOM_UNKNOWN',
] as const;

export const CONTRACT_CLASSIFICATIONS = [
  'complete_problem',
  'mathematical_subproblem',
  'scheduling_abstraction',
  'microbenchmark',
  'tutorial',
] as const;

export function normalizeHeadroomStatus(raw: string | null | undefined): HeadroomStatus | null {
  if (!raw || typeof raw !== 'string') return null;
  const up = raw.trim().toUpperCase();
  if (up === 'PROVEN_OPTIMAL') return 'PROVEN_OPTIMAL';
  if (up === 'VERIFIER_LIMITED') return 'VERIFIER_LIMITED';
  if (up === 'POTENTIALLY_VERIFIER_LIMITED') return 'POTENTIALLY_VERIFIER_LIMITED';
  if (up === 'HEADROOM_DEMONSTRATED') return 'HEADROOM_DEMONSTRATED';
  if (up === 'HEADROOM_UNKNOWN') return 'HEADROOM_UNKNOWN';
  return null;
}

export function formatHeadroomLabel(raw: string | null | undefined): string {
  switch (normalizeHeadroomStatus(raw)) {
    case 'PROVEN_OPTIMAL':
      return 'Proven optimal';
    case 'VERIFIER_LIMITED':
      return 'Verifier-limited';
    case 'POTENTIALLY_VERIFIER_LIMITED':
      return 'Potentially verifier-limited';
    case 'HEADROOM_DEMONSTRATED':
      return 'Headroom demonstrated';
    case 'HEADROOM_UNKNOWN':
      return 'Headroom unknown';
    default:
      return 'Headroom unknown';
  }
}

export function headroomBadgeClass(raw: string | null | undefined): string {
  switch (normalizeHeadroomStatus(raw)) {
    case 'PROVEN_OPTIMAL':
      return 'badge badge-open';
    case 'HEADROOM_DEMONSTRATED':
      return 'badge badge-open';
    case 'VERIFIER_LIMITED':
      return 'badge badge-timing';
    case 'POTENTIALLY_VERIFIER_LIMITED':
      return 'badge badge-review';
    default:
      return 'badge badge-draft';
  }
}

export function formatContractClassificationLabel(
  raw: ContractClassification | string | null | undefined,
): string | null {
  if (!raw || typeof raw !== 'string') return null;
  switch (raw.trim().toLowerCase()) {
    case 'complete_problem':
      return 'Complete problem';
    case 'mathematical_subproblem':
      return 'Mathematical subproblem';
    case 'scheduling_abstraction':
      return 'Scheduling abstraction';
    case 'microbenchmark':
      return 'Microbenchmark';
    case 'tutorial':
      return 'Tutorial';
    default:
      return raw.replaceAll('_', ' ');
  }
}

export const CANONICAL_SEARCH_SPACE_STATUSES = [
  'open',
  'partially_verifier_limited',
  'potentially_verifier_limited',
  'verifier_limited',
  'formally_optimal',
  'closed',
] as const;

function normalizeStatus(raw: string | null | undefined): SearchSpaceStatus {
  const s = (raw ?? 'open').trim().toLowerCase();
  if (s === 'globally_optimal' || s === 'formally_optimal') return 'formally_optimal';
  if (s === 'closed') return 'closed';
  if (s === 'verifier_limited') return 'verifier_limited';
  if (s === 'partially_verifier_limited') return 'partially_verifier_limited';
  if (s === 'potentially_verifier_limited') return 'potentially_verifier_limited';
  return 'open';
}

/**
 * Aggregates per-case search-space statuses into one honest family-level status.
 * Mirrors race-to-zero-engine/tools/search_space.py::aggregate_search_space_status.
 *
 * Example: O02 ([open, verifier_limited, potentially_verifier_limited])
 * -> "partially_verifier_limited" (never blanket "verifier_limited" while O02-1 is open).
 */
export function aggregateSearchSpaceStatus(
  caseStatuses: ReadonlyArray<string | null | undefined>,
): SearchSpaceStatus {
  const norm = caseStatuses
    .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    .map(normalizeStatus);
  if (norm.length === 0) return 'open';

  if (norm.every((s) => s === 'closed')) return 'closed';
  if (norm.every((s) => s === 'formally_optimal')) return 'formally_optimal';
  if (norm.every((s) => s === 'verifier_limited')) return 'verifier_limited';

  const hasOpen = norm.includes('open');
  const hasLimited = norm.includes('verifier_limited') || norm.includes('partially_verifier_limited');
  const hasPotential = norm.includes('potentially_verifier_limited');

  if (hasOpen && (hasLimited || hasPotential)) {
    return 'partially_verifier_limited';
  }
  if (norm.includes('partially_verifier_limited')) {
    return 'partially_verifier_limited';
  }
  if (hasPotential && !hasLimited) {
    return 'potentially_verifier_limited';
  }
  if (hasLimited && hasPotential) {
    return 'potentially_verifier_limited';
  }
  if (hasLimited) {
    return 'verifier_limited';
  }
  if (norm.includes('formally_optimal') || norm.includes('closed')) {
    return hasOpen ? 'open' : 'closed';
  }
  return 'open';
}

export function formatSearchSpaceLabel(status: string | null | undefined): string {
  switch (normalizeStatus(status)) {
    case 'partially_verifier_limited':
      return 'Partially verifier-limited';
    case 'potentially_verifier_limited':
      return 'Potentially verifier-limited';
    case 'verifier_limited':
      return 'Verifier-limited';
    case 'formally_optimal':
      return 'Formally optimal';
    case 'closed':
      return 'Closed';
    default:
      return 'Open';
  }
}

export function searchSpaceBadgeClass(status: string | null | undefined): string {
  switch (normalizeStatus(status)) {
    case 'partially_verifier_limited':
    case 'potentially_verifier_limited':
      return 'badge badge-review';
    case 'verifier_limited':
      return 'badge badge-timing';
    case 'formally_optimal':
      return 'badge badge-open';
    case 'closed':
      return 'badge badge-retired';
    default:
      return 'badge badge-open';
  }
}

export interface SearchSpaceSummary {
  status: SearchSpaceStatus;
  label: string;
  openCases: string[];
  limitedCases: string[];
  potentialCases: string[];
  detail: string;
}

export function buildSearchSpaceSummary(
  cases: ReadonlyArray<{ caseId: string; status?: string | null }>,
): SearchSpaceSummary {
  const status = aggregateSearchSpaceStatus(cases.map((c) => c.status));
  const label = formatSearchSpaceLabel(status);
  const openCases = cases
    .filter((c) => normalizeStatus(c.status) === 'open')
    .map((c) => c.caseId);
  const limitedCases = cases
    .filter((c) => normalizeStatus(c.status) === 'verifier_limited')
    .map((c) => c.caseId);
  const potentialCases = cases
    .filter((c) => normalizeStatus(c.status) === 'potentially_verifier_limited')
    .map((c) => c.caseId);

  let detail = label;
  if (status === 'partially_verifier_limited' && openCases.length > 0) {
    const noun = openCases.length === 1 ? 'case' : 'cases';
    detail = `Partially verifier-limited — ${openCases.length} ${noun} open for improvement (${openCases.join(', ')})`;
  } else if (status === 'verifier_limited') {
    detail =
      limitedCases.length > 0
        ? `Verifier-limited (${limitedCases.join(', ')})`
        : 'Verifier-limited';
  } else if (status === 'potentially_verifier_limited') {
    detail =
      potentialCases.length > 0
        ? `Potentially verifier-limited (${potentialCases.join(', ')})`
        : 'Potentially verifier-limited';
  }

  return { status, label, openCases, limitedCases, potentialCases, detail };
}

const NON_SEARCHABLE_STATUSES = new Set([
  'verifier_limited',
  'formally_optimal',
  'globally_optimal',
  'proven_optimal',
  'closed',
]);

/**
 * Rule B: Returns true only when a case is open and genuinely eligible for
 * algorithm search compute (never proven optimal, verifier-limited, or closed).
 */
export function isCaseBotEligible(
  status?: string | null,
  explicitFlag?: boolean,
  lifecycleState?: string | null,
  headroomStatus?: string | null,
): boolean {
  if (typeof explicitFlag === 'boolean') return explicitFlag;
  const lc = (lifecycleState ?? 'open').trim().toLowerCase();
  if (lc !== 'open') return false;
  const hr = normalizeHeadroomStatus(headroomStatus);
  if (hr === 'PROVEN_OPTIMAL' || hr === 'VERIFIER_LIMITED') return false;
  const norm = normalizeStatus(status);
  return !NON_SEARCHABLE_STATUSES.has(norm);
}

export interface RaceEligibilityInput {
  lifecycle_state?: string | null;
  search_space_status?: string | null;
  assignable_case_ids?: ReadonlyArray<string>;
  cases: ReadonlyArray<{
    case_id: string;
    bot_eligible?: boolean;
    search_space_status?: string | null;
  }>;
  case_incumbents?: Record<
    string,
    { bot_eligible?: boolean; search_space_status?: string | null }
  >;
}

export function getAssignableCaseIds(race: RaceEligibilityInput): string[] {
  if (Array.isArray(race.assignable_case_ids)) {
    return race.assignable_case_ids.filter((id) => typeof id === 'string' && id.trim().length > 0);
  }
  const out: string[] = [];
  for (const c of race.cases) {
    const inc = race.case_incumbents?.[c.case_id];
    const st = inc?.search_space_status ?? c.search_space_status ?? race.search_space_status ?? 'open';
    const flag = typeof inc?.bot_eligible === 'boolean' ? inc.bot_eligible : c.bot_eligible;
    if (isCaseBotEligible(st, flag, race.lifecycle_state)) {
      out.push(c.case_id);
    }
  }
  return out;
}

export function getExcludedCases(
  race: RaceEligibilityInput,
): Array<{ caseId: string; status: string }> {
  const allowed = new Set(getAssignableCaseIds(race));
  return race.cases
    .filter((c) => !allowed.has(c.case_id))
    .map((c) => ({
      caseId: c.case_id,
      status:
        race.case_incumbents?.[c.case_id]?.search_space_status ??
        c.search_space_status ??
        race.search_space_status ??
        'excluded',
    }));
}

