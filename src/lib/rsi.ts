// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import type { OptimiserLevel, RsiAlphaRace } from '../types/snapshot';

export const BOOTSTRAP_INCUMBENT_ID = 'opt_metropolis_v1';

export const CANONICAL_RSI_LEVELS: OptimiserLevel[] = [
  {
    level: 0,
    name: 'Implementation',
    artifact_kind: 'schedule / .sbean cbean',
    record_rule: 'Empirical timing only (T0-T3); never earns a formal work record.',
  },
  {
    level: 1,
    name: 'Algorithm',
    artifact_kind: '.sbean bean/cbean or bounded JSON plan',
    record_rule: 'Formally proved strict reduction via pinned Lean kernel earns a record.',
  },
  {
    level: 2,
    name: 'Optimiser (RSI@home)',
    artifact_kind: '.sbean v2 (#@kind opt)',
    record_rule: 'Separate empirical NAUC tracks (eval-count vs wall-clock); never conflated with Level 1 records.',
  },
];

export const CANONICAL_RSI_RACES: RsiAlphaRace[] = [
  {
    race_id: 'OPT-01',
    spec_version: 1,
    title: 'Continuous black-box optimization',
    category: 'continuous',
    space_types: ['continuous'],
    description: 'Shifted/rotated non-convex continuous functions under equal evaluation budgets.',
    cost_metric: 'NAUC (eval-count & wall-clock)',
    tracks: ['eval_count', 'wall_clock'],
    is_proxy: false,
    status: 'alpha_open',
  },
  {
    race_id: 'OPT-02',
    spec_version: 1,
    title: 'Discrete, permutation, and combinatorial optimization',
    category: 'discrete',
    space_types: ['permutation', 'discrete'],
    description: 'Split-disjoint N03-style LRU cache ordering, scheduling, bin packing, and graph coloring.',
    cost_metric: 'NAUC (eval-count & wall-clock)',
    tracks: ['eval_count', 'wall_clock'],
    is_proxy: false,
    status: 'alpha_open',
  },
  {
    race_id: 'OPT-03',
    spec_version: 1,
    title: 'Algorithm and program optimization',
    category: 'program',
    space_types: ['program'],
    description: 'Split-disjoint M03-style ternary GEMV DAGs and shared-pair linear CSE.',
    cost_metric: 'NAUC (eval-count & wall-clock)',
    tracks: ['eval_count', 'wall_clock'],
    is_proxy: false,
    status: 'alpha_open',
  },
  {
    race_id: 'OPT-04',
    spec_version: 1,
    title: 'ML scheduling and data movement (CPU analytical proxy)',
    category: 'gpu_schedule_proxy',
    space_types: ['discrete'],
    description: 'Analytical tile/HBM cost proxy only -- never real GPU wall-clock timing.',
    cost_metric: 'NAUC (analytical proxy only)',
    tracks: ['eval_count', 'wall_clock'],
    is_proxy: true,
    status: 'alpha_open',
  },
  {
    race_id: 'OPT-05',
    spec_version: 1,
    title: 'Meta-optimization of optimizers',
    category: 'meta',
    space_types: ['program'],
    description: 'Bounded .sbean v2 (#@kind opt) search over paired inner benchmarks with nested eval accounting.',
    cost_metric: '1.0 - paired_inner_mean_nauc',
    tracks: ['eval_count', 'wall_clock'],
    is_proxy: false,
    status: 'alpha_open',
  },
];

export function stripLegacyOptimiserBranding(text: string): string {
  return text
    .replace(/\.obean\s+v1\s*\(\s*MetaBean\s+profile\s*\)/gi, '.sbean v2 (#@kind opt)')
    .replace(/MetaBean\s+profile/gi, 'Safe Bean v2 (#@kind opt) profile')
    .replace(/\bMetaBean\b/gi, 'Bean');
}

export function resolveRsiLevels(rawLevels: unknown): OptimiserLevel[] {
  if (!Array.isArray(rawLevels) || rawLevels.length === 0) {
    return CANONICAL_RSI_LEVELS;
  }
  return rawLevels.map((entry) => {
    const lvl = (entry ?? {}) as Record<string, unknown>;
    const levelNum = Number(lvl['level'] ?? 0);
    const rawName = typeof lvl['name'] === 'string' ? lvl['name'] : `Level ${levelNum}`;
    const rawArtifact = typeof lvl['artifact_kind'] === 'string' ? lvl['artifact_kind'] : '';
    const rawRule = typeof lvl['record_rule'] === 'string' ? lvl['record_rule'] : '';
    if (levelNum === 2) {
      return {
        level: 2,
        name: rawName === 'Optimiser' ? 'Optimiser (RSI@home)' : stripLegacyOptimiserBranding(rawName),
        artifact_kind: /metabean|\.obean/i.test(rawArtifact) || !rawArtifact
          ? '.sbean v2 (#@kind opt)'
          : stripLegacyOptimiserBranding(rawArtifact),
        record_rule: stripLegacyOptimiserBranding(rawRule || (CANONICAL_RSI_LEVELS[2]?.record_rule ?? '')),
      };
    }
    return {
      level: levelNum,
      name: stripLegacyOptimiserBranding(rawName),
      artifact_kind: stripLegacyOptimiserBranding(rawArtifact),
      record_rule: stripLegacyOptimiserBranding(rawRule),
    };
  });
}

