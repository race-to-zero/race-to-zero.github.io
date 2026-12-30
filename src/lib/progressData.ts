// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0
/**
 * Pure TypeScript reconstruction & visualization data engine for Race to Zero.
 *
 * Scientific & security invariants:
 * - Zero DOM dependencies, zero heavy runtime dependencies, zero `innerHTML`.
 * - ONLY formally verified eligible production records enter competitive views:
 *   `decision === 'accepted_record' && status === 'verified' && !is_fixture && !withdrawn_reason`
 *   (and not listed as `withdrawn` / `suspended` in `snapshot.corrections`).
 * - Strictly isolates `(race_id, spec_version, case_id)` — never mixes `v1`/`v2`
 *   or sums unrelated work units across races.
 * - Validates `reference_cost > 0` before computing percentage improvement over
 *   shipped reference (`100 * (reference_cost - cost) / reference_cost`).
 * - Scales linearly (`O(N log N)`) for 1,000 races / 10,000 records / 100,000 events.
 * - Community percentage milestones are motivating checkpoints, never mathematical bounds.
 * - Agent names never grant authority; operator identity uses numeric `owner_id` / `owner_handle`.
 */

import type {
  ApprovedRace,
  CaseSpec,
  EvidenceEntry,
  FamilyRecord,
  SnapshotV1,
} from '../types/snapshot.ts';

export const COLLECTIVE_MILESTONES: readonly number[] = [
  1, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000,
];

export const CASE_COMMUNITY_MILESTONE_PCTS: readonly number[] = [
  1, 2.5, 5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 90,
];

export const PERSONAL_MILESTONES: readonly number[] = [
  1, 5, 10, 25, 50, 100, 250, 500,
];

export const FLAGSHIP_PR_BASE_URL =
  'https://github.com/race-to-zero/open-algorithm-agents/pull/';

export const COMMUNITY_MILESTONE_NOTE =
  'Community targets are motivating percentage checkpoints relative to the shipped reference, not mathematical lower bounds.';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

export type GlobalRaceView =
  | 'discoveries'
  | 'cases_improved'
  | 'solved'
  | 'contributors'
  | 'ml_vs_general';

export type GlobalTimeRange = '24h' | '7d' | '30d' | 'all';

export type CaseScaleMode = 'full' | 'recent' | 'zoom';

export type RaceMapStatus =
  | 'open_awaiting_first'
  | 'community_record'
  | 'recently_improved'
  | 'proved_optimal'
  | 'verifier_limited'
  | 'archived';

export type RaceMapFilterTag =
  | 'ml'
  | 'llm_training'
  | 'inference'
  | 'general'
  | 'scientific'
  | 'most_active'
  | 'recently_improved'
  | 'no_record_yet'
  | 'hardest'
  | 'near_milestone';

export interface ProgressOptions {
  nowMs?: number;
}

export interface CaseStepPoint {
  entryId: string | null;
  kind: 'reference' | 'record';
  recordedAt: string | null;
  timestampMs: number | null;
  absoluteCost: number;
  previousCost: number | null;
  deltaFromPrevious: number | null;
  improvementOverRefPct: number | null;
  improvementOverBaselinePct: number | null;
  lowerBoundGapPct: number | null;
  ownerId: string | null;
  ownerHandle: string | null;
  agentName: string | null;
  authorshipMode: string | null;
  isSuperseded: boolean;
  isCurrentIncumbent: boolean;
  prUrl: string | null;
  evidenceUrl: string | null;
  verificationStatus: 'reference' | 'verified';
}

export interface CaseHistory {
  key: string;
  raceId: string;
  specVersion: number;
  caseId: string;
  workUnit: string | null;
  baselineCost: number | null;
  referenceCost: number | null;
  currentCost: number | null;
  lowerBound: number | null;
  isOptimal: boolean;
  isVerifierLimited: boolean;
  steps: CaseStepPoint[];
  eligibleRecords: EvidenceEntry[];
}

export interface RaceAggregatePoint {
  recordedAt: string;
  timestampMs: number;
  entryId: string;
  raceId: string;
  specVersion: number;
  caseId: string;
  aggregateCost: number;
  referenceTotalCost: number | null;
  baselineTotalCost: number | null;
  improvementOverRefPct: number | null;
  improvementOverBaselinePct: number | null;
  ownerHandle: string;
  agentName: string | null;
}

export interface RaceAggregateHistory {
  key: string;
  raceId: string;
  specVersion: number;
  workUnit: string | null;
  caseIds: string[];
  baselineTotalCost: number | null;
  referenceTotalCost: number | null;
  currentTotalCost: number | null;
  points: RaceAggregatePoint[];
}

export interface GlobalSeriesPoint {
  timestampMs: number;
  recordedAt: string;
  label: string;
  value: number;
  entryId: string | null;
  raceId: string | null;
  caseId: string | null;
  ownerHandle: string | null;
  agentName: string | null;
  evidenceUrl: string | null;
}

export interface GlobalMilestoneInfo {
  value: number;
  label: string;
  achieved: boolean;
  crossedAt: string | null;
  crossedTimestampMs: number | null;
}

export interface GlobalRaceData {
  view: GlobalRaceView;
  range: GlobalTimeRange;
  axisMode: 'hh_mm_utc' | 'date_utc';
  totalDiscoveries: number;
  last24hCount: number;
  currentValue: number;
  secondaryValue: number | null;
  unit: string;
  yLabel: string;
  yMax: number;
  xMinMs: number;
  xMaxMs: number;
  points: GlobalSeriesPoint[];
  secondarySeries: GlobalSeriesPoint[];
  primaryLabel: string;
  secondaryLabel: string | null;
  achievedMilestones: GlobalMilestoneInfo[];
  nextMilestone: GlobalMilestoneInfo | null;
  axisLabels: Array<{ timestampMs: number; label: string }>;
  endpointLabels: Array<{ series: 'primary' | 'secondary'; value: number; text: string }>;
}

export interface CaseMilestoneTarget {
  pct: number;
  targetCost: number;
  achieved: boolean;
  unitsRemaining: number;
  crossingEntryId: string | null;
  crossingOwnerHandle: string | null;
  crossingAgentName: string | null;
  crossingRecordedAt: string | null;
  crossingPrUrl: string | null;
  label: string;
  isCommunityTarget: true;
}

export interface CaseRecordCurve {
  raceId: string;
  specVersion: number;
  caseId: string;
  title: string;
  workUnit: string | null;
  scaleMode: CaseScaleMode;
  baselineCost: number | null;
  referenceCost: number | null;
  currentCost: number | null;
  lowerBound: number | null;
  isOptimal: boolean;
  isVerifierLimited: boolean;
  discoveryCount: number;
  hasValidReference: boolean;
  improvementOverRefPct: number | null;
  improvementOverBaselinePct: number | null;
  lowerBoundGapPct: number | null;
  points: CaseStepPoint[];
  visiblePoints: CaseStepPoint[];
  milestones: CaseMilestoneTarget[];
  achievedMilestones: CaseMilestoneTarget[];
  previousMilestone: CaseMilestoneTarget | null;
  nextMilestone: CaseMilestoneTarget | null;
  yDomainRefPct: [number, number];
  yDomainCost: [number, number];
  isYAxisTruncated: boolean;
  milestoneNote: string;
  raceUrl: string;
}

export interface MilestoneProgressBar {
  id: string;
  kind: 'collective_discoveries' | 'cases_improved' | 'formally_solved' | 'milestone_cohort';
  label: string;
  current: number;
  target: number;
  denominator: number;
  pct: number;
  detail: string;
}

export interface FeaturedFrontier {
  raceId: string;
  specVersion: number;
  caseId: string;
  title: string;
  domain: string;
  family: string;
  workUnit: string | null;
  score: number;
  baselineCost: number | null;
  referenceCost: number | null;
  currentCost: number | null;
  improvementOverRefPct: number | null;
  discoveryCount: number;
  previousMilestone: CaseMilestoneTarget | null;
  nextMilestone: CaseMilestoneTarget | null;
  sparkline: Array<{ index: number; yPct: number; cost: number }>;
  latestContributor: {
    ownerHandle: string;
    agentName: string | null;
    recordedAt: string;
    entryId: string;
    prUrl: string | null;
  } | null;
  whyItMatters: string;
  executableScope: string;
  href: string;
}

export interface OperatorRecognitionRow {
  ownerId: string;
  ownerHandle: string;
  verifiedDiscoveries: number;
  currentRecordsHeld: number;
  distinctCasesImproved: number;
  supersededHistoricalRecords: number;
  favoriteFamilies: string[];
  personalMilestones: number[];
  nextPersonalMilestone: number | null;
  lastVerifiedUtc: string | null;
  totalPoints: number;
  profileUrl: string;
}

