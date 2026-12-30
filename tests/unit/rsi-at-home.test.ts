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
});