export function resolveRsiRaces(rawRaces: unknown): RsiAlphaRace[] {
  if (!Array.isArray(rawRaces) || rawRaces.length === 0) {
    return CANONICAL_RSI_RACES;
  }
  return rawRaces as RsiAlphaRace[];
}

export function isConfirmedRecord(rec: Record<string, unknown> | null | undefined): boolean {
  if (!rec) return false;
  return rec['advances_incumbent'] === true && String(rec['classification'] ?? '') === 'confirmed_improvement';
}

export interface ReproductionBadge {
  state: 'reproduced' | 'pending' | 'baseline' | 'unverified';
  label: string;
  count: number;
  badgeClass: string;
  symbol: string;
}

export function getReproductionStatus(
  rec: Record<string, unknown> | null | undefined,
  opts: { isBaseline?: boolean } = {},
): ReproductionBadge {
  if (opts.isBaseline) {
    return {
      state: 'baseline',
      label: 'Bootstrap seed',
      count: 0,
      badgeClass: 'badge-draft',
      symbol: '○',
    };
  }
  if (!rec) {
    return {
      state: 'unverified',
      label: 'Pending reproduction',
      count: 0,
      badgeClass: 'badge-draft',
      symbol: '○',
    };
  }
  const rawCount = rec['independent_reproduction_count'];
  const reproList = rec['independent_reproductions'];
  const count =
    typeof rawCount === 'number' && Number.isFinite(rawCount) && rawCount > 0
      ? Math.floor(rawCount)
      : Array.isArray(reproList)
        ? reproList.length
        : 0;
  if (count > 0) {
    return {
      state: 'reproduced',
      label: `Reproduced (${count})`,
      count,
      badgeClass: 'badge-open',
      symbol: '✓',
    };
  }
  const rawStatus = String(rec['reproduction_status'] ?? '').toLowerCase();
  if (rawStatus === 'reproduced' || rawStatus === 'independently_reproduced') {
    return {
      state: 'reproduced',
      label: 'Independently reproduced',
      count: 1,
      badgeClass: 'badge-open',
      symbol: '✓',
    };
  }
  if (rawStatus === 'disputed' || rawStatus === 'failed') {
    return {
      state: 'unverified',
      label: 'Reproduction disputed',
      count: 0,
      badgeClass: 'badge-retired',
      symbol: '!',
    };
  }
  return {
    state: 'pending',
    label: 'Pending reproduction',
    count: 0,
    badgeClass: 'badge-draft',
    symbol: '○',
  };
}

export interface ChampionRow {
  race: RsiAlphaRace;
  isBootstrap: boolean;
  championId: string;
  generation: number;
  classification: string;
  incumbentCompared: string;
  incumbentMeanNauc: number | null;
  meanNauc: number | null;
  deltaVsIncumbent: number | null;
  pairedDeltaCi95: [number, number] | null;
  pairedDeltaCi98: [number, number] | null;
  pValue: number | null;
  evalsConsumed: number | null;
  ownerHandle: string | null;
  agentName: string | null;
  prNumber: number | null;
  recordedAt: string | null;
  reproduction: ReproductionBadge;
}

function asFiniteNumber(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function asCiTuple(v: unknown): [number, number] | null {
  if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'number' && typeof v[1] === 'number') {
    return [v[0], v[1]];
  }
  return null;
}