export interface AgentRecognitionRow {
  agentKey: string;
  agentName: string;
  ownerId: string;
  ownerHandle: string;
  displayLabel: string;
  verifiedDiscoveries: number;
  currentRecordsHeld: number;
  distinctCasesImproved: number;
  supersededHistoricalRecords: number;
  favoriteFamilies: string[];
  personalMilestones: number[];
  nextPersonalMilestone: number | null;
  lastVerifiedUtc: string | null;
  authorityNotice: string;
}

export interface ContributorRecognitionTable {
  operators: OperatorRecognitionRow[];
  agents: AgentRecognitionRow[];
  note: string;
}

export interface RecentBreakthroughItem {
  entryId: string;
  raceId: string;
  specVersion: number;
  caseId: string | null;
  title: string;
  workUnit: string | null;
  prevCost: number | null;
  newCost: number;
  delta: number | null;
  referenceCost: number | null;
  improvementOverRefPct: number | null;
  ownerId: string;
  ownerHandle: string;
  agentName: string | null;
  authorshipMode: string;
  recordedAt: string;
  relativeTime: string;
  prUrl: string | null;
  evidenceUrl: string;
  raceUrl: string;
  verificationStatus: 'verified';
}

export interface RaceMapCell {
  raceId: string;
  specVersion: number;
  title: string;
  domain: 'Machine learning' | 'General computing';
  family: string;
  status: RaceMapStatus;
  tags: RaceMapFilterTag[];
  discoveryCount: number;
  improvedCaseCount: number;
  totalCases: number;
  bestImprovementOverRefPct: number | null;
  difficultyTier: number | null;
  latestRecordedAt: string | null;
  nextMilestonePct: number | null;
  href: string;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function parseUtcMs(value: string | null | undefined): number | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const ms = Date.parse(value.trim());
  return Number.isFinite(ms) ? ms : null;
}

function isFinitePositive(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n > 0;
}

function isFiniteNumber(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n);
}

function caseKey(raceId: string, specVersion: number, caseId: string): string {
  return `${raceId.toUpperCase()}@v${specVersion}::${caseId}`;
}

function raceKey(raceId: string, specVersion: number): string {
  return `${raceId.toUpperCase()}@v${specVersion}`;
}

function formatHhMmUtc(ms: number): string {
  const d = new Date(ms);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm} UTC`;
}

function formatDateUtc(ms: number): string {
  const d = new Date(ms);
  const mon = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${mon} ${day}`;
}

function formatRelativeTime(ms: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - ms) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 48) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

function derivePrUrl(entry: EvidenceEntry): string | null {
  const rec = entry as unknown as Record<string, unknown>;
  if (typeof rec.pr_url === 'string' && /^https:\/\/github\.com\/race-to-zero\//.test(rec.pr_url)) {
    return rec.pr_url;
  }
  const m = /PR(\d+)\b/i.exec(entry.id || '');
  if (m) return `${FLAGSHIP_PR_BASE_URL}${m[1]}`;
  return null;
}

function deriveEvidenceUrl(entryId: string): string {
  return `/evidence/?entry=${encodeURIComponent(entryId)}`;
}

function extractEntryCostForCase(entry: EvidenceEntry, cid: string): number | null {
  if (entry.case_costs && Object.prototype.hasOwnProperty.call(entry.case_costs, cid)) {
    const v = entry.case_costs[cid];
    if (isFiniteNumber(v)) return v;
  }
  if (isFiniteNumber(entry.work_cost)) return entry.work_cost;
  return null;
}

function computeImprovementOverRefPct(refCost: number | null, cost: number): number | null {
  if (!isFinitePositive(refCost)) return null;
  return round2((100 * (refCost - cost)) / refCost);
}

function computeImprovementOverBaselinePct(baseCost: number | null, cost: number): number | null {
  if (!isFinitePositive(baseCost)) return null;
  return round2((100 * (baseCost - cost)) / baseCost);
}

function buildDomainAndFamilyMaps(snapshot: SnapshotV1): {
  familyByRaceId: Map<string, FamilyRecord>;
  domainByRaceId: Map<string, 'Machine learning' | 'General computing'>;
} {
  const familyByRaceId = new Map<string, FamilyRecord>();
  const domainByRaceId = new Map<string, 'Machine learning' | 'General computing'>();
  for (const fam of snapshot.families || []) {
    const rid = String(fam.id || '').toUpperCase();
    familyByRaceId.set(rid, fam);
    const dom = String(fam.domain || '').toLowerCase();
    domainByRaceId.set(rid, dom.includes('machine') || dom === 'ml' ? 'Machine learning' : 'General computing');
  }
  for (const race of snapshot.open_races || []) {
    const rid = String(race.id || '').toUpperCase();
    const isMl =
      race.source === 'ml_frontier' ||
      /^ML\d{3}$/i.test(rid) ||
      String((race as { domain?: string }).domain || '').toLowerCase().includes('machine');
    const isClassical = race.source === 'classical';
    if (isMl) {
      domainByRaceId.set(rid, 'Machine learning');
    } else if (isClassical) {
      domainByRaceId.set(rid, 'General computing');
    } else if (!domainByRaceId.has(rid)) {
      const hint = `${race.id} ${race.family || ''} ${race.title || ''}`.toLowerCase();
      const hintMl = /\b(attention|transformer|softmax|sdpa|kv cache|llm|token|training|inference|embedding|moe|gemm|layer norm|rmsnorm|rope)\b/.test(
        hint,
      );
      domainByRaceId.set(rid, hintMl ? 'Machine learning' : 'General computing');
    }
  }
  return { familyByRaceId, domainByRaceId };
}

function resolveNowMs(
  snapshot: SnapshotV1,
  eligible: readonly EvidenceEntry[],
  options?: ProgressOptions,
): number {
  if (options?.nowMs !== undefined && Number.isFinite(options.nowMs)) {
    return options.nowMs;
  }
  let latestMs = parseUtcMs(snapshot.generated_at) ?? 0;
  for (const e of eligible) {
    const t = parseUtcMs(e.recorded_at);
    if (t !== null && t > latestMs) latestMs = t;
  }
  for (const s of snapshot.solved_archive || []) {
    const t = parseUtcMs(s.closed_at ?? null);
    if (t !== null && t > latestMs) latestMs = t;
  }
  return latestMs > 0 ? latestMs : Date.UTC(2026, 11, 29, 0, 0, 0);
}

function getBlockedEntryIds(snapshot: SnapshotV1): Set<string> {
  const blocked = new Set<string>();
  for (const c of snapshot.corrections || []) {
    if (c.status === 'withdrawn' || c.status === 'suspended') {
      if (c.entry_id) blocked.add(c.entry_id);
    }
  }
  return blocked;
}

/**
 * Filter strictly to eligible formally verified production records, deduplicated by `id`,
 * sorted chronologically by `(recorded_at, id)`.
 */
export function getEligibleVerifiedEntries(snapshot: SnapshotV1): EvidenceEntry[] {
  const blocked = getBlockedEntryIds(snapshot);
  const seen = new Set<string>();
  const out: EvidenceEntry[] = [];
  for (const entry of snapshot.entries || []) {
    if (!entry || !entry.id) continue;
    if (entry.decision !== 'accepted_record') continue;
    if (entry.status !== 'verified') continue;
    if (entry.is_fixture === true) continue;
    if (entry.withdrawn_reason) continue;
    if (blocked.has(entry.id)) continue;
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    out.push(entry);
  }
  out.sort((a, b) => {
    const ta = parseUtcMs(a.recorded_at) ?? Number.MAX_SAFE_INTEGER;
    const tb = parseUtcMs(b.recorded_at) ?? Number.MAX_SAFE_INTEGER;
    if (ta !== tb) return ta - tb;
    return a.id.localeCompare(b.id);
  });
  return out;
}

function getRaceCaseReferenceAndBaseline(
  race: ApprovedRace,
  c: CaseSpec,
): { baselineCost: number | null; referenceCost: number | null; lowerBound: number | null; isOptimal: boolean; isVerifierLimited: boolean } {
  const cid = c.case_id;
  const inc = race.case_incumbents?.[cid];
  const baseRaw = race.case_baselines?.[cid] ?? inc?.baseline_cost ?? null;
  const refRaw = race.case_reference_incumbents?.[cid] ?? inc?.reference_cost ?? baseRaw;
  const lbRaw = c.lower_bound ?? inc?.lower_bound ?? null;
  const status = String(c.headroom_status ?? inc?.headroom_status ?? '').toUpperCase();
  const isOptimal =
    status === 'PROVEN_OPTIMAL' ||
    c.search_space_status === 'formally_optimal' ||
    inc?.search_space_status === 'formally_optimal';
  const isVerifierLimited =
    status === 'VERIFIER_LIMITED' ||
    c.search_space_status === 'verifier_limited' ||
    inc?.search_space_status === 'verifier_limited';
  return {
    baselineCost: isFiniteNumber(baseRaw) ? baseRaw : null,
    referenceCost: isFiniteNumber(refRaw) ? refRaw : null,
    lowerBound: isFiniteNumber(lbRaw) ? lbRaw : null,
    isOptimal,
    isVerifierLimited,
  };
}

