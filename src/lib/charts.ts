// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import type {
  ApprovedRace,
  EvidenceEntry,
  GpuTimingResult,
  LowerBoundStatus,
  RaceLifecycleState,
  SnapshotV1,
} from '../types/snapshot';
import { escapeCsvCell } from './escape';
import type { N03Milestone } from './n03Solver';
import { computeProgressPct } from './scoring';

export { computeProgressPct };

/**
 * Exact optimality gap: Gap = (upper - lower) / upper * 100%.
 * Handles zero-cost optimum (upper === 0 && lower === 0 -> 0) and missing bounds (-> null).
 * Never fabricates percentages when either frontier is unknown or invalid.
 */
export function computeOptimalityGapPct(
  upper: number | null | undefined,
  lower: number | null | undefined,
): number | null {
  if (
    typeof upper !== 'number' ||
    !Number.isFinite(upper) ||
    typeof lower !== 'number' ||
    !Number.isFinite(lower)
  ) {
    return null;
  }
  if (upper === 0 && lower === 0) return 0;
  if (upper <= 0) return null;
  if (lower > upper) return null;
  return Math.max(0, ((upper - lower) * 100) / upper);
}

export interface ScaleFn {
  (value: number): number;
}

export function buildLogScaleX(
  minVal: number,
  maxVal: number,
  left: number,
  right: number,
): ScaleFn {
  const safeMin = Math.max(1e-9, minVal);
  const safeMax = Math.max(safeMin * 1.0001, maxVal);
  const logMin = Math.log(safeMin);
  const span = Math.log(safeMax) - logMin;
  return (value: number) => {
    const clamped = Math.min(safeMax, Math.max(safeMin, value));
    return left + ((Math.log(clamped) - logMin) / span) * (right - left);
  };
}

export function buildLinearScale(
  minVal: number,
  maxVal: number,
  outStart: number,
  outEnd: number,
): ScaleFn {
  const span = maxVal - minVal || 1;
  return (value: number) => outStart + ((value - minVal) / span) * (outEnd - outStart);
}

export interface StaircasePoint {
  x: number;
  y: number;
}

export interface StaircasePaths {
  linePath: string;
  areaPath: string;
}

/**
 * Generates SVG staircase line and area paths from ordered (x, y) points already in SVG coordinates.
 */
export function buildStaircasePath(
  points: readonly StaircasePoint[],
  startX: number,
  endX: number,
  baselineY: number,
): StaircasePaths {
  if (points.length === 0) {
    const flat = `M${fmtCoord(startX)} ${fmtCoord(baselineY)}H${fmtCoord(endX)}`;
    return { linePath: flat, areaPath: `${flat}V${fmtCoord(baselineY)}H${fmtCoord(startX)}Z` };
  }
  let line = `M${fmtCoord(startX)} ${fmtCoord(baselineY)}`;
  for (const pt of points) {
    line += `H${fmtCoord(pt.x)}V${fmtCoord(pt.y)}`;
  }
  line += `H${fmtCoord(endX)}`;
  const area = `${line}V${fmtCoord(baselineY)}H${fmtCoord(startX)}Z`;
  return { linePath: line, areaPath: area };
}

function fmtCoord(n: number): string {
  return Number.isFinite(n) ? n.toFixed(2).replace(/\.00$/, '') : '0';
}

/**
 * Splits a sequence into contiguous line segments whenever shouldBreak returns true
 * between adjacent items (e.g. missing run, failed check, or changed card/precision/software setup).
 */
export function buildBrokenSeriesSegments<T>(
  items: readonly T[],
  shouldBreak: (prev: T, curr: T) => boolean,
): T[][] {
  const segments: T[][] = [];
  let current: T[] = [];
  for (const item of items) {
    const prev = current[current.length - 1];
    if (prev !== undefined && shouldBreak(prev, item)) {
      if (current.length > 0) segments.push(current);
      current = [item];
    } else {
      current.push(item);
    }
  }
  if (current.length > 0) segments.push(current);
  return segments;
}

export interface N03PlotTick {
  value: number;
  x: number;
  label: string;
}

export interface N03PlotGridLine {
  saved: number;
  y: number;
}