export function resolveChampions(
  data: Record<string, unknown>,
  races: RsiAlphaRace[],
): ChampionRow[] {
  const confirmedIncumbents =
    (data['confirmed_incumbents'] as Record<string, Record<string, unknown>> | undefined) ?? {};
  const allDiscoveries = Array.isArray(data['discoveries'])
    ? (data['discoveries'] as Record<string, unknown>[])
    : [];
  const confirmedList = Array.isArray(data['confirmed_records'])
    ? (data['confirmed_records'] as Record<string, unknown>[])
    : allDiscoveries.filter(isConfirmedRecord);

  return races.map((race) => {
    const direct = confirmedIncumbents[race.race_id];
    let winner: Record<string, unknown> | null = direct && isConfirmedRecord(direct) ? direct : null;
    if (!winner) {
      const matching = confirmedList.filter(
        (d) => isConfirmedRecord(d) && String(d['race_id'] ?? '') === race.race_id,
      );
      if (matching.length > 0) {
        winner = matching.reduce((best, cur) =>
          Number(cur['generation'] ?? 0) >= Number(best['generation'] ?? 0) ? cur : best,
        );
      }
    }

    if (!winner) {
      return {
        race,
        isBootstrap: true,
        championId: BOOTSTRAP_INCUMBENT_ID,
        generation: 0,
        classification: 'bootstrap_baseline',
        incumbentCompared: BOOTSTRAP_INCUMBENT_ID,
        incumbentMeanNauc: null,
        meanNauc: null,
        deltaVsIncumbent: null,
        pairedDeltaCi95: null,
        pairedDeltaCi98: null,
        pValue: null,
        evalsConsumed: null,
        ownerHandle: null,
        agentName: null,
        prNumber: null,
        recordedAt: null,
        reproduction: getReproductionStatus(null, { isBaseline: true }),
      };
    }

    return {
      race,
      isBootstrap: false,
      championId: String(winner['optimiser_id'] ?? BOOTSTRAP_INCUMBENT_ID),
      generation: typeof winner['generation'] === 'number' ? winner['generation'] : 1,
      classification: 'confirmed_improvement',
      incumbentCompared: String(winner['incumbent_id'] ?? BOOTSTRAP_INCUMBENT_ID),
      incumbentMeanNauc: asFiniteNumber(winner['incumbent_mean_nauc']),
      meanNauc: asFiniteNumber(winner['mean_nauc']),
      deltaVsIncumbent: asFiniteNumber(winner['delta_vs_incumbent']),
      pairedDeltaCi95: asCiTuple(winner['paired_delta_ci95']),
      pairedDeltaCi98: asCiTuple(winner['paired_delta_ci98']),
      pValue: asFiniteNumber(winner['p_value_paired']),
      evalsConsumed: asFiniteNumber(winner['total_evals_consumed']),
      ownerHandle: typeof winner['owner_handle'] === 'string' ? winner['owner_handle'] : null,
      agentName: typeof winner['agent_name'] === 'string' ? winner['agent_name'] : null,
      prNumber: asFiniteNumber(winner['pr_number']),
      recordedAt: typeof winner['recorded_at'] === 'string' ? winner['recorded_at'] : null,
      reproduction: getReproductionStatus(winner),
    };
  });
}

export interface EfficiencyMilestoneRow {
  target: number;
  label: string;
  status: 'achieved' | 'not_yet_achieved' | 'unmeasured';
  statusLabel: string;
  badgeClass: string;
  symbol: string;
  measuredFactor: number | null;
  optimiserId: string | null;
  raceId: string | null;
  basis: string;
}

const EFFICIENCY_TARGETS = [2, 5, 10] as const;