/**
 * Reconstruct per-case chronological record step histories strictly isolated by
 * `(race_id, spec_version, case_id)`. Preserves superseded historical records.
 */
export function reconstructCaseHistories(snapshot: SnapshotV1): Map<string, CaseHistory> {
  const eligible = getEligibleVerifiedEntries(snapshot);
  const byCase = new Map<string, EvidenceEntry[]>();
  for (const e of eligible) {
    const rid = String(e.race_id || '').toUpperCase();
    const sv = Number(e.spec_version || 1);
    const cids: string[] = [];
    if (e.case_id) {
      cids.push(e.case_id);
    } else if (e.case_costs) {
      for (const k of Object.keys(e.case_costs)) cids.push(k);
    }
    for (const cid of cids) {
      const k = caseKey(rid, sv, cid);
      let list = byCase.get(k);
      if (!list) {
        list = [];
        byCase.set(k, list);
      }
      list.push(e);
    }
  }

  const result = new Map<string, CaseHistory>();
  const registerCase = (
    rid: string,
    sv: number,
    cid: string,
    workUnit: string | null,
    meta: { baselineCost: number | null; referenceCost: number | null; lowerBound: number | null; isOptimal: boolean; isVerifierLimited: boolean },
  ): void => {
    const key = caseKey(rid, sv, cid);
    const records = byCase.get(key) ?? [];
    const steps: CaseStepPoint[] = [];
    if (meta.referenceCost !== null) {
      steps.push({
        entryId: null,
        kind: 'reference',
        recordedAt: null,
        timestampMs: null,
        absoluteCost: meta.referenceCost,
        previousCost: meta.baselineCost,
        deltaFromPrevious:
          meta.baselineCost !== null ? meta.referenceCost - meta.baselineCost : null,
        improvementOverRefPct: isFinitePositive(meta.referenceCost) ? 0 : null,
        improvementOverBaselinePct: computeImprovementOverBaselinePct(
          meta.baselineCost,
          meta.referenceCost,
        ),
        lowerBoundGapPct:
          meta.lowerBound !== null && meta.referenceCost > 0
            ? round2((100 * (meta.referenceCost - meta.lowerBound)) / meta.referenceCost)
            : null,
        ownerId: null,
        ownerHandle: null,
        agentName: null,
        authorshipMode: null,
        isSuperseded: records.length > 0,
        isCurrentIncumbent: records.length === 0,
        prUrl: null,
        evidenceUrl: null,
        verificationStatus: 'reference',
      });
    }

    let incumbent: number | null = meta.referenceCost ?? meta.baselineCost;
    const acceptedRecords: EvidenceEntry[] = [];
    for (const e of records) {
      const cost = extractEntryCostForCase(e, cid);
      if (cost === null) continue;
      // Strict improvement rule when incumbent is known; preserve genuine historical progression.
      if (incumbent !== null && cost >= incumbent) continue;
      const prev = incumbent;
      incumbent = cost;
      acceptedRecords.push(e);
      steps.push({
        entryId: e.id,
        kind: 'record',
        recordedAt: e.recorded_at,
        timestampMs: parseUtcMs(e.recorded_at),
        absoluteCost: cost,
        previousCost: prev,
        deltaFromPrevious: prev !== null ? cost - prev : null,
        improvementOverRefPct: computeImprovementOverRefPct(meta.referenceCost, cost),
        improvementOverBaselinePct: computeImprovementOverBaselinePct(meta.baselineCost, cost),
        lowerBoundGapPct:
          meta.lowerBound !== null && cost > 0
            ? round2((100 * (cost - meta.lowerBound)) / cost)
            : null,
        ownerId: e.owner_id ? String(e.owner_id) : null,
        ownerHandle: e.owner_handle || null,
        agentName: e.agent_name && e.agent_name.trim() ? e.agent_name.trim() : null,
        authorshipMode: e.authorship_mode || null,
        isSuperseded: false,
        isCurrentIncumbent: false,
        prUrl: derivePrUrl(e),
        evidenceUrl: deriveEvidenceUrl(e.id),
        verificationStatus: 'verified',
      });
    }

    if (steps.length > 0) {
      for (let i = 0; i < steps.length - 1; i++) {
        const st = steps[i];
        if (!st) continue;
        st.isSuperseded = true;
        st.isCurrentIncumbent = false;
      }
      const lastStep = steps[steps.length - 1];
      if (lastStep) {
        lastStep.isSuperseded = false;
        lastStep.isCurrentIncumbent = true;
      }
    }

    result.set(key, {
      key,
      raceId: rid,
      specVersion: sv,
      caseId: cid,
      workUnit,
      baselineCost: meta.baselineCost,
      referenceCost: meta.referenceCost,
      currentCost: incumbent,
      lowerBound: meta.lowerBound,
      isOptimal: meta.isOptimal,
      isVerifierLimited: meta.isVerifierLimited,
      steps,
      eligibleRecords: acceptedRecords,
    });
  };

  for (const race of snapshot.open_races || []) {
    const rid = String(race.id || '').toUpperCase();
    const sv = Number(race.spec_version || 1);
    for (const c of race.cases || []) {
      registerCase(rid, sv, c.case_id, race.work_unit ?? null, getRaceCaseReferenceAndBaseline(race, c));
    }
  }
  for (const arch of snapshot.solved_archive || []) {
    const rid = String(arch.race_id || '').toUpperCase();
    const sv = Number(arch.spec_version || 1);
    for (const c of arch.cases || []) {
      const k = caseKey(rid, sv, c.case_id);
      if (result.has(k)) continue;
      registerCase(rid, sv, c.case_id, arch.work_unit ?? null, {
        baselineCost: null,
        referenceCost: null,
        lowerBound: isFiniteNumber(c.lower_bound) ? c.lower_bound : null,
        isOptimal: true,
        isVerifierLimited: false,
      });
    }
  }
  return result;
}

/**
 * Reconstruct aggregate race histories within each `(race_id, spec_version)` by updating
 * every case's incumbent independently before summing (same unit only).
 */
export function reconstructRaceAggregateHistories(
  snapshot: SnapshotV1,
): Map<string, RaceAggregateHistory> {
  const caseHistories = reconstructCaseHistories(snapshot);
  const out = new Map<string, RaceAggregateHistory>();
  for (const race of snapshot.open_races || []) {
    const rid = String(race.id || '').toUpperCase();
    const sv = Number(race.spec_version || 1);
    const cids = (race.cases || []).map((c) => c.case_id);
    const incumbents = new Map<string, number>();
    let refTotal = 0;
    let refComplete = cids.length > 0;
    let baseTotal = 0;
    let baseComplete = cids.length > 0;

    interface TimedEvent {
      ts: number;
      recordedAt: string;
      entryId: string;
      cid: string;
      cost: number;
      ownerHandle: string;
      agentName: string | null;
    }
    const events: TimedEvent[] = [];

    for (const cid of cids) {
      const ch = caseHistories.get(caseKey(rid, sv, cid));
      if (!ch) {
        refComplete = false;
        baseComplete = false;
        continue;
      }
      if (ch.referenceCost !== null) {
        incumbents.set(cid, ch.referenceCost);
        refTotal += ch.referenceCost;
      } else {
        refComplete = false;
      }
      if (ch.baselineCost !== null) {
        baseTotal += ch.baselineCost;
      } else {
        baseComplete = false;
      }
      for (const st of ch.steps) {
        if (st.kind === 'record' && st.entryId && st.recordedAt && st.timestampMs !== null) {
          events.push({
            ts: st.timestampMs,
            recordedAt: st.recordedAt,
            entryId: st.entryId,
            cid,
            cost: st.absoluteCost,
            ownerHandle: st.ownerHandle || 'unknown',
            agentName: st.agentName,
          });
        }
      }
    }

    events.sort((a, b) => (a.ts !== b.ts ? a.ts - b.ts : a.entryId.localeCompare(b.entryId)));
    const points: RaceAggregatePoint[] = [];
    for (const ev of events) {
      const prev = incumbents.get(ev.cid);
      if (prev === undefined || ev.cost < prev) {
        incumbents.set(ev.cid, ev.cost);
      }
      if (incumbents.size < cids.length) continue;
      let total = 0;
      for (const v of incumbents.values()) total += v;
      points.push({
        recordedAt: ev.recordedAt,
        timestampMs: ev.ts,
        entryId: ev.entryId,
        raceId: rid,
        specVersion: sv,
        caseId: ev.cid,
        aggregateCost: total,
        referenceTotalCost: refComplete ? refTotal : null,
        baselineTotalCost: baseComplete ? baseTotal : null,
        improvementOverRefPct: refComplete ? computeImprovementOverRefPct(refTotal, total) : null,
        improvementOverBaselinePct: baseComplete
          ? computeImprovementOverBaselinePct(baseTotal, total)
          : null,
        ownerHandle: ev.ownerHandle,
        agentName: ev.agentName,
      });
    }

    const curTotal =
      incumbents.size === cids.length && cids.length > 0
        ? Array.from(incumbents.values()).reduce((a, b) => a + b, 0)
        : null;
    out.set(raceKey(rid, sv), {
      key: raceKey(rid, sv),
      raceId: rid,
      specVersion: sv,
      workUnit: race.work_unit ?? null,
      caseIds: cids,
      baselineTotalCost: baseComplete ? baseTotal : null,
      referenceTotalCost: refComplete ? refTotal : null,
      currentTotalCost: curTotal,
      points,
    });
  }
  return out;
}