export interface N03PlotDot {
  trial: number;
  cost: number;
  saved: number;
  x: number;
  y: number;
  isHighlight: boolean;
  label: string | null;
  labelColor: string;
  labelY: number;
}

export interface N03PlotGeometry {
  width: number;
  height: number;
  plotHeight: number;
  left: number;
  right: number;
  isCompact: boolean;
  fontSize: number;
  gridLines: N03PlotGridLine[];
  xTicks: N03PlotTick[];
  linePath: string;
  areaPath: string;
  dots: N03PlotDot[];
  highlightSegment: { x: number; yFrom: number; yTo: number; label: string; labelX: number; labelY: number } | null;
}

/**
 * Computes pure SVG geometry for the N03 40,320-order staircase plot.
 * Highlights only the 7 -> 9 saved jump at order 1,235 in vermilion (#CF2936).
 */
export function buildN03SearchPlotGeometry(
  milestones: readonly N03Milestone[],
  upToIndex: number,
  rawWidth: number,
  isReplaying: boolean,
): N03PlotGeometry {
  const width = Math.max(260, Number.isFinite(rawWidth) ? rawWidth : 460);
  const isCompact = width < 435;
  const plotHeight = isCompact ? 145 : 158;
  const height = plotHeight + 60;
  const left = isCompact ? 30 : 48;
  const right = width - (isCompact ? 22 : 31);
  const fontSize = isCompact ? 10 : 13;

  const xScale = buildLogScaleX(1, 40320, left, right);
  const yScale = (saved: number) => plotHeight * (1 - saved / 10);

  const gridLines: N03PlotGridLine[] = [];
  for (let saved = 0; saved <= 10; saved += 2) {
    gridLines.push({ saved, y: yScale(saved) });
  }

  const tickValues = isCompact ? [1, 10, 100, 1000, 40320] : [1, 10, 100, 1000, 10000, 40320];
  const xTicks: N03PlotTick[] = tickValues.map((value) => ({
    value,
    x: xScale(value),
    label: value.toLocaleString('en-US'),
  }));

  const safeEndIdx = Math.max(0, Math.min(milestones.length - 1, upToIndex));
  const visible = milestones.slice(0, safeEndIdx + 1);
  const lastVisible = visible[visible.length - 1];
  const endX = isReplaying && lastVisible ? xScale(lastVisible.trial) : right;

  const stairPoints = visible.map((m) => ({
    x: xScale(m.trial),
    y: yScale(m.saved),
  }));
  const { linePath, areaPath } = buildStaircasePath(stairPoints, left, endX, plotHeight);

  const dots: N03PlotDot[] = visible.map((m) => {
    const isHighlight = m.trial === 1235;
    let label: string | null = null;
    let labelColor = '#304BFF';
    let labelY = yScale(m.saved) - 11;
    if (!isCompact && m.trial === 61) {
      label = `${m.saved} saved`;
    } else if (isHighlight) {
      label = `${m.saved} saved`;
      labelColor = '#CF2936';
      labelY = yScale(m.saved) + 4;
    }
    return {
      trial: m.trial,
      cost: m.cost,
      saved: m.saved,
      x: xScale(m.trial),
      y: yScale(m.saved),
      isHighlight,
      label,
      labelColor,
      labelY,
    };
  });

  const best = visible.find((m) => m.trial === 1235);
  const highlightSegment = best
    ? {
        x: xScale(best.trial),
        yFrom: yScale(7),
        yTo: yScale(9),
        label: '9 saved',
        labelX: xScale(best.trial) - 11,
        labelY: yScale(9) + 4,
      }
    : null;

  return {
    width,
    height,
    plotHeight,
    left,
    right,
    isCompact,
    fontSize,
    gridLines,
    xTicks,
    linePath,
    areaPath,
    dots,
    highlightSegment,
  };
}

export interface DualChartFilters {
  device?: string;
  precision?: string;
  mode?: 'speedup' | 'latency';
}

export interface WorkSeriesPoint {
  entry: EvidenceEntry;
  timestampMs: number;
  cost: number;
  baselineCost: number;
  progressPct: number;
  isRecordStep: boolean;
}