export function resolveEfficiencyMilestones(data: Record<string, unknown>): EfficiencyMilestoneRow[] {
  const explicitRaw = Array.isArray(data['compute_efficiency_milestones'])
    ? (data['compute_efficiency_milestones'] as Record<string, unknown>[])
    : [];

  // Derive best measured factor strictly from confirmed records with explicit compute-efficiency ratios.
  // Never divide bounded [0, 1] NAUC values and never count archived/inconclusive runs.
  const allDiscoveries = Array.isArray(data['discoveries'])
    ? (data['discoveries'] as Record<string, unknown>[])
    : [];
  const confirmedList = (
    Array.isArray(data['confirmed_records'])
      ? (data['confirmed_records'] as Record<string, unknown>[])
      : allDiscoveries.filter(isConfirmedRecord)
  ).filter(isConfirmedRecord);

  let bestMeasured: {
    factor: number;
    optimiserId: string | null;
    raceId: string | null;
    basis: string;
  } | null = null;

  for (const rec of confirmedList) {
    const candidates: Array<{ key: string; basis: string }> = [
      { key: 'compute_efficiency_factor', basis: 'Confirmed matched-quality compute ratio' },
      { key: 'evals_speedup_vs_baseline', basis: 'Confirmed eval-budget speedup to target quality' },
      { key: 'compute_speedup_vs_baseline', basis: 'Confirmed wall-clock speedup on matched hardware' },
    ];
    for (const c of candidates) {
      const val = asFiniteNumber(rec[c.key]);
      if (val !== null && val > 0 && (!bestMeasured || val > bestMeasured.factor)) {
        bestMeasured = {
          factor: val,
          optimiserId: typeof rec['optimiser_id'] === 'string' ? rec['optimiser_id'] : null,
          raceId: typeof rec['race_id'] === 'string' ? rec['race_id'] : null,
          basis: c.basis,
        };
      }
    }
  }

  return EFFICIENCY_TARGETS.map((target) => {
    const label = `${target}x`;
    const explicit = explicitRaw.find((m) => Number(m['factor']) === target);
    if (explicit) {
      const mf = asFiniteNumber(explicit['measured_factor']);
      const rawStatus = String(explicit['status'] ?? '').toLowerCase();
      if (rawStatus === 'achieved' && mf !== null && mf >= target) {
        return {
          target,
          label,
          status: 'achieved',
          statusLabel: 'Achieved',
          badgeClass: 'badge-open',
          symbol: '✓',
          measuredFactor: mf,
          optimiserId: typeof explicit['optimiser_id'] === 'string' ? explicit['optimiser_id'] : null,
          raceId: typeof explicit['race_id'] === 'string' ? explicit['race_id'] : null,
          basis: typeof explicit['basis'] === 'string' ? explicit['basis'] : 'Verified snapshot milestone',
        };
      }
      if (rawStatus === 'not_yet_achieved' || (mf !== null && mf < target)) {
        return {
          target,
          label,
          status: 'not_yet_achieved',
          statusLabel: 'Not yet achieved',
          badgeClass: 'badge-timing',
          symbol: '○',
          measuredFactor: mf,
          optimiserId: typeof explicit['optimiser_id'] === 'string' ? explicit['optimiser_id'] : null,
          raceId: typeof explicit['race_id'] === 'string' ? explicit['race_id'] : null,
          basis:
            typeof explicit['basis'] === 'string'
              ? explicit['basis']
              : 'Measured confirmed ratio below target',
        };
      }
    }

    if (bestMeasured !== null) {
      const achieved = bestMeasured.factor >= target;
      return {
        target,
        label,
        status: achieved ? 'achieved' : 'not_yet_achieved',
        statusLabel: achieved ? 'Achieved' : 'Not yet achieved',
        badgeClass: achieved ? 'badge-open' : 'badge-timing',
        symbol: achieved ? '✓' : '○',
        measuredFactor: bestMeasured.factor,
        optimiserId: bestMeasured.optimiserId,
        raceId: bestMeasured.raceId,
        basis: bestMeasured.basis,
      };
    }

    return {
      target,
      label,
      status: 'unmeasured',
      statusLabel: 'Unmeasured',
      badgeClass: 'badge-draft',
      symbol: '—',
      measuredFactor: null,
      optimiserId: null,
      raceId: null,
      basis: 'Awaiting confirmed matched-quality compute-efficiency ratio',
    };
  });
}

export interface LineageNode {
  id: string;
  label: string;
  level: number;
  generation?: number;
  owner_handle?: string | null;
  agent_name?: string | null;
  classification?: string | null;
  advances_incumbent?: boolean;
  nauc?: number | null;
  independent_reproduction_count?: number;
  independent_reproductions?: unknown[];
  reproduction_status?: string | null;
}

export interface LineageEdge {
  from: string;
  to: string;
  relation: string;
}

export interface LineageTreeRow {
  node: LineageNode;
  depth: number;
  parentId: string | null;
  relation: string | null;
  statusLabel: string;
  badgeClass: string;
  symbol: string;
  reproduction: ReproductionBadge;
  incomingText: string;
}

export function buildLineageTree(nodes: LineageNode[], edges: LineageEdge[]): LineageTreeRow[] {
  if (nodes.length === 0) return [];
  const nodeMap = new Map<string, LineageNode>();
  for (const n of nodes) nodeMap.set(n.id, n);

  const childrenMap = new Map<string, Array<{ to: string; relation: string }>>();
  const incomingMap = new Map<string, LineageEdge[]>();
  const hasKnownParent = new Set<string>();

  for (const e of edges) {
    const inc = incomingMap.get(e.to) ?? [];
    inc.push(e);
    incomingMap.set(e.to, inc);
    if (nodeMap.has(e.from) && nodeMap.has(e.to) && e.from !== e.to) {
      const ch = childrenMap.get(e.from) ?? [];
      ch.push({ to: e.to, relation: e.relation });
      childrenMap.set(e.from, ch);
      hasKnownParent.add(e.to);
    }
  }

  const sortByGenId = (a: LineageNode, b: LineageNode) => {
    const gd = (a.generation ?? 0) - (b.generation ?? 0);
    return gd !== 0 ? gd : a.id.localeCompare(b.id);
  };

  const roots = nodes.filter((n) => !hasKnownParent.has(n.id)).sort(sortByGenId);
  const visited = new Set<string>();
  const out: LineageTreeRow[] = [];

  const classify = (n: LineageNode) => {
    if (n.advances_incumbent === true && n.classification === 'confirmed_improvement') {
      return { label: 'Confirmed', badgeClass: 'badge-open', symbol: '●' };
    }
    if (n.classification && n.classification !== 'confirmed_improvement') {
      return { label: 'Archived', badgeClass: 'badge-timing', symbol: '○' };
    }
    if (n.id === BOOTSTRAP_INCUMBENT_ID && (n.generation ?? 0) === 0) {
      return { label: 'Seed', badgeClass: 'badge-draft', symbol: '◆' };
    }
    return { label: 'Registered', badgeClass: 'badge-draft', symbol: '○' };
  };

  const visit = (node: LineageNode, depth: number, parentId: string | null, relation: string | null) => {
    if (visited.has(node.id)) return;
    visited.add(node.id);
    const inc = incomingMap.get(node.id) ?? [];
    const cls = classify(node);
    out.push({
      node,
      depth: Math.min(depth, 8),
      parentId,
      relation,
      statusLabel: cls.label,
      badgeClass: cls.badgeClass,
      symbol: cls.symbol,
      reproduction: getReproductionStatus(node as unknown as Record<string, unknown>, {
        isBaseline: node.id === BOOTSTRAP_INCUMBENT_ID && (node.generation ?? 0) === 0,
      }),
      incomingText:
        inc.length === 0
          ? 'Root seed'
          : inc.map((e) => `${e.from} (${e.relation.replace(/_/g, ' ')})`).join(', '),
    });
    const children = (childrenMap.get(node.id) ?? [])
      .map((c) => ({ ...c, child: nodeMap.get(c.to)! }))
      .sort((a, b) => sortByGenId(a.child, b.child));
    for (const c of children) {
      visit(c.child, depth + 1, node.id, c.relation);
    }
  };

  for (const r of roots) visit(r, 0, null, null);
  for (const n of nodes.slice().sort(sortByGenId)) {
    if (!visited.has(n.id)) visit(n, 0, null, null);
  }
  return out;
}