function buildCommunityMilestones(
  referenceCost: number | null,
  lowerBound: number | null,
  recordSteps: readonly CaseStepPoint[],
): CaseMilestoneTarget[] {
  if (!isFinitePositive(referenceCost)) return [];
  const targets: CaseMilestoneTarget[] = [];
  let prevTarget = referenceCost;
  for (const pct of CASE_COMMUNITY_MILESTONE_PCTS) {
    const targetCost = Math.floor(referenceCost * (1 - pct / 100));
    if (targetCost < 0 || targetCost >= prevTarget) continue;
    if (lowerBound !== null && targetCost <= lowerBound) continue;
    prevTarget = targetCost;
    const crossing = recordSteps.find((s) => s.absoluteCost <= targetCost) ?? null;
    const lastRecordStep = recordSteps[recordSteps.length - 1];
    const lastCost = lastRecordStep ? lastRecordStep.absoluteCost : referenceCost;
    targets.push({
      pct,
      targetCost,
      achieved: crossing !== null,
      unitsRemaining: crossing !== null ? 0 : Math.max(0, lastCost - targetCost),
      crossingEntryId: crossing?.entryId ?? null,
      crossingOwnerHandle: crossing?.ownerHandle ?? null,
      crossingAgentName: crossing?.agentName ?? null,
      crossingRecordedAt: crossing?.recordedAt ?? null,
      crossingPrUrl: crossing?.prUrl ?? null,
      label: `${pct}% (${targetCost})`,
      isCommunityTarget: true,
    });
  }
  return targets;
}

/**
 * Build cumulative chronological series for "The race so far" across 5 views × 4 ranges.
 */
export function buildGlobalRaceData(
  snapshot: SnapshotV1,
  view: GlobalRaceView = 'discoveries',
  range: GlobalTimeRange = 'all',
  options?: ProgressOptions,
): GlobalRaceData {
  const eligible = getEligibleVerifiedEntries(snapshot);
  const { domainByRaceId } = buildDomainAndFamilyMaps(snapshot);
  const nowMs = resolveNowMs(snapshot, eligible, options);
  const last24hCut = nowMs - DAY_MS;
  const last24hCount = eligible.filter((e) => {
    const t = parseUtcMs(e.recorded_at);
    return t !== null && t >= last24hCut;
  }).length;

  const fullPrimary: GlobalSeriesPoint[] = [];
  const fullSecondary: GlobalSeriesPoint[] = [];
  let primaryLabel = 'Verified breakthroughs';
  let secondaryLabel: string | null = null;
  let unit = 'breakthroughs';
  let yLabel = 'Cumulative breakthroughs';

  if (view === 'discoveries') {
    let count = 0;
    for (const e of eligible) {
      const ts = parseUtcMs(e.recorded_at);
      if (ts === null) continue;
      count += 1;
      fullPrimary.push({
        timestampMs: ts,
        recordedAt: e.recorded_at,
        label: '',
        value: count,
        entryId: e.id,
        raceId: e.race_id,
        caseId: e.case_id ?? null,
        ownerHandle: e.owner_handle || null,
        agentName: e.agent_name || null,
        evidenceUrl: deriveEvidenceUrl(e.id),
      });
    }
  } else if (view === 'cases_improved') {
    primaryLabel = 'Distinct cases improved';
    unit = 'cases';
    yLabel = 'Distinct cases improved';
    const seenCases = new Set<string>();
    for (const e of eligible) {
      const ts = parseUtcMs(e.recorded_at);
      if (ts === null) continue;
      const cid = e.case_id || '';
      const k = caseKey(e.race_id, Number(e.spec_version || 1), cid);
      if (!cid || seenCases.has(k)) continue;
      seenCases.add(k);
      fullPrimary.push({
        timestampMs: ts,
        recordedAt: e.recorded_at,
        label: '',
        value: seenCases.size,
        entryId: e.id,
        raceId: e.race_id,
        caseId: cid,
        ownerHandle: e.owner_handle || null,
        agentName: e.agent_name || null,
        evidenceUrl: deriveEvidenceUrl(e.id),
      });
    }
  } else if (view === 'solved') {
    primaryLabel = 'Formally solved races';
    unit = 'solved';
    yLabel = 'Formally solved races';
    const archived = (snapshot.solved_archive || [])
      .filter((s) => parseUtcMs(s.closed_at ?? null) !== null)
      .slice()
      .sort((a, b) => (parseUtcMs(a.closed_at ?? null) ?? 0) - (parseUtcMs(b.closed_at ?? null) ?? 0));
    let count = 0;
    for (const s of archived) {
      const ts = parseUtcMs(s.closed_at ?? null);
      if (ts === null) continue;
      count += 1;
      fullPrimary.push({
        timestampMs: ts,
        recordedAt: s.closed_at!,
        label: '',
        value: count,
        entryId: null,
        raceId: s.race_id,
        caseId: null,
        ownerHandle: s.optimality_prover ?? null,
        agentName: null,
        evidenceUrl: `/archive/#${encodeURIComponent(s.race_id)}`,
      });
    }
  } else if (view === 'contributors') {
    primaryLabel = 'Unique verified owners';
    unit = 'owners';
    yLabel = 'Unique contributors (owner_id)';
    const seenOwners = new Set<string>();
    for (const e of eligible) {
      const ts = parseUtcMs(e.recorded_at);
      if (ts === null) continue;
      const oid = String(e.owner_id || e.owner_handle || '').trim();
      if (!oid || seenOwners.has(oid)) continue;
      seenOwners.add(oid);
      fullPrimary.push({
        timestampMs: ts,
        recordedAt: e.recorded_at,
        label: '',
        value: seenOwners.size,
        entryId: e.id,
        raceId: e.race_id,
        caseId: e.case_id ?? null,
        ownerHandle: e.owner_handle || null,
        agentName: e.agent_name || null,
        evidenceUrl: deriveEvidenceUrl(e.id),
      });
    }
  } else {
    primaryLabel = 'Machine learning';
    secondaryLabel = 'General computing';
    unit = 'breakthroughs';
    yLabel = 'Cumulative breakthroughs by domain';
    let mlCount = 0;
    let genCount = 0;
    for (const e of eligible) {
      const ts = parseUtcMs(e.recorded_at);
      if (ts === null) continue;
      const dom = domainByRaceId.get(String(e.race_id || '').toUpperCase()) ?? 'General computing';
      if (dom === 'Machine learning') {
        mlCount += 1;
        fullPrimary.push({
          timestampMs: ts,
          recordedAt: e.recorded_at,
          label: '',
          value: mlCount,
          entryId: e.id,
          raceId: e.race_id,
          caseId: e.case_id ?? null,
          ownerHandle: e.owner_handle || null,
          agentName: e.agent_name || null,
          evidenceUrl: deriveEvidenceUrl(e.id),
        });
      } else {
        genCount += 1;
        fullSecondary.push({
          timestampMs: ts,
          recordedAt: e.recorded_at,
          label: '',
          value: genCount,
          entryId: e.id,
          raceId: e.race_id,
          caseId: e.case_id ?? null,
          ownerHandle: e.owner_handle || null,
          agentName: e.agent_name || null,
          evidenceUrl: deriveEvidenceUrl(e.id),
        });
      }
    }
  }

  const rangeMs =
    range === '24h' ? DAY_MS : range === '7d' ? 7 * DAY_MS : range === '30d' ? 30 * DAY_MS : null;
  const allPts = [...fullPrimary, ...fullSecondary];
  const minAllMs = allPts.length > 0 ? Math.min(...allPts.map((p) => p.timestampMs)) : nowMs - HOUR_MS;
  const maxAllMs = allPts.length > 0 ? Math.max(...allPts.map((p) => p.timestampMs)) : nowMs;
  const cutMs = rangeMs !== null ? Math.max(nowMs - rangeMs, minAllMs) : minAllMs;

  const filterSeries = (series: GlobalSeriesPoint[]): GlobalSeriesPoint[] => {
    if (rangeMs === null) return series;
    const inRange = series.filter((p) => p.timestampMs >= cutMs);
    if (inRange.length === series.length) return inRange;
    const prior = series.filter((p) => p.timestampMs < cutMs);
    const carry = prior[prior.length - 1];
    if (carry) {
      return [
        { ...carry, timestampMs: cutMs, recordedAt: new Date(cutMs).toISOString() },
        ...inRange,
      ];
    }
    return inRange;
  };

  const primaryVis = filterSeries(fullPrimary);
  const secondaryVis = filterSeries(fullSecondary);
  const xMinMs = rangeMs !== null ? cutMs : minAllMs;
  const xMaxMs = Math.max(xMinMs + 60_000, rangeMs !== null ? nowMs : maxAllMs);
  const spanMs = xMaxMs - xMinMs;
  const axisMode: 'hh_mm_utc' | 'date_utc' = spanMs <= DAY_MS * 1.1 ? 'hh_mm_utc' : 'date_utc';
  const fmt = axisMode === 'hh_mm_utc' ? formatHhMmUtc : formatDateUtc;

  for (const p of primaryVis) p.label = fmt(p.timestampMs);
  for (const p of secondaryVis) p.label = fmt(p.timestampMs);

  const lastPrimary = fullPrimary[fullPrimary.length - 1];
  const currentValue = lastPrimary ? lastPrimary.value : 0;
  const lastSecondary = fullSecondary[fullSecondary.length - 1];
  const secondaryValue =
    view === 'ml_vs_general'
      ? lastSecondary
        ? lastSecondary.value
        : 0
      : null;

  const achievedMilestones: GlobalMilestoneInfo[] = [];
  let nextMilestone: GlobalMilestoneInfo | null = null;
  if (view === 'discoveries') {
    for (const m of COLLECTIVE_MILESTONES) {
      const cross = fullPrimary.find((p) => p.value >= m) ?? null;
      const info: GlobalMilestoneInfo = {
        value: m,
        label: `${m} verified`,
        achieved: cross !== null,
        crossedAt: cross?.recordedAt ?? null,
        crossedTimestampMs: cross?.timestampMs ?? null,
      };
      if (cross) {
        achievedMilestones.push(info);
      } else if (nextMilestone === null) {
        nextMilestone = info;
      }
    }
  }

  const maxDataY = Math.max(currentValue, secondaryValue ?? 0, 1);
  const yMax =
    view === 'discoveries' && nextMilestone && nextMilestone.value <= maxDataY * 2.2
      ? nextMilestone.value
      : Math.max(1, Math.ceil(maxDataY * 1.12));

  const axisLabels: Array<{ timestampMs: number; label: string }> = [];
  const ticks = 4;
  for (let i = 0; i <= ticks; i++) {
    const ts = Math.round(xMinMs + (spanMs * i) / ticks);
    axisLabels.push({ timestampMs: ts, label: fmt(ts) });
  }

  const endpointLabels: Array<{ series: 'primary' | 'secondary'; value: number; text: string }> = [
    { series: 'primary', value: currentValue, text: `${primaryLabel}: ${currentValue}` },
  ];
  if (secondaryLabel !== null && secondaryValue !== null) {
    endpointLabels.push({
      series: 'secondary',
      value: secondaryValue,
      text: `${secondaryLabel}: ${secondaryValue}`,
    });
  }

  return {
    view,
    range,
    axisMode,
    totalDiscoveries: eligible.length,
    last24hCount,
    currentValue,
    secondaryValue,
    unit,
    yLabel,
    yMax,
    xMinMs,
    xMaxMs,
    points: primaryVis,
    secondarySeries: secondaryVis,
    primaryLabel,
    secondaryLabel,
    achievedMilestones,
    nextMilestone,
    axisLabels,
    endpointLabels,
  };
}