export interface GpuSeriesPoint {
  timing: GpuTimingResult;
  entry: EvidenceEntry | null;
  timestampMs: number;
  value: number | null;
  ciLow: number | null;
  ciHigh: number | null;
  isProvisional: boolean;
  isReproduced: boolean;
  isRegression: boolean;
  isFailed: boolean;
  setupKey: string;
}

export interface DualChartData {
  race: ApprovedRace | null;
  showWorkChart: boolean;
  workPoints: WorkSeriesPoint[];
  lowerPoints: WorkSeriesPoint[];
  upperFrontierCost: number | null;
  lowerBoundCost: number | null;
  lowerBoundStatus: LowerBoundStatus;
  optimalityGapPct: number | null;
  lifecycleState: RaceLifecycleState;
  isOptimal: boolean;
  gpuPoints: GpuSeriesPoint[];
  gpuSegments: GpuSeriesPoint[][];
  minTimeMs: number;
  maxTimeMs: number;
  devices: string[];
  precisions: string[];
  timelineIds: string[];
}

function timingSetupKey(t: GpuTimingResult): string {
  const sw = Object.keys(t.software_versions ?? {})
    .sort()
    .map((k) => `${k}=${t.software_versions[k] ?? ''}`)
    .join(';');
  return [t.race_id, `v${t.spec_version}`, t.device, t.precision, t.driver, t.cache_policy, sw].join('|');
}

/**
 * Extracts matched, non-pooled work and GPU speed series for a single race + spec version.
 * Excludes withdrawn/suspended/rejected entries from the active record staircase,
 * suppresses work savings on timing-only races, and breaks GPU trend lines whenever
 * a run fails, is missing a ratio, or changes device/precision/driver/software setup.
 */