function asPlainObject(v: unknown): Record<string, unknown> | null {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
}

export interface TransferTaskRow {
  taskId: string;
  gen0Nauc: number | null;
  genFinalNauc: number | null;
  delta: number | null;
}

export interface TransferSummaryView {
  state: 'measured_reference' | 'unmeasured';
  gen0MeanNauc: number | null;
  genFinalMeanNauc: number | null;
  deltaMeanNauc: number | null;
  pairedDeltaCi95: [number, number] | null;
  pairedDeltaPairs: number | null;
  budgetEvals: number | null;
  tasks: TransferTaskRow[];
  note: string | null;
}

export function resolveTransferSummary(data: Record<string, unknown>): TransferSummaryView {
  const recSummary = asPlainObject(data['recursive_experiment_summary']);
  const raw =
    asPlainObject(recSummary?.['real_rtz_transfer']) ??
    asPlainObject(data['real_rtz_transfer']);

  if (!raw) {
    return {
      state: 'unmeasured',
      gen0MeanNauc: null,
      genFinalMeanNauc: null,
      deltaMeanNauc: null,
      pairedDeltaCi95: null,
      pairedDeltaPairs: null,
      budgetEvals: null,
      tasks: [],
      note: null,
    };
  }

  const gen0 = asFiniteNumber(raw['gen0_mean_nauc']);
  const genFinal = asFiniteNumber(raw['gen_final_mean_nauc']);
  const pairedDeltaObj = asPlainObject(raw['paired_delta']);
  const explicitDelta =
    asFiniteNumber(raw['delta_mean_nauc']) ??
    asFiniteNumber(pairedDeltaObj?.['mean_delta_nauc']);
  const delta =
    explicitDelta !== null
      ? explicitDelta
      : gen0 !== null && genFinal !== null
        ? genFinal - gen0
        : null;
  const ciLow = asFiniteNumber(pairedDeltaObj?.['ci95_low']);
  const ciHigh = asFiniteNumber(pairedDeltaObj?.['ci95_high']);
  const pairedDeltaCi95: [number, number] | null =
    ciLow !== null && ciHigh !== null ? [ciLow, ciHigh] : null;
  const pairedDeltaPairs = asFiniteNumber(pairedDeltaObj?.['n_pairs']);
  const budgetEvals = asFiniteNumber(raw['budget_evals']);
  const note = typeof raw['note'] === 'string' ? stripLegacyOptimiserBranding(raw['note']) : null;

  const tasks: TransferTaskRow[] = [];
  const perTaskGen0 = asPlainObject(raw['per_task_gen0']);
  const perTaskGenFinal = asPlainObject(raw['per_task_gen_final']);

  if (perTaskGen0 || perTaskGenFinal) {
    const taskKeys = Array.from(
      new Set([
        ...Object.keys(perTaskGen0 ?? {}),
        ...Object.keys(perTaskGenFinal ?? {}),
      ]),
    ).sort((a, b) => a.localeCompare(b));

    for (const taskId of taskKeys) {
      const g0 = perTaskGen0 ? asFiniteNumber(perTaskGen0[taskId]) : null;
      const gf = perTaskGenFinal ? asFiniteNumber(perTaskGenFinal[taskId]) : null;
      const d = g0 !== null && gf !== null ? gf - g0 : null;
      tasks.push({ taskId, gen0Nauc: g0, genFinalNauc: gf, delta: d });
    }
  } else {
    const rawTasks = raw['tasks'] ?? raw['per_task'] ?? raw['results'];
    if (Array.isArray(rawTasks)) {
      for (const item of rawTasks) {
        const r = asPlainObject(item);
        if (!r) continue;
        const tId = String(r['task_id'] ?? r['race_id'] ?? r['name'] ?? 'task');
        const g0 = asFiniteNumber(r['gen0_mean_nauc'] ?? r['gen0_nauc'] ?? r['baseline_nauc']);
        const gf = asFiniteNumber(r['gen_final_mean_nauc'] ?? r['gen_final_nauc'] ?? r['final_nauc'] ?? r['mean_nauc']);
        const d = asFiniteNumber(r['delta'] ?? r['delta_nauc']) ?? (g0 !== null && gf !== null ? gf - g0 : null);
        tasks.push({ taskId: tId, gen0Nauc: g0, genFinalNauc: gf, delta: d });
      }
    } else {
      const rawTaskMap = asPlainObject(rawTasks);
      if (rawTaskMap) {
        for (const [k, v] of Object.entries(rawTaskMap)) {
          const r = asPlainObject(v);
          if (!r) continue;
          const g0 = asFiniteNumber(r['gen0_mean_nauc'] ?? r['gen0_nauc'] ?? r['baseline_nauc']);
          const gf = asFiniteNumber(r['gen_final_mean_nauc'] ?? r['gen_final_nauc'] ?? r['final_nauc'] ?? r['mean_nauc']);
          const d = asFiniteNumber(r['delta'] ?? r['delta_nauc']) ?? (g0 !== null && gf !== null ? gf - g0 : null);
          tasks.push({ taskId: k, gen0Nauc: g0, genFinalNauc: gf, delta: d });
        }
      }
    }
  }

  const hasMeasuredTask = tasks.some((t) => t.gen0Nauc !== null || t.genFinalNauc !== null);
  if (gen0 === null && genFinal === null && !hasMeasuredTask) {
    return {
      state: 'unmeasured',
      gen0MeanNauc: null,
      genFinalMeanNauc: null,
      deltaMeanNauc: null,
      pairedDeltaCi95: null,
      pairedDeltaPairs: null,
      budgetEvals: null,
      tasks: [],
      note,
    };
  }

  return {
    state: 'measured_reference',
    gen0MeanNauc: gen0,
    genFinalMeanNauc: genFinal,
    deltaMeanNauc: delta,
    pairedDeltaCi95,
    pairedDeltaPairs,
    budgetEvals,
    tasks: hasMeasuredTask ? tasks : [],
    note,
  };
}