/**
 * Build a per-case rising `% improvement over shipped reference` step curve with
 * deterministic community milestones, scaling modes, and honest truncation signaling.
 */
export function buildCaseRecordCurve(
  snapshot: SnapshotV1,
  raceId: string,
  caseId: string,
  options?: { specVersion?: number; scaleMode?: CaseScaleMode },
): CaseRecordCurve | null {
  const rid = String(raceId || '').toUpperCase();
  const race = (snapshot.open_races || []).find(
    (r) =>
      r.id.toUpperCase() === rid &&
      (options?.specVersion === undefined || Number(r.spec_version || 1) === options.specVersion),
  );
  const arch = !race
    ? (snapshot.solved_archive || []).find(
        (s) =>
          s.race_id.toUpperCase() === rid &&
          (options?.specVersion === undefined || Number(s.spec_version || 1) === options.specVersion),
      )
    : undefined;
  const sv = options?.specVersion ?? race?.spec_version ?? arch?.spec_version ?? 1;
  const histories = reconstructCaseHistories(snapshot);
  const ch = histories.get(caseKey(rid, sv, caseId));
  if (!ch) return null;

  const scaleMode: CaseScaleMode = options?.scaleMode ?? 'full';
  const recordSteps = ch.steps.filter((s) => s.kind === 'record');
  const milestones = buildCommunityMilestones(ch.referenceCost, ch.lowerBound, recordSteps);
  const achievedMilestones = milestones.filter((m) => m.achieved);
  const previousMilestone: CaseMilestoneTarget | null =
    achievedMilestones.length > 0
      ? (achievedMilestones[achievedMilestones.length - 1] ?? null)
      : null;
  const nextMilestone = milestones.find((m) => !m.achieved) ?? null;

  let visiblePoints = ch.steps;
  if (scaleMode === 'recent' && ch.steps.length > 6) {
    visiblePoints = ch.steps.slice(-6);
  } else if (scaleMode === 'zoom' && ch.steps.length > 3) {
    visiblePoints = ch.steps.slice(-3);
  }

  const visPcts = visiblePoints
    .map((p) => p.improvementOverRefPct)
    .filter((v): v is number => v !== null);
  const visCosts = visiblePoints.map((p) => p.absoluteCost);

  let yRefMin = 0;
  let yRefMax = Math.max(nextMilestone?.pct ?? 10, ...visPcts, 1);
  if (scaleMode !== 'full' && visPcts.length >= 2) {
    const lo = Math.min(...visPcts);
    const hi = Math.max(...visPcts);
    const pad = Math.max(0.5, (hi - lo) * 0.25);
    yRefMin = Math.max(0, round2(lo - pad));
    yRefMax = round2(hi + pad);
  } else {
    yRefMax = Math.ceil(yRefMax * 1.12);
  }

  let yCostMin = 0;
  let yCostMax = Math.max(...visCosts, ch.referenceCost ?? 1, 1);
  if (scaleMode !== 'full' && visCosts.length >= 2) {
    const lo = Math.min(...visCosts);
    const hi = Math.max(...visCosts);
    const pad = Math.max(1, (hi - lo) * 0.25);
    yCostMin = Math.max(0, Math.floor(lo - pad));
    yCostMax = Math.ceil(hi + pad);
  } else if (ch.lowerBound !== null && ch.lowerBound > 0) {
    yCostMin = 0;
  }

  const isYAxisTruncated = scaleMode !== 'full' && (yRefMin > 0 || yCostMin > 0);
  const curStep = ch.steps.length > 0 ? ch.steps[ch.steps.length - 1] : null;
  const curCost = curStep?.absoluteCost ?? ch.currentCost;
  const title = race?.title ?? arch?.title ?? `${rid} ${caseId}`;

  return {
    raceId: rid,
    specVersion: sv,
    caseId,
    title,
    workUnit: ch.workUnit,
    scaleMode,
    baselineCost: ch.baselineCost,
    referenceCost: ch.referenceCost,
    currentCost: curCost,
    lowerBound: ch.lowerBound,
    isOptimal: ch.isOptimal,
    isVerifierLimited: ch.isVerifierLimited,
    discoveryCount: recordSteps.length,
    hasValidReference: isFinitePositive(ch.referenceCost),
    improvementOverRefPct:
      curCost !== null ? computeImprovementOverRefPct(ch.referenceCost, curCost) : null,
    improvementOverBaselinePct:
      curCost !== null ? computeImprovementOverBaselinePct(ch.baselineCost, curCost) : null,
    lowerBoundGapPct:
      ch.lowerBound !== null && curCost !== null && curCost > 0
        ? round2((100 * (curCost - ch.lowerBound)) / curCost)
        : null,
    points: ch.steps,
    visiblePoints,
    milestones,
    achievedMilestones,
    previousMilestone,
    nextMilestone,
    yDomainRefPct: [yRefMin, yRefMax],
    yDomainCost: [yCostMin, yCostMax],
    isYAxisTruncated,
    milestoneNote: COMMUNITY_MILESTONE_NOTE,
    raceUrl: `/races/${encodeURIComponent(rid)}/`,
  };
}

export function getActiveOpenRaces(snapshot: SnapshotV1): SnapshotV1['open_races'] {
  return (snapshot.open_races || []).filter(
    (r) => (r.lifecycle_state ?? 'open') === 'open' && r.headroom_status !== 'PROVEN_OPTIMAL',
  );
}

