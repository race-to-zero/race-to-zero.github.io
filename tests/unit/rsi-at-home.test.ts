// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import {
  BOOTSTRAP_INCUMBENT_ID,
  buildLineageTree,
  getReproductionStatus,
  resolveChampions,
  resolveEfficiencyMilestones,
  resolveRsiLevels,
  resolveRsiRaces,
  resolveTransferSummary,
  stripLegacyOptimiserBranding,
} from '../../src/lib/rsi';

describe('RSI@home board helpers', () => {
  it('strips legacy MetaBean branding and normalizes Level 2 artifact kind', () => {
    expect(stripLegacyOptimiserBranding('.obean v1 (MetaBean profile)')).toBe('.sbean v2 (#@kind opt)');
    const levels = resolveRsiLevels([
      { level: 0, name: 'Implementation', artifact_kind: 'schedule', record_rule: 'timing' },
      { level: 1, name: 'Algorithm', artifact_kind: '.sbean', record_rule: 'Lean' },
      { level: 2, name: 'Optimiser', artifact_kind: '.obean v1 (MetaBean profile)', record_rule: 'NAUC' },
    ]);
    expect(levels[2]?.artifact_kind).toBe('.sbean v2 (#@kind opt)');
    expect(JSON.stringify(levels)).not.toMatch(/metabean/i);
  });

  it('falls back to canonical OPT-01..OPT-05 races when snapshot lacks races', () => {
    const races = resolveRsiRaces(undefined);
    expect(races.map((r) => r.race_id)).toEqual(['OPT-01', 'OPT-02', 'OPT-03', 'OPT-04', 'OPT-05']);
  });

  it('keeps empty snapshot champions and milestones honest (no fabricated green)', () => {
    const races = resolveRsiRaces([]);
    const champs = resolveChampions({ discoveries: [], confirmed_records: [] }, races);
    expect(champs).toHaveLength(5);
    expect(champs.every((c) => c.isBootstrap && c.championId === BOOTSTRAP_INCUMBENT_ID)).toBe(true);
    expect(champs.every((c) => c.reproduction.state === 'baseline')).toBe(true);

    const milestones = resolveEfficiencyMilestones({ discoveries: [], confirmed_records: [] });
    expect(milestones.map((m) => m.label)).toEqual(['2x', '5x', '10x']);
    expect(milestones.every((m) => m.status === 'unmeasured' && m.statusLabel === 'Unmeasured')).toBe(true);

    const transfer = resolveTransferSummary({});
    expect(transfer.state).toBe('unmeasured');
  });

  it('ignores archived/inconclusive runs when resolving champions and milestones', () => {
    const races = resolveRsiRaces(undefined);
    const data = {
      discoveries: [
        {
          optimiser_id: 'cand_arch_1',
          race_id: 'OPT-01',
          generation: 1,
          classification: 'archived_inconclusive',
          advances_incumbent: false,
          compute_efficiency_factor: 12.0,
        },
        {
          optimiser_id: 'cand_conf_1',
          race_id: 'OPT-02',
          generation: 2,
          classification: 'confirmed_improvement',
          advances_incumbent: true,
          delta_vs_incumbent: 0.04,
          compute_efficiency_factor: 2.5,
          independent_reproduction_count: 2,
        },
      ],
    };
    const champs = resolveChampions(data, races);
    const opt01 = champs.find((c) => c.race.race_id === 'OPT-01')!;
    const opt02 = champs.find((c) => c.race.race_id === 'OPT-02')!;
    expect(opt01.isBootstrap).toBe(true);
    expect(opt02.isBootstrap).toBe(false);
    expect(opt02.championId).toBe('cand_conf_1');
    expect(opt02.reproduction.state).toBe('reproduced');
    expect(opt02.reproduction.label).toBe('Reproduced (2)');

    const milestones = resolveEfficiencyMilestones(data);
    expect(milestones[0]?.status).toBe('achieved'); // 2x achieved at 2.5x
    expect(milestones[1]?.status).toBe('not_yet_achieved'); // 5x not achieved at 2.5x
    expect(milestones[2]?.status).toBe('not_yet_achieved'); // 10x not achieved (archived 12x ignored!)
  });

  it('builds lineage tree safely even with cycles', () => {
    const tree = buildLineageTree(
      [
        { id: 'opt_metropolis_v1', label: 'seed', level: 2, generation: 0 },
        { id: 'opt_a', label: 'A', level: 2, generation: 1, classification: 'confirmed_improvement', advances_incumbent: true },
        { id: 'opt_b', label: 'B', level: 2, generation: 2, classification: 'archived_inconclusive', advances_incumbent: false },
      ],
      [
        { from: 'opt_metropolis_v1', to: 'opt_a', relation: 'parent' },
        { from: 'opt_a', to: 'opt_b', relation: 'parent' },
        { from: 'opt_b', to: 'opt_a', relation: 'cycle' },
      ],
    );
    expect(tree.map((r) => r.node.id)).toEqual(['opt_metropolis_v1', 'opt_a', 'opt_b']);
    expect(tree[1]?.statusLabel).toBe('Confirmed');
    expect(tree[2]?.statusLabel).toBe('Archived');
    expect(getReproductionStatus({ independent_reproduction_count: 0 }).state).toBe('pending');
  });

  it('parses production per_task_gen0 and per_task_gen_final transfer payloads including zero scores', () => {
    const transfer = resolveTransferSummary({
      recursive_experiment_summary: {
        real_rtz_transfer: {
          budget_evals: 32,
          gen0_mean_nauc: 0.485619,
          gen_final_mean_nauc: 0.474289,
          paired_delta: {
            ci95_low: -0.037708,
            ci95_high: 0.012001,
            cohens_d: -0.1973,
            mean_delta_nauc: -0.01133,
            n_pairs: 20,
          },
          per_task_gen0: {
            A01: 0.035547,
            M03: 0.499609,
            N03: 0.665972,
            O02: 0.741346,
          },
          per_task_gen_final: {
            A01: 0.0,
            M03: 0.510938,
            N03: 0.645833,
            O02: 0.740384,
          },
          tasks: [
            'n03_spmv_lru_fresh_confirmation',
            'm03_ternary_gemv_fresh_confirmation',
            'a01_causal_band_fresh_confirmation_r1024',
            'o02_topk_fresh_confirmation_n8k3',
          ],
        },
      },
    });

    expect(transfer.state).toBe('measured_reference');
    expect(transfer.gen0MeanNauc).toBeCloseTo(0.485619, 6);
    expect(transfer.genFinalMeanNauc).toBeCloseTo(0.474289, 6);
    expect(transfer.deltaMeanNauc).toBeCloseTo(-0.01133, 6);
    expect(transfer.pairedDeltaCi95).toEqual([-0.037708, 0.012001]);
    expect(transfer.pairedDeltaPairs).toBe(20);
    expect(transfer.budgetEvals).toBe(32);
    expect(transfer.tasks.map((t) => t.taskId)).toEqual(['A01', 'M03', 'N03', 'O02']);

    const a01 = transfer.tasks.find((t) => t.taskId === 'A01')!;
    expect(a01.gen0Nauc).toBeCloseTo(0.035547, 6);
    expect(a01.genFinalNauc).toBe(0);
    expect(a01.delta).toBeCloseTo(-0.035547, 6);

    const m03 = transfer.tasks.find((t) => t.taskId === 'M03')!;
    expect(m03.delta).toBeCloseTo(0.011329, 6);
  });

  it('handles partial/missing transfer fields honestly without fabricating deltas', () => {
    const partial = resolveTransferSummary({
      real_rtz_transfer: {
        gen0_mean_nauc: 0.4,
        gen_final_mean_nauc: 0.45,
        per_task_gen0: {
          A01: 0.2,
          M03: 0.6,
          N03: null,
        },
        per_task_gen_final: {
          A01: 0.3,
          O02: 0.5,
        },
      },
    });

    expect(partial.state).toBe('measured_reference');
    expect(partial.deltaMeanNauc).toBeCloseTo(0.05, 6);
    expect(partial.pairedDeltaCi95).toBeNull();
    expect(partial.pairedDeltaPairs).toBeNull();
    expect(partial.budgetEvals).toBeNull();
    expect(partial.tasks).toHaveLength(4);
    expect(partial.tasks.find((t) => t.taskId === 'A01')?.delta).toBeCloseTo(0.1, 6);
    expect(partial.tasks.find((t) => t.taskId === 'M03')).toEqual({
      taskId: 'M03',
      gen0Nauc: 0.6,
      genFinalNauc: null,
      delta: null,
    });
    expect(partial.tasks.find((t) => t.taskId === 'N03')).toEqual({
      taskId: 'N03',
      gen0Nauc: null,
      genFinalNauc: null,
      delta: null,
    });
    expect(partial.tasks.find((t) => t.taskId === 'O02')).toEqual({
      taskId: 'O02',
      gen0Nauc: null,
      genFinalNauc: 0.5,
      delta: null,
    });
  });

  it('returns unmeasured when transfer payload has only names or null values', () => {
    expect(resolveTransferSummary({ recursive_experiment_summary: { real_rtz_transfer: null } }).state).toBe('unmeasured');
    expect(
      resolveTransferSummary({
        recursive_experiment_summary: {
          real_rtz_transfer: {
            tasks: ['n03_spmv_lru_fresh_confirmation'],
            per_task_gen0: { N03: null },
            per_task_gen_final: {},
          },
        },
      }),
    ).toEqual({
      state: 'unmeasured',
      gen0MeanNauc: null,
      genFinalMeanNauc: null,
      deltaMeanNauc: null,
      pairedDeltaCi95: null,
      pairedDeltaPairs: null,
      budgetEvals: null,
      tasks: [],
      note: null,
    });
  });
});