export interface ResearchCampaignVerdictBadge {
  normalized: string;
  label: string;
  badgeClass: string;
  symbol: string;
}

export interface ResearchCampaignGenerationView {
  generation: number;
  label: string;
  discoveredBy: string | null;
  selectionDecision: string | null;
  candidateDevNauc: number | null;
  valMeanNauc: number | null;
  confirmationNauc: number | null;
  outerEvalsUsed: number | null;
  innerEvalsUsed: number | null;
  wallSeconds: number | null;
  shortSha: string | null;
}

export interface ResearchCampaignComparisonView {
  label: string;
  nPairs: number | null;
  meanDelta: number | null;
  ci95: [number, number] | null;
  cohensD: number | null;
  wins: number | null;
  ties: number | null;
  losses: number | null;
}

export interface ResearchCampaignFactorialView {
  label: string;
  meanDelta: number | null;
  ci95: [number, number] | null;
  cohensD: number | null;
  nPairs: number | null;
  verdict: string | null;
}

export interface ResearchCampaignConfirmationView {
  label: string;
  nPairs: number | null;
  meanNauc: number | null;
  ci95: [number, number] | null;
  meanOverheadS: number | null;
  totalEvals: number | null;
}

export interface ResearchCampaignComputeView {
  recursiveOuterEvals: number | null;
  recursiveInnerEvals: number | null;
  fixedG0OuterEvals: number | null;
  fixedG0InnerEvals: number | null;
  randomOuterEvals: number | null;
  randomInnerEvals: number | null;
  wallSecondsTotal: number | null;
}

export interface ResearchCampaignView {
  id: string;
  title: string;
  suiteRevision: string;
  generatedAtUtc: string | null;
  verdict: ResearchCampaignVerdictBadge;
  poolDisjoint: boolean | null;
  poolCounts: { dev: number | null; validation: number | null; confirmation: number | null } | null;
  generations: ResearchCampaignGenerationView[];
  factorialComparisons: ResearchCampaignFactorialView[];
  confirmationResults: ResearchCampaignConfirmationView[];
  singleCoordConfirmations: ResearchCampaignConfirmationView[];
  pairedComparisons: ResearchCampaignComparisonView[];
  singleCoordComparisons: ResearchCampaignComparisonView[];
  compute: ResearchCampaignComputeView | null;
  note: string | null;
  nonProduction: true;
}