/**
 * Dynamic progress bars with explicit, lifecycle-clean denominators.
 * Never mixes formally optimal archived cases into the open competitive denominator.
 */
export function buildMilestoneProgressBars(snapshot: SnapshotV1): MilestoneProgressBar[] {
  const eligible = getEligibleVerifiedEntries(snapshot);
  const histories = reconstructCaseHistories(snapshot);
  const allOpenRaces = snapshot.open_races || [];
  const activeOpenRaces = getActiveOpenRaces(snapshot);
  const archivedSolved = (snapshot.solved_archive || []).length;

  const activeRaceKeys = new Set(
    activeOpenRaces.map((r) => raceKey(r.id, Number(r.spec_version || 1))),
  );
  const histRaceKeys = new Set<string>([
    ...allOpenRaces.map((r) => raceKey(r.id, Number(r.spec_version || 1))),
    ...(snapshot.solved_archive || []).map((a) => raceKey(a.race_id, Number(a.spec_version || 1))),
  ]);

  let openCompetitiveCases = 0;
  let improvedOpenCases = 0;
  let crossed10Pct = 0;
  let optimalTotalCases = 0;
  for (const r of allOpenRaces) {
    const rid = r.id.toUpperCase();
    const sv = Number(r.spec_version || 1);
    const isActiveRace = activeRaceKeys.has(raceKey(rid, sv));
    for (const c of r.cases || []) {
      const ch = histories.get(caseKey(rid, sv, c.case_id));
      const inc = r.case_incumbents?.[c.case_id];
      const hr = String(inc?.headroom_status ?? c.headroom_status ?? '');
      const ss = String(inc?.search_space_status ?? c.search_space_status ?? 'open').toLowerCase();
      const isOptCase =
        Boolean(ch?.isOptimal) ||
        hr === 'PROVEN_OPTIMAL' ||
        ss === 'formally_optimal' ||
        ss === 'globally_optimal';
      if (isOptCase) {
        optimalTotalCases += 1;
        continue;
      }
      if (!isActiveRace) continue;
      openCompetitiveCases += 1;
      if (!ch) continue;
      const recSteps = ch.steps.filter((s) => s.kind === 'record');
      if (recSteps.length > 0) {
        improvedOpenCases += 1;
        const lastRec = recSteps[recSteps.length - 1];
        const bestPct = lastRec ? lastRec.improvementOverRefPct : null;
        if (bestPct !== null && bestPct >= 10) crossed10Pct += 1;
      }
    }
  }

  const nextCollective =
    COLLECTIVE_MILESTONES.find((m) => m > eligible.length) ??
    Math.ceil((eligible.length + 1) / 1000) * 1000;
  const totalHistoricalRaces = Math.max(activeOpenRaces.length + archivedSolved, histRaceKeys.size);
  const solvedTotalDenom = Math.max(1, totalHistoricalRaces);
  const casesDenom = Math.max(1, openCompetitiveCases);
  const cohortDenom = Math.max(1, improvedOpenCases);

  return [
    {
      id: 'collective-discoveries',
      kind: 'collective_discoveries',
      label: 'Next collective milestone',
      current: eligible.length,
      target: nextCollective,
      denominator: nextCollective,
      pct: Math.min(100, round2((100 * eligible.length) / nextCollective)),
      detail: `${eligible.length} / ${nextCollective} historical verified breakthroughs`,
    },
    {
      id: 'cases-improved',
      kind: 'cases_improved',
      label: 'Open competitive cases with a community record',
      current: improvedOpenCases,
      target: openCompetitiveCases,
      denominator: casesDenom,
      pct: openCompetitiveCases > 0 ? Math.min(100, round2((100 * improvedOpenCases) / openCompetitiveCases)) : 0,
      detail: `${improvedOpenCases} / ${openCompetitiveCases} open cases improved (${optimalTotalCases} optimal cases archived/closed separately)`,
    },
    {
      id: 'formally-solved',
      kind: 'formally_solved',
      label: 'Formally proved optimal races',
      current: archivedSolved,
      target: totalHistoricalRaces,
      denominator: solvedTotalDenom,
      pct: totalHistoricalRaces > 0 ? Math.min(100, round2((100 * archivedSolved) / solvedTotalDenom)) : 0,
      detail: `${archivedSolved} / ${totalHistoricalRaces} races closed optimal (${optimalTotalCases} formally optimal cases total)`,
    },
    {
      id: 'milestone-cohort',
      kind: 'milestone_cohort',
      label: 'Improved open cases beating reference by ≥10%',
      current: crossed10Pct,
      target: improvedOpenCases,
      denominator: cohortDenom,
      pct: improvedOpenCases > 0 ? Math.min(100, round2((100 * crossed10Pct) / improvedOpenCases)) : 0,
      detail: `${crossed10Pct} / ${improvedOpenCases} improved open cases at ≥10% reduction vs shipped reference`,
    },
  ];
}

/**
 * Deterministically select featured frontier stories (balanced across ML and General).
 */
export function selectFeaturedFrontiers(
  snapshot: SnapshotV1,
  limit = 4,
  options?: ProgressOptions,
): FeaturedFrontier[] {
  const eligible = getEligibleVerifiedEntries(snapshot);
  const nowMs = resolveNowMs(snapshot, eligible, options);
  const { familyByRaceId, domainByRaceId } = buildDomainAndFamilyMaps(snapshot);
  const histories = reconstructCaseHistories(snapshot);

  const candidates: Array<{ item: FeaturedFrontier; baseScore: number }> = [];
  for (const race of snapshot.open_races || []) {
    const rid = race.id.toUpperCase();
    const sv = Number(race.spec_version || 1);
    const famRec = familyByRaceId.get(rid);
    const domain = domainByRaceId.get(rid) ?? 'General computing';
    const family = famRec?.family ?? race.family ?? 'Algorithms';

    // Pick the single strongest case inside each race (highest activity, then improvement, then ref cost).
    let bestCase: CaseRecordCurve | null = null;
    for (const c of race.cases || []) {
      const curve = buildCaseRecordCurve(snapshot, rid, c.case_id, { specVersion: sv });
      if (!curve || curve.isOptimal || curve.isVerifierLimited) continue;
      if (
        !bestCase ||
        curve.discoveryCount > bestCase.discoveryCount ||
        (curve.discoveryCount === bestCase.discoveryCount &&
          (curve.improvementOverRefPct ?? -1) > (bestCase.improvementOverRefPct ?? -1))
      ) {
        bestCase = curve;
      }
    }
    if (!bestCase) continue;

    const latestRec = bestCase.points.filter((p) => p.kind === 'record').slice(-1)[0] ?? null;
    const latestMs = latestRec?.timestampMs ?? null;
    const recencyBonus =
      latestMs !== null && nowMs - latestMs <= DAY_MS
        ? 18
        : latestMs !== null && nowMs - latestMs <= 7 * DAY_MS
          ? 10
          : 0;
    const impMag = Math.max(0, bestCase.improvementOverRefPct ?? 0);
    const proximityBonus =
      bestCase.nextMilestone && bestCase.improvementOverRefPct !== null
        ? Math.max(0, 10 - (bestCase.nextMilestone.pct - bestCase.improvementOverRefPct))
        : 0;
    const newcomerBonus = bestCase.discoveryCount === 0 ? 12 : 0;
    const score = round2(
      bestCase.discoveryCount * 22 +
        recencyBonus +
        Math.min(35, impMag) +
        proximityBonus +
        newcomerBonus +
        (race.difficulty_tier ?? 2) * 1.5,
    );

    const ch = histories.get(caseKey(rid, sv, bestCase.caseId));
    const sparkline = (ch?.steps ?? []).map((s, idx) => ({
      index: idx,
      yPct: s.improvementOverRefPct ?? 0,
      cost: s.absoluteCost,
    }));

    const nextText = bestCase.nextMilestone
      ? `next community goal ${bestCase.nextMilestone.pct}% (${bestCase.nextMilestone.targetCost})`
      : 'open for strict reductions';
    const whyItMatters =
      bestCase.discoveryCount > 0 && bestCase.improvementOverRefPct !== null
        ? `${bestCase.discoveryCount} verified step${bestCase.discoveryCount === 1 ? '' : 's'} cut ${bestCase.raceId} (${bestCase.caseId}) by ${bestCase.improvementOverRefPct}% vs shipped reference; ${nextText}.`
        : `Open ${domain.toLowerCase()} frontier with verified Lean 4.14.0 checking and no community record yet.`;

    candidates.push({
      baseScore: score,
      item: {
        raceId: rid,
        specVersion: sv,
        caseId: bestCase.caseId,
        title: race.title,
        domain,
        family,
        workUnit: race.work_unit ?? null,
        score,
        baselineCost: bestCase.baselineCost,
        referenceCost: bestCase.referenceCost,
        currentCost: bestCase.currentCost,
        improvementOverRefPct: bestCase.improvementOverRefPct,
        discoveryCount: bestCase.discoveryCount,
        previousMilestone: bestCase.previousMilestone,
        nextMilestone: bestCase.nextMilestone,
        sparkline,
        latestContributor: latestRec && latestRec.entryId && latestRec.recordedAt && latestRec.ownerHandle
          ? {
              ownerHandle: latestRec.ownerHandle,
              agentName: latestRec.agentName,
              recordedAt: latestRec.recordedAt,
              entryId: latestRec.entryId,
              prUrl: latestRec.prUrl,
            }
          : null,
        whyItMatters,
        executableScope:
          race.executable_scope_note ||
          race.contract_classification ||
          'Formally verified discrete optimization contract.',
        href: `/races/${encodeURIComponent(rid)}/?case=${encodeURIComponent(bestCase.caseId)}`,
      },
    });
  }

  candidates.sort((a, b) =>
    b.baseScore !== a.baseScore
      ? b.baseScore - a.baseScore
      : a.item.raceId.localeCompare(b.item.raceId),
  );

  // Pick greedily with mild domain/family diversity so homepage showcases breadth.
  const selected: FeaturedFrontier[] = [];
  const usedDomains = new Map<string, number>();
  const usedFamilies = new Set<string>();
  const remaining = candidates.slice();
  while (selected.length < limit && remaining.length > 0) {
    let bestIdx = 0;
    let bestAdj = -Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const c = remaining[i];
      if (!c) continue;
      const domCount = usedDomains.get(c.item.domain) ?? 0;
      const famPenalty = usedFamilies.has(c.item.family) ? 14 : 0;
      const adj = c.baseScore - domCount * 10 - famPenalty;
      if (adj > bestAdj) {
        bestAdj = adj;
        bestIdx = i;
      }
    }
    const [picked] = remaining.splice(bestIdx, 1);
    if (!picked) break;
    selected.push(picked.item);
    usedDomains.set(picked.item.domain, (usedDomains.get(picked.item.domain) ?? 0) + 1);
    usedFamilies.add(picked.item.family);
  }
  return selected;
}