export function buildDualChartSeries(
  snapshot: SnapshotV1,
  raceId: string,
  filters: DualChartFilters = {},
): DualChartData {
  const race = snapshot.open_races.find((r) => r.id === raceId) ?? null;
  const specVersion = race?.spec_version ?? null;
  const showWorkChart = Boolean(race && race.record_enabled && race.status !== 'timing_only');

  const raceEntries = snapshot.entries
    .filter((e) => e.race_id === raceId && (specVersion === null || e.spec_version === specVersion))
    .sort((a, b) => Date.parse(a.recorded_at) - Date.parse(b.recorded_at));

  const workPoints: WorkSeriesPoint[] = [];
  const lowerPoints: WorkSeriesPoint[] = [];
  let upperFrontierCost: number | null =
    race?.aggregate_incumbent_cost ?? race?.baseline_cost ?? null;
  let lowerBoundCost: number | null =
    typeof race?.lower_bound === 'number' && Number.isFinite(race.lower_bound)
      ? race.lower_bound
      : null;

  if (showWorkChart && race && race.baseline_cost !== null && race.baseline_cost > 0) {
    const caseBaselines = race.case_baselines && Object.keys(race.case_baselines).length > 0
      ? race.case_baselines
      : null;
    const caseRefs = race.case_reference_incumbents ?? {};
    const aggBaseline = caseBaselines
      ? Object.values(caseBaselines).reduce((acc, v) => acc + v, 0)
      : race.baseline_cost;
    const bestByCase = new Map<string, number>();
    if (caseBaselines) {
      for (const [cid, cbase] of Object.entries(caseBaselines)) {
        const refCost = caseRefs[cid];
        bestByCase.set(cid, typeof refCost === 'number' && refCost > 0 ? Math.min(cbase, refCost) : cbase);
      }
      upperFrontierCost = Array.from(bestByCase.values()).reduce((acc, v) => acc + v, 0);
    }
    let incumbent = race.baseline_cost;
    let bestLower = -Infinity;
    for (const entry of raceEntries) {
      if (
        entry.status === 'withdrawn' ||
        entry.status === 'suspended' ||
        entry.status === 'rejected' ||
        entry.status === 'failed_check' ||
        entry.work_cost === null
      ) {
        continue;
      }
      if (entry.entry_kind === 'lower_bound') {
        if (entry.work_cost > bestLower) {
          bestLower = entry.work_cost;
          lowerBoundCost = entry.work_cost;
          const lbBase = entry.case_baseline_cost ?? race.baseline_cost;
          lowerPoints.push({
            entry,
            timestampMs: Date.parse(entry.recorded_at),
            cost: entry.work_cost,
            baselineCost: lbBase,
            progressPct: computeProgressPct(entry.work_cost, lbBase),
            isRecordStep: true,
          });
        }
        continue;
      }
      if (entry.decision !== 'accepted_record') {
        continue;
      }
      if (entry.case_id && entry.all_cases_present === false) {
        // Never compare a single-case cost against aggregate race.baseline_cost!
        if (caseBaselines && entry.case_id in caseBaselines) {
          const prevCaseBest = bestByCase.get(entry.case_id) ?? caseBaselines[entry.case_id]!;
          if (entry.work_cost < prevCaseBest) {
            bestByCase.set(entry.case_id, entry.work_cost);
            const aggCost = Array.from(bestByCase.values()).reduce((acc, v) => acc + v, 0);
            upperFrontierCost = aggCost;
            workPoints.push({
              entry,
              timestampMs: Date.parse(entry.recorded_at),
              cost: aggCost,
              baselineCost: aggBaseline,
              progressPct: computeProgressPct(aggCost, aggBaseline),
              isRecordStep: true,
            });
          }
        } else if (entry.case_baseline_cost != null && entry.case_baseline_cost > 0) {
          workPoints.push({
            entry,
            timestampMs: Date.parse(entry.recorded_at),
            cost: entry.work_cost,
            baselineCost: entry.case_baseline_cost,
            progressPct:
              entry.savings_pct !== null
                ? entry.savings_pct
                : computeProgressPct(entry.work_cost, entry.case_baseline_cost),
            isRecordStep: true,
          });
        }
        continue;
      }
      if (entry.work_cost < incumbent) {
        incumbent = entry.work_cost;
        upperFrontierCost = entry.work_cost;
        workPoints.push({
          entry,
          timestampMs: Date.parse(entry.recorded_at),
          cost: entry.work_cost,
          baselineCost: race.baseline_cost,
          progressPct: computeProgressPct(entry.work_cost, race.baseline_cost),
          isRecordStep: true,
        });
      }
    }
  }

  const allRaceTimings = snapshot.gpu_timings
    .filter((t) => t.race_id === raceId && (specVersion === null || t.spec_version === specVersion))
    .sort((a, b) => Date.parse(a.measured_at) - Date.parse(b.measured_at));

  const devices = Array.from(new Set(allRaceTimings.map((t) => t.device))).sort();
  const precisions = Array.from(new Set(allRaceTimings.map((t) => t.precision))).sort();

  const filteredTimings = allRaceTimings.filter((t) => {
    if (filters.device && filters.device !== 'all' && t.device !== filters.device) return false;
    if (filters.precision && filters.precision !== 'all' && t.precision !== filters.precision) {
      return false;
    }
    return true;
  });

  const entryById = new Map(raceEntries.map((e) => [e.id, e]));
  const mode = filters.mode ?? 'speedup';

  const gpuPoints: GpuSeriesPoint[] = filteredTimings.map((timing) => {
    const entry = entryById.get(timing.entry_id) ?? null;
    const isFailed = !timing.checks_passed || timing.operator_status === 'failed';
    const isWithdrawn = entry?.status === 'withdrawn' || entry?.status === 'suspended';
    let value: number | null = null;
    let ciLow: number | null = null;
    let ciHigh: number | null = null;

    if (!isFailed && !isWithdrawn) {
      if (mode === 'latency') {
        value = timing.total_ms;
      } else {
        value = timing.median_ratio;
        ciLow = timing.ci95_low;
        ciHigh = timing.ci95_high;
      }
    }

    return {
      timing,
      entry,
      timestampMs: Date.parse(timing.measured_at),
      value,
      ciLow,
      ciHigh,
      isProvisional: timing.operator_status === 'provisional',
      isReproduced: timing.operator_status === 'reproduced',
      isRegression:
        !isFailed &&
        (timing.is_regression ||
          (timing.median_ratio !== null && timing.median_ratio < 1)),
      isFailed: isFailed || isWithdrawn,
      setupKey: timingSetupKey(timing),
    };
  });

  const gpuSegments = buildBrokenSeriesSegments(
    gpuPoints,
    (prev, curr) =>
      prev.value === null ||
      curr.value === null ||
      prev.isFailed ||
      curr.isFailed ||
      prev.setupKey !== curr.setupKey,
  ).filter((seg) => seg.every((p) => p.value !== null && !p.isFailed));

  const timestamps = [
    ...workPoints.map((p) => p.timestampMs),
    ...lowerPoints.map((p) => p.timestampMs),
    ...gpuPoints.map((p) => p.timestampMs),
  ].filter((n) => Number.isFinite(n));

  const minTimeMs = timestamps.length > 0 ? Math.min(...timestamps) : 0;
  const maxTimeMs = timestamps.length > 0 ? Math.max(...timestamps) : minTimeMs + 1;

  const timelineItems = [
    ...workPoints.map((p) => ({ id: p.entry.id, t: p.timestampMs })),
    ...lowerPoints.map((p) => ({ id: p.entry.id, t: p.timestampMs })),
    ...gpuPoints.map((p) => ({ id: p.entry?.id ?? p.timing.entry_id, t: p.timestampMs })),
  ].sort((a, b) => a.t - b.t);
  const timelineIds = Array.from(new Set(timelineItems.map((i) => i.id)));

  const isContradiction =
    upperFrontierCost !== null && lowerBoundCost !== null && lowerBoundCost > upperFrontierCost;
  const lifecycleState: RaceLifecycleState = isContradiction
    ? 'quarantined'
    : race?.lifecycle_state ??
      (race?.status === 'open' ? 'open' : 'draft');
  const lowerBoundStatus: LowerBoundStatus = isContradiction
    ? 'quarantined'
    : race?.lower_bound_status ??
      (lowerBoundCost !== null ? 'proved' : 'unknown');
  const optimalityGapPct = isContradiction
    ? null
    : race?.optimality_gap_pct !== undefined && race.optimality_gap_pct !== null
      ? race.optimality_gap_pct
      : computeOptimalityGapPct(upperFrontierCost, lowerBoundCost);
  const isOptimal =
    !isContradiction &&
    lifecycleState !== 'quarantined' &&
    upperFrontierCost !== null &&
    lowerBoundCost !== null &&
    upperFrontierCost === lowerBoundCost;

  return {
    race,
    showWorkChart,
    workPoints,
    lowerPoints,
    upperFrontierCost,
    lowerBoundCost,
    lowerBoundStatus,
    optimalityGapPct,
    lifecycleState,
    isOptimal,
    gpuPoints,
    gpuSegments,
    minTimeMs,
    maxTimeMs,
    devices,
    precisions,
    timelineIds,
  };
}

/**
 * Generates an RFC 4180 CSV export of GPU timings with formula-injection neutralization.
 */
export function buildTimingCsv(timings: readonly GpuTimingResult[]): string {
  const header = [
    'timing_id',
    'entry_id',
    'race_id',
    'spec_version',
    'device',
    'precision',
    'operator_status',
    'checks_passed',
    'median_ratio',
    'ci95_low',
    'ci95_high',
    'forward_ms',
    'backward_ms',
    'total_ms',
    'baseline_total_ms',
    'peak_memory_mb',
    'is_regression',
    'is_equal_work',
    'measured_at',
  ];
  const rows = [header.join(',')];
  for (const t of timings) {
    rows.push(
      [
        t.id,
        t.entry_id,
        t.race_id,
        t.spec_version,
        t.device,
        t.precision,
        t.operator_status,
        t.checks_passed,
        t.median_ratio ?? '',
        t.ci95_low ?? '',
        t.ci95_high ?? '',
        t.forward_ms ?? '',
        t.backward_ms ?? '',
        t.total_ms ?? '',
        t.baseline_total_ms ?? '',
        t.peak_memory_mb ?? '',
        t.is_regression,
        t.is_equal_work,
        t.measured_at,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }
  return rows.join('\n');
}