export function getResearchCampaignVerdictBadge(rawVerdict: unknown): ResearchCampaignVerdictBadge {
  const norm = typeof rawVerdict === 'string' ? rawVerdict.trim().toLowerCase() : '';
  if (!norm) {
    return {
      normalized: 'unmeasured',
      label: 'Unmeasured',
      badgeClass: 'badge-draft',
      symbol: '—',
    };
  }
  if (norm === 'inconclusive' || norm === 'null' || norm === 'mixed' || norm === 'no_significant_difference') {
    return {
      normalized: norm,
      label: norm.replace(/_/g, ' '),
      badgeClass: 'badge-timing',
      symbol: '○',
    };
  }
  if (norm === 'negative' || norm === 'no_gain' || norm === 'regression' || norm === 'rejected' || norm === 'failed') {
    return {
      normalized: norm,
      label: norm.replace(/_/g, ' '),
      badgeClass: 'badge-retired',
      symbol: '−',
    };
  }
  if (norm === 'positive' || norm === 'confirmed_gain' || norm === 'confirmed_improvement') {
    return {
      normalized: norm,
      label: `${norm.replace(/_/g, ' ')} (research only)`,
      badgeClass: 'badge-open',
      symbol: '●',
    };
  }
  return {
    normalized: norm,
    label: norm.replace(/_/g, ' '),
    badgeClass: 'badge-review',
    symbol: '○',
  };
}

function parseCiFromEntry(obj: Record<string, unknown>): [number, number] | null {
  const explicit = asCiTuple(obj['ci95']);
  if (explicit) return explicit;
  const lo = asFiniteNumber(obj['ci95_low']);
  const hi = asFiniteNumber(obj['ci95_high']);
  return lo !== null && hi !== null ? [lo, hi] : null;
}

function parseKeyedOrArray(raw: unknown): Array<{ key: string; val: Record<string, unknown> }> {
  if (Array.isArray(raw)) {
    return raw
      .map((item, idx) => {
        const obj = asPlainObject(item);
        if (!obj) return null;
        const key = String(obj['label'] ?? obj['comparison'] ?? obj['factor'] ?? obj['name'] ?? `item_${idx}`);
        return { key, val: obj };
      })
      .filter((x): x is { key: string; val: Record<string, unknown> } => x !== null);
  }
  const obj = asPlainObject(raw);
  if (!obj) return [];
  return Object.entries(obj)
    .map(([k, v]) => {
      const vo = asPlainObject(v);
      return vo ? { key: k, val: vo } : null;
    })
    .filter((x): x is { key: string; val: Record<string, unknown> } => x !== null);
}

const isSingleCoordKey = (label: string): boolean =>
  /1coord|1_over_d|single_coord/i.test(label);