function computePersonalMilestones(count: number): { achieved: number[]; next: number | null } {
  const achieved = PERSONAL_MILESTONES.filter((m) => count >= m);
  const next = PERSONAL_MILESTONES.find((m) => m > count) ?? null;
  return { achieved, next };
}

/**
 * Operator & individual agent recognition tables derived strictly from eligible verified records.
 * Agent names never grant authority; operator credit stays keyed to numeric `owner_id`.
 */
export function buildContributorRecognitionTable(
  snapshot: SnapshotV1,
): ContributorRecognitionTable {
  const eligible = getEligibleVerifiedEntries(snapshot);
  const histories = reconstructCaseHistories(snapshot);
  const { familyByRaceId } = buildDomainAndFamilyMaps(snapshot);
  const pointsByOwner = new Map<string, number>();
  for (const c of snapshot.contributors || []) {
    pointsByOwner.set(String(c.owner_id), c.total_points);
  }

  const currentRecordEntryIds = new Set<string>();
  const supersededEntryIds = new Set<string>();
  for (const ch of histories.values()) {
    for (const st of ch.steps) {
      if (st.kind !== 'record' || !st.entryId) continue;
      if (st.isCurrentIncumbent) currentRecordEntryIds.add(st.entryId);
      if (st.isSuperseded) supersededEntryIds.add(st.entryId);
    }
  }

  interface Acc {
    ownerId: string;
    ownerHandle: string;
    agentName: string;
    verifiedDiscoveries: number;
    currentRecordsHeld: number;
    cases: Set<string>;
    superseded: number;
    families: Map<string, number>;
    lastUtc: string | null;
    lastMs: number;
  }

  const opAcc = new Map<string, Acc>();
  const agAcc = new Map<string, Acc>();

  const bump = (map: Map<string, Acc>, mapKey: string, e: EvidenceEntry, agentName: string): void => {
    let a = map.get(mapKey);
    if (!a) {
      a = {
        ownerId: String(e.owner_id),
        ownerHandle: e.owner_handle,
        agentName,
        verifiedDiscoveries: 0,
        currentRecordsHeld: 0,
        cases: new Set<string>(),
        superseded: 0,
        families: new Map<string, number>(),
        lastUtc: null,
        lastMs: -1,
      };
      map.set(mapKey, a);
    }
    a.verifiedDiscoveries += 1;
    if (currentRecordEntryIds.has(e.id)) a.currentRecordsHeld += 1;
    if (supersededEntryIds.has(e.id)) a.superseded += 1;
    if (e.case_id) a.cases.add(caseKey(e.race_id, Number(e.spec_version || 1), e.case_id));
    const fam = familyByRaceId.get(String(e.race_id || '').toUpperCase())?.family ?? e.race_id;
    a.families.set(fam, (a.families.get(fam) ?? 0) + 1);
    const ms = parseUtcMs(e.recorded_at) ?? -1;
    if (ms >= a.lastMs) {
      a.lastMs = ms;
      a.lastUtc = e.recorded_at;
    }
  };

  for (const e of eligible) {
    const oid = String(e.owner_id || e.owner_handle);
    bump(opAcc, oid, e, '');
    const rawAgent = e.agent_name && e.agent_name.trim() ? e.agent_name.trim() : 'unlabeled';
    bump(agAcc, `${oid}::${rawAgent}`, e, rawAgent);
  }
  for (const c of snapshot.contributors || []) {
    const oid = String(c.owner_id || c.owner_handle);
    if (!opAcc.has(oid)) {
      const lastUtc = c.last_active_at || null;
      opAcc.set(oid, {
        ownerId: oid,
        ownerHandle: c.owner_handle,
        agentName: '',
        verifiedDiscoveries: 0,
        currentRecordsHeld: 0,
        cases: new Set<string>(),
        superseded: 0,
        families: new Map<string, number>(),
        lastUtc,
        lastMs: lastUtc ? (parseUtcMs(lastUtc) ?? -1) : -1,
      });
    }
  }

  const topFamilies = (m: Map<string, number>): string[] =>
    Array.from(m.entries())
      .sort((a, b) => (b[1] !== a[1] ? b[1] - a[1] : a[0].localeCompare(b[0])))
      .slice(0, 3)
      .map(([name]) => name);

  const operators: OperatorRecognitionRow[] = Array.from(opAcc.values())
    .map((a) => {
      const pm = computePersonalMilestones(a.verifiedDiscoveries);
      return {
        ownerId: a.ownerId,
        ownerHandle: a.ownerHandle,
        verifiedDiscoveries: a.verifiedDiscoveries,
        currentRecordsHeld: a.currentRecordsHeld,
        distinctCasesImproved: a.cases.size,
        supersededHistoricalRecords: a.superseded,
        favoriteFamilies: topFamilies(a.families),
        personalMilestones: pm.achieved,
        nextPersonalMilestone: pm.next,
        lastVerifiedUtc: a.lastUtc,
        totalPoints: pointsByOwner.get(a.ownerId) ?? 0,
        profileUrl: `/contributors/${encodeURIComponent(a.ownerHandle)}/`,
      };
    })
    .sort((a, b) =>
      b.verifiedDiscoveries !== a.verifiedDiscoveries
        ? b.verifiedDiscoveries - a.verifiedDiscoveries
        : a.ownerHandle.localeCompare(b.ownerHandle),
    );

  const agents: AgentRecognitionRow[] = Array.from(agAcc.values())
    .map((a) => {
      const pm = computePersonalMilestones(a.verifiedDiscoveries);
      return {
        agentKey: `${a.ownerId}::${a.agentName}`,
        agentName: a.agentName,
        ownerId: a.ownerId,
        ownerHandle: a.ownerHandle,
        displayLabel: `${a.agentName} · @${a.ownerHandle}`,
        verifiedDiscoveries: a.verifiedDiscoveries,
        currentRecordsHeld: a.currentRecordsHeld,
        distinctCasesImproved: a.cases.size,
        supersededHistoricalRecords: a.superseded,
        favoriteFamilies: topFamilies(a.families),
        personalMilestones: pm.achieved,
        nextPersonalMilestone: pm.next,
        lastVerifiedUtc: a.lastUtc,
        authorityNotice: 'Display label only — identity and quotas bind strictly to numeric GitHub owner_id.',
      };
    })
    .sort((a, b) =>
      b.verifiedDiscoveries !== a.verifiedDiscoveries
        ? b.verifiedDiscoveries - a.verifiedDiscoveries
        : a.displayLabel.localeCompare(b.displayLabel),
    );

  return {
    operators,
    agents,
    note: 'Distinct operators are counted strictly by numeric GitHub owner_id. Self-reported agent names never grant permissions or independent-principal credit.',
  };
}

/**
 * Build newest-first feed of formally verified breakthroughs only.
 */
export function buildRecentBreakthroughs(
  snapshot: SnapshotV1,
  limit = 12,
  options?: ProgressOptions,
): RecentBreakthroughItem[] {
  const eligible = getEligibleVerifiedEntries(snapshot);
  const nowMs = resolveNowMs(snapshot, eligible, options);
  const histories = reconstructCaseHistories(snapshot);
  const raceTitleMap = new Map<string, { title: string; workUnit: string | null }>();
  for (const r of snapshot.open_races || []) {
    raceTitleMap.set(raceKey(r.id, Number(r.spec_version || 1)), {
      title: r.title,
      workUnit: r.work_unit ?? null,
    });
  }

  const stepByEntryAndCase = new Map<string, { prev: number | null; ref: number | null }>();
  for (const ch of histories.values()) {
    for (const st of ch.steps) {
      if (st.kind === 'record' && st.entryId) {
        stepByEntryAndCase.set(`${st.entryId}::${ch.caseId}`, {
          prev: st.previousCost,
          ref: ch.referenceCost,
        });
      }
    }
  }

  const newest = eligible.slice().reverse();
  const out: RecentBreakthroughItem[] = [];
  for (const e of newest) {
    if (out.length >= limit) break;
    const cid = e.case_id ?? null;
    const newCost = cid ? extractEntryCostForCase(e, cid) : e.work_cost;
    if (newCost === null) continue;
    const info = raceTitleMap.get(raceKey(e.race_id, Number(e.spec_version || 1)));
    const stInfo = cid ? stepByEntryAndCase.get(`${e.id}::${cid}`) : undefined;
    const prevCost =
      stInfo?.prev ?? (e.delta_from_parent !== null ? newCost - e.delta_from_parent : null);
    const refCost = stInfo?.ref ?? null;
    const ms = parseUtcMs(e.recorded_at) ?? nowMs;

    out.push({
      entryId: e.id,
      raceId: e.race_id,
      specVersion: Number(e.spec_version || 1),
      caseId: cid,
      title: info?.title ?? e.race_id,
      workUnit: info?.workUnit ?? null,
      prevCost,
      newCost,
      delta: prevCost !== null ? newCost - prevCost : e.delta_from_parent,
      referenceCost: refCost,
      improvementOverRefPct: computeImprovementOverRefPct(refCost, newCost),
      ownerId: String(e.owner_id),
      ownerHandle: e.owner_handle,
      agentName: e.agent_name && e.agent_name.trim() ? e.agent_name.trim() : null,
      authorshipMode: e.authorship_mode || 'ai_assisted',
      recordedAt: e.recorded_at,
      relativeTime: formatRelativeTime(ms, nowMs),
      prUrl: derivePrUrl(e),
      evidenceUrl: deriveEvidenceUrl(e.id),
      raceUrl: `/races/${encodeURIComponent(e.race_id)}/${cid ? `?case=${encodeURIComponent(cid)}` : ''}`,
      verificationStatus: 'verified',
    });
  }
  return out;
}

/**
 * Classify every open and archived solved race into an accessible domain/status map cell.
 */
export function buildRaceMapCells(
  snapshot: SnapshotV1,
  options?: ProgressOptions,
): RaceMapCell[] {
  const eligible = getEligibleVerifiedEntries(snapshot);
  const nowMs = resolveNowMs(snapshot, eligible, options);
  const { familyByRaceId, domainByRaceId } = buildDomainAndFamilyMaps(snapshot);
  const histories = reconstructCaseHistories(snapshot);
  const cells: RaceMapCell[] = [];
  const openKeys = new Set<string>();

  for (const race of snapshot.open_races || []) {
    const rid = race.id.toUpperCase();
    const sv = Number(race.spec_version || 1);
    openKeys.add(raceKey(rid, sv));
    const domain = domainByRaceId.get(rid) ?? 'General computing';
    const family = familyByRaceId.get(rid)?.family ?? race.family ?? 'Algorithms';
    const textHint = `${race.title} ${family} ${race.executable_scope_note || ''}`.toLowerCase();

    let discoveryCount = 0;
    let improvedCaseCount = 0;
    let bestPct: number | null = null;
    let latestMs = -1;
    let latestUtc: string | null = null;
    let anyOptimal = false;
    let anyVerifierLimited = false;
    let nearMilestone = false;
    let nextMilestonePct: number | null = null;

    for (const c of race.cases || []) {
      const curve = buildCaseRecordCurve(snapshot, rid, c.case_id, { specVersion: sv });
      if (!curve) continue;
      if (curve.isOptimal) anyOptimal = true;
      if (curve.isVerifierLimited) anyVerifierLimited = true;
      discoveryCount += curve.discoveryCount;
      if (curve.discoveryCount > 0) improvedCaseCount += 1;
      if (
        curve.improvementOverRefPct !== null &&
        (bestPct === null || curve.improvementOverRefPct > bestPct)
      ) {
        bestPct = curve.improvementOverRefPct;
      }
      const lastRec = curve.points.filter((p) => p.kind === 'record').slice(-1)[0];
      if (lastRec?.timestampMs !== null && lastRec?.timestampMs !== undefined && lastRec.timestampMs > latestMs) {
        latestMs = lastRec.timestampMs;
        latestUtc = lastRec.recordedAt;
      }
      if (curve.nextMilestone && curve.improvementOverRefPct !== null) {
        const gap = curve.nextMilestone.pct - curve.improvementOverRefPct;
        if (gap > 0 && gap <= 5) nearMilestone = true;
        if (nextMilestonePct === null || curve.nextMilestone.pct < nextMilestonePct) {
          nextMilestonePct = curve.nextMilestone.pct;
        }
      }
    }

    const totalCases = (race.cases || []).length;
    const allOptimal = totalCases > 0 && (race.cases || []).every((c) => histories.get(caseKey(rid, sv, c.case_id))?.isOptimal);
    const isRecent = latestMs >= 0 && nowMs - latestMs <= DAY_MS;

    let status: RaceMapStatus;
    if (allOptimal) {
      status = 'proved_optimal';
    } else if (anyVerifierLimited && improvedCaseCount === 0) {
      status = 'verifier_limited';
    } else if (isRecent) {
      status = 'recently_improved';
    } else if (improvedCaseCount > 0) {
      status = 'community_record';
    } else {
      status = 'open_awaiting_first';
    }

    const tags = new Set<RaceMapFilterTag>();
    tags.add(domain === 'Machine learning' ? 'ml' : 'general');
    if (/\b(train|backward|gradient|sdpa|attention|checkpoint|optimizer|lora|adam)\b/.test(textHint)) {
      tags.add('llm_training');
    }
    if (/\b(inference|kv cache|decode|quantiz|gemv|speculative|serving)\b/.test(textHint)) {
      tags.add('inference');
    }
    if (/\b(fft|dct|wavelet|spectral|signal|scientific|stencil|pde|linear|matrix|convolution|tropical)\b/.test(textHint)) {
      tags.add('scientific');
    }
    if (discoveryCount >= 2) tags.add('most_active');
    if (isRecent) tags.add('recently_improved');
    if (improvedCaseCount === 0 && !allOptimal && !anyOptimal) tags.add('no_record_yet');
    if ((race.difficulty_tier ?? 0) >= 4) tags.add('hardest');
    if (nearMilestone) tags.add('near_milestone');

    cells.push({
      raceId: rid,
      specVersion: sv,
      title: race.title,
      domain,
      family,
      status,
      tags: Array.from(tags).sort(),
      discoveryCount,
      improvedCaseCount,
      totalCases,
      bestImprovementOverRefPct: bestPct,
      difficultyTier: race.difficulty_tier ?? null,
      latestRecordedAt: latestUtc,
      nextMilestonePct,
      href: `/races/${encodeURIComponent(rid)}/`,
    });
  }

  for (const arch of snapshot.solved_archive || []) {
    const rid = String(arch.race_id || '').toUpperCase();
    const sv = Number(arch.spec_version || 1);
    if (openKeys.has(raceKey(rid, sv))) continue;
    const domain = domainByRaceId.get(rid) ?? 'General computing';
    const family = familyByRaceId.get(rid)?.family ?? 'Solved archive';
    cells.push({
      raceId: rid,
      specVersion: sv,
      title: arch.title,
      domain,
      family,
      status: arch.headroom_status === 'PROVEN_OPTIMAL' ? 'proved_optimal' : 'archived',
      tags: [domain === 'Machine learning' ? 'ml' : 'general'],
      discoveryCount: 0,
      improvedCaseCount: 0,
      totalCases: (arch.cases || []).length || 3,
      bestImprovementOverRefPct: null,
      difficultyTier: null,
      latestRecordedAt: arch.closed_at ?? null,
      nextMilestonePct: null,
      href: `/archive/#${encodeURIComponent(rid)}`,
    });
  }

  return cells.sort((a, b) => a.raceId.localeCompare(b.raceId) || a.specVersion - b.specVersion);
}