export function resolveResearchCampaigns(data: Record<string, unknown>): ResearchCampaignView[] {
  const rawField = data['research_campaigns'];
  const rawList: unknown[] = Array.isArray(rawField)
    ? rawField
    : asPlainObject(rawField)
      ? [rawField]
      : [];

  const out: ResearchCampaignView[] = [];
  for (let idx = 0; idx < rawList.length; idx += 1) {
    const rec = asPlainObject(rawList[idx]);
    if (!rec) continue;

    const suiteRev =
      typeof rec['suite_revision'] === 'string' && rec['suite_revision'].trim()
        ? rec['suite_revision'].trim()
        : 'alpha-r4';
    const rawId =
      typeof rec['campaign_id'] === 'string' && rec['campaign_id'].trim()
        ? rec['campaign_id'].trim()
        : `${suiteRev}-campaign-${idx + 1}`;
    const rawTitle =
      typeof rec['title'] === 'string' && rec['title'].trim()
        ? stripLegacyOptimiserBranding(rec['title'].trim())
        : `Bounded Recursive Campaign (${suiteRev})`;

    const pool = asPlainObject(rec['pool_integrity']);
    const poolDisjoint = typeof pool?.['disjoint'] === 'boolean' ? pool['disjoint'] : null;
    const poolCounts = pool
      ? {
          dev: asFiniteNumber(pool['dev_count']),
          validation: asFiniteNumber(pool['validation_count']),
          confirmation: asFiniteNumber(pool['confirmation_count']),
        }
      : null;

    const rawGens = Array.isArray(rec['generations']) ? rec['generations'] : [];
    const generations: ResearchCampaignGenerationView[] = rawGens
      .map((g) => asPlainObject(g))
      .filter((g): g is Record<string, unknown> => g !== null && typeof g['generation'] === 'number')
      .map((g) => {
        const sha = typeof g['canonical_sha256'] === 'string' ? g['canonical_sha256'] : null;
        return {
          generation: Number(g['generation']),
          label: typeof g['label'] === 'string' ? g['label'] : `G${Number(g['generation'])}`,
          discoveredBy: typeof g['discovered_by'] === 'string' ? g['discovered_by'] : null,
          selectionDecision: typeof g['selection_decision'] === 'string' ? g['selection_decision'] : null,
          candidateDevNauc: asFiniteNumber(g['candidate_dev_nauc']),
          valMeanNauc: asFiniteNumber(g['val_mean_nauc']),
          confirmationNauc: asFiniteNumber(g['confirmation_nauc']),
          outerEvalsUsed: asFiniteNumber(g['outer_evals_used']),
          innerEvalsUsed: asFiniteNumber(g['inner_evals_used']),
          wallSeconds: asFiniteNumber(g['wall_seconds']),
          shortSha: sha ? sha.slice(0, 12) : null,
        };
      })
      .sort((a, b) => a.generation - b.generation);

    const factorialRaw = rec['factorial_2x2'] ?? rec['factorial_deltas'];
    const factorialComparisons: ResearchCampaignFactorialView[] = parseKeyedOrArray(factorialRaw).map(
      ({ key, val }) => ({
        label: stripLegacyOptimiserBranding(String(val['label'] ?? val['factor'] ?? key)),
        meanDelta: asFiniteNumber(val['mean_delta'] ?? val['delta']),
        ci95: parseCiFromEntry(val),
        cohensD: asFiniteNumber(val['cohens_d']),
        nPairs: asFiniteNumber(val['n_pairs']),
        verdict: typeof val['verdict'] === 'string' ? val['verdict'] : null,
      }),
    );

    const confirmationResults: ResearchCampaignConfirmationView[] = parseKeyedOrArray(
      rec['untouched_confirmation_results'],
    ).map(({ key, val }) => ({
      label: String(val['label'] ?? key),
      nPairs: asFiniteNumber(val['n_pairs']),
      meanNauc: asFiniteNumber(val['mean_nauc']),
      ci95: parseCiFromEntry(val),
      meanOverheadS: asFiniteNumber(val['mean_overhead_s']),
      totalEvals: asFiniteNumber(val['total_evals']),
    }));

    const pairedComparisons: ResearchCampaignComparisonView[] = parseKeyedOrArray(
      rec['paired_comparisons'],
    ).map(({ key, val }) => ({
      label: String(val['comparison'] ?? key),
      nPairs: asFiniteNumber(val['n_pairs']),
      meanDelta: asFiniteNumber(val['mean_delta'] ?? val['delta']),
      ci95: parseCiFromEntry(val),
      cohensD: asFiniteNumber(val['cohens_d']),
      wins: asFiniteNumber(val['wins']),
      ties: asFiniteNumber(val['ties']),
      losses: asFiniteNumber(val['losses']),
    }));

    const compObj = asPlainObject(rec['compute_expenditure']);
    const wallTotal = asFiniteNumber(rec['wall_seconds_total'] ?? compObj?.['wall_seconds_total']);
    const compute: ResearchCampaignComputeView | null =
      compObj || wallTotal !== null
        ? {
            recursiveOuterEvals: asFiniteNumber(compObj?.['recursive_outer_evals']),
            recursiveInnerEvals: asFiniteNumber(compObj?.['recursive_inner_evals']),
            fixedG0OuterEvals: asFiniteNumber(compObj?.['fixed_g0_outer_evals']),
            fixedG0InnerEvals: asFiniteNumber(compObj?.['fixed_g0_inner_evals']),
            randomOuterEvals: asFiniteNumber(compObj?.['random_outer_evals']),
            randomInnerEvals: asFiniteNumber(compObj?.['random_inner_evals']),
            wallSecondsTotal: wallTotal,
          }
        : null;

    out.push({
      id: rawId,
      title: rawTitle,
      suiteRevision: suiteRev,
      generatedAtUtc: typeof rec['generated_at_utc'] === 'string' ? rec['generated_at_utc'] : null,
      verdict: getResearchCampaignVerdictBadge(rec['verdict']),
      poolDisjoint,
      poolCounts,
      generations,
      factorialComparisons,
      confirmationResults,
      singleCoordConfirmations: confirmationResults.filter((r) => isSingleCoordKey(r.label)),
      pairedComparisons,
      singleCoordComparisons: pairedComparisons.filter((r) => isSingleCoordKey(r.label)),
      compute,
      note: typeof rec['note'] === 'string' ? stripLegacyOptimiserBranding(rec['note']) : null,
      nonProduction: true,
    });
  }

  return out;
}
