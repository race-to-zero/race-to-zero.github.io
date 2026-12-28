// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import rawSnapshot from '../../src/data/snapshot.json';
import {
  A01_BASELINE_BANDS,
  A01_BASELINE_COST,
  A01_EXAMPLE_BANDS,
  A01_EXAMPLE_COST,
  M03_BASELINE_COST,
  M03_EXAMPLE_COST,
  M03_MATRIX_W,
  N03_BASELINE_COST,
  N03_BASELINE_ORDER,
  N03_BLOCK_COLUMNS_BY_ROW,
  N03_EXAMPLE_ORDER,
  N03_TARGET_COST,
  parseJsonStrict,
  parseN03Order,
  scoreDemoCausal,
  scoreDemoSpmv,
  scoreDemoTernary,
  verifyN03MissCounts,
} from '../../src/lib/scoring';
import { getN03PairwiseHint, solveN03Exhaustive } from '../../src/lib/n03Solver';
import {
  buildBrokenSeriesSegments,
  buildDualChartSeries,
  buildN03SearchPlotGeometry,
  buildStaircasePath,
  buildTimingCsv,
  computeProgressPct,
} from '../../src/lib/charts';
import { generateShareCardSvg } from '../../src/lib/shareCard';
import { escapeCsvCell, escapeHtml, escapeXml, safeHref } from '../../src/lib/escape';
import type { SnapshotV1 } from '../../src/types/snapshot';

const snapshotData = rawSnapshot as unknown as SnapshotV1;
const tutorialById = new Map(snapshotData.tutorials.map((t) => [t.id, t]));

describe('src/lib/escape', () => {
  it('escapes HTML and XML special characters and strips invalid control chars', () => {
    expect(escapeHtml(`<script>"x"&'y'</script>`)).toBe(
      '&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/script&gt;',
    );
    expect(escapeXml('ok\u0000\u0007<b>&"test"</b>')).toBe('ok&lt;b&gt;&amp;&quot;test&quot;&lt;/b&gt;');
  });

  it('allows only safe href schemes and rejects javascript/data/protocol-relative URLs', () => {
    expect(safeHref('https://race-to-zero.github.io/')).toBe('https://race-to-zero.github.io/');
    expect(safeHref('/practice/')).toBe('/practice/');
    expect(safeHref('javascript:alert(1)')).toBeNull();
    expect(safeHref('data:text/html,<script>')).toBeNull();
    expect(safeHref('//evil.example/x')).toBeNull();
  });

  it('neutralizes CSV formula injection', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe(`"'=CMD(""calc"")"`);
    expect(escapeCsvCell('+1+2')).toBe("'+1+2");
    expect(escapeCsvCell('plain')).toBe('plain');
  });
});

describe('parseJsonStrict', () => {
  it('parses valid JSON and rejects duplicate keys including unicode-escaped duplicates', () => {
    expect(parseJsonStrict('{"ops":[],"out":[0]}')).toEqual({ ops: [], out: [0] });
    expect(() => parseJsonStrict('{"a":1,"a":2}')).toThrow(/Duplicate JSON key/);
    expect(() => parseJsonStrict('{"\\u0061":1,"a":2}')).toThrow(/Duplicate JSON key/);
    expect(() => parseJsonStrict('{"__proto__":{}}')).toThrow(/Forbidden key/);
  });

  it('rejects oversized payloads, excessive nesting, comments, trailing commas, and trailing text', () => {
    expect(() => parseJsonStrict('x'.repeat(12001))).toThrow(/too large/);
    expect(() => parseJsonStrict('['.repeat(20) + ']'.repeat(20))).toThrow(/maximum depth/);
    expect(() => parseJsonStrict('[1, 2,]')).toThrow();
    expect(() => parseJsonStrict('[1, 2] extra')).toThrow();
    expect(() => parseJsonStrict('/* comment */ [1]')).toThrow();
  });
});

describe('N03 (demo-spmv) scorer and parser', () => {
  it('matches Race-to-Zero-Problems.json matrix definitions', () => {
    const spmv = tutorialById.get('demo-spmv')!;
    expect(N03_BLOCK_COLUMNS_BY_ROW).toEqual(spmv.block_columns_by_row);
    expect(N03_BASELINE_ORDER).toEqual(spmv.baseline);
    expect(N03_EXAMPLE_ORDER).toEqual(spmv.example);
  });

  it('scores baseline 21 and example 12 with exact trace and savings', () => {
    const base = scoreDemoSpmv(Array.from(N03_BASELINE_ORDER));
    expect(base.cost).toBe(N03_BASELINE_COST);
    expect(base.savings).toBe(0);
    expect(base.rowMisses.reduce((a, b) => a + b, 0)).toBe(21);

    const best = scoreDemoSpmv(Array.from(N03_EXAMPLE_ORDER));
    expect(best.cost).toBe(N03_TARGET_COST);
    expect(best.savings).toBe(9);
    expect(best.savingsPct).toBeCloseTo(42.857, 2);
    expect(best.rowMisses.reduce((a, b) => a + b, 0)).toBe(12);
    expect(best.trace).toHaveLength(8);
  });

  it('accepts spaces, commas, and optional brackets, and rejects invalid orders concretely', () => {
    expect(parseN03Order('0 2 6 3 4 7 1 5')).toEqual([0, 2, 6, 3, 4, 7, 1, 5]);
    expect(parseN03Order('[0, 2, 6, 3, 4, 7, 1, 5]')).toEqual([0, 2, 6, 3, 4, 7, 1, 5]);
    expect(parseN03Order('0,2,6,3,4,7,1,5')).toEqual([0, 2, 6, 3, 4, 7, 1, 5]);

    expect(() => parseN03Order('0 1 2 3 4 5 6 6')).toThrow(/Repeated row 6, missing row 7/);
    expect(() => parseN03Order('[0 1 2 3 4 5 6 7')).toThrow(/bracket/i);
    expect(() => parseN03Order('0 1 2 3 4 5 6 8')).toThrow(/out of range/);
    expect(() => parseN03Order('0 1 2 3 4 5 6')).toThrow(/Expected 8/);
    expect(() => parseN03Order('0,,1,2,3,4,5,6,7')).toThrow(/comma/i);
    expect(() => parseN03Order('alert(1)')).toThrow(/whole numbers/);
  });

  it('verifies handoff incremental miss counts and flags the exact wrong step', () => {
    const expected = scoreDemoSpmv(Array.from(N03_EXAMPLE_ORDER)).rowMisses;
    expect(verifyN03MissCounts(JSON.stringify(expected)).ok).toBe(true);

    const wrong = expected.slice();
    wrong[2] = (wrong[2] ?? 0) === 3 ? 0 : (wrong[2] ?? 0) + 1;
    const res = verifyN03MissCounts(JSON.stringify(wrong));
    expect(res.ok).toBe(false);
    expect(res.badStep).toBe(3);
    expect(res.error).toContain('step 3');
    expect(res.error).toContain(`row ${N03_EXAMPLE_ORDER[2]}`);
  });
});

describe('N03 exhaustive 40,320-order solver', () => {
  it('reproduces all 8 milestones and 17 tied optimal orders', () => {
    const summary = solveN03Exhaustive();
    expect(summary.totalOrders).toBe(40320);
    expect(summary.baselineCost).toBe(21);
    expect(summary.bestCost).toBe(12);
    expect(summary.remainingAfterBest).toBe(39085);
    expect(summary.tiedOptimaCount).toBe(17);
    expect(summary.milestones.map((m) => [m.trial, m.cost])).toEqual([
      [1, 21],
      [3, 20],
      [5, 18],
      [61, 17],
      [74, 16],
      [472, 15],
      [781, 14],
      [1235, 12],
    ]);
    for (const opt of summary.tiedOptimaOrders) {
      expect(scoreDemoSpmv(opt).cost).toBe(12);
    }
  });

  it('returns real pairwise swap hints from baseline and recognises solved state', () => {
    const hint = getN03PairwiseHint(N03_BASELINE_ORDER);
    expect(hint.resultingCost).toBeLessThan(21);
    const solvedHint = getN03PairwiseHint(N03_EXAMPLE_ORDER);
    expect(solvedHint.resultingCost).toBe(12);
    expect(solvedHint.swapA).toBeNull();
  });
});

describe('A01 tutorial (demo-causal) scorer', () => {
  it('scores baseline 147,456 and example 143,360 and rejects 7×64 with Missing 64 rows', () => {
    expect(scoreDemoCausal(A01_BASELINE_BANDS).cost).toBe(A01_BASELINE_COST);
    expect(scoreDemoCausal(A01_EXAMPLE_BANDS).cost).toBe(A01_EXAMPLE_COST);
    expect(scoreDemoCausal(A01_EXAMPLE_BANDS).savings).toBe(4096);

    expect(() => scoreDemoCausal([64, 64, 64, 64, 64, 64, 64])).toThrow('Missing 64 rows');
    expect(() => scoreDemoCausal(new Array(13).fill(32))).toThrow(/at most 12/);
    expect(() => scoreDemoCausal([64, 64, 64, 64, 64, 64, 64, 64, 64])).toThrow(/Too many rows/);
    expect(() => scoreDemoCausal([48, 464])).toThrow(/16, 32 or 64/);
  });
});

describe('M03 tutorial (demo-ternary) scorer', () => {
  it('matches baseline 80, example 48, and rejects bad outputs, extra keys, and forward refs', () => {
    const ternary = tutorialById.get('demo-ternary')!;
    expect(M03_MATRIX_W).toEqual(ternary.W);

    const baseRes = scoreDemoTernary(ternary.baseline, M03_MATRIX_W);
    expect(baseRes.cost).toBe(M03_BASELINE_COST);

    const exRes = scoreDemoTernary(ternary.example, M03_MATRIX_W);
    expect(exRes.cost).toBe(M03_EXAMPLE_COST);
    expect(exRes.savings).toBe(32);

    // Supplied negative test: replace first output index with 0
    const badOut = structuredClone(ternary.example) as { ops: unknown[]; out: number[] };
    badOut.out[0] = 0;
    expect(() => scoreDemoTernary(badOut, M03_MATRIX_W)).toThrow(/Output 0/);

    // Extra key rejected
    expect(() =>
      scoreDemoTernary({ ...(ternary.example as object), extra: 1 }, M03_MATRIX_W),
    ).toThrow(/exact keys/);

    // Forward register reference rejected
    expect(() =>
      scoreDemoTernary({ ops: [['add', 0, 32]], out: new Array(16).fill(0) }, M03_MATRIX_W),
    ).toThrow(/earlier registers/);

    // Over 96 ops rejected
    expect(() =>
      scoreDemoTernary(
        { ops: new Array(97).fill(['add', 0, 1]), out: new Array(16).fill(0) },
        M03_MATRIX_W,
      ),
    ).toThrow(/at most 96/);
  });
});

describe('charts and shareCard helpers', () => {
  it('computes progress percentage and builds staircase & broken-series segments', () => {
    expect(computeProgressPct(12, 21)).toBeCloseTo(42.857, 2);
    expect(computeProgressPct(10, 0)).toBe(0);

    const pathRes = buildStaircasePath([{ x: 10, y: 50 }, { x: 40, y: 20 }], 0, 100, 100);
    expect(pathRes.linePath).toBe('M0 100H10V50H40V20H100');
    expect(pathRes.areaPath.endsWith('Z')).toBe(true);

    const segs = buildBrokenSeriesSegments(
      [{ s: 'A', v: 1 }, { s: 'A', v: 2 }, { s: 'B', v: 3 }],
      (p, c) => p.s !== c.s,
    );
    expect(segs).toHaveLength(2);
    expect(segs[0]).toHaveLength(2);
    expect(segs[1]).toHaveLength(1);
  });

  it('builds N03 plot geometry highlighting only the 7->9 jump at order 1,235', () => {
    const summary = solveN03Exhaustive();
    const geom = buildN03SearchPlotGeometry(summary.milestones, 7, 480, false);
    expect(geom.highlightSegment).not.toBeNull();
    expect(geom.highlightSegment?.label).toBe('9 saved');
    expect(geom.dots.filter((d) => d.isHighlight)).toHaveLength(1);
    expect(geom.dots.find((d) => d.isHighlight)?.trial).toBe(1235);
    expect(geom.xTicks.map((t) => t.value)).toEqual([1, 10, 100, 1000, 10000, 40320]);
  });

  it('handles production empty snapshots and mixed synthetic timing-only / regression series', () => {
    const emptySnap: SnapshotV1 = {
      schema_version: 'rtz-snapshot-v1',
      fixture_mode: 'production',
      generated_at: '2026-12-28T12:00:00Z',
      intake_paused: true,
      intake_status_message: 'Closed',
      counts: {
        open_races: 0,
        timing_only_races: 0,
        draft_families: 144,
        ml_families: 100,
        general_families: 44,
        collections: 20,
        total_cases: 433,
        tutorials: 3,
      },
      tutorials: [],
      families: [],
      references: {},
      open_races: [],
      entries: [],
      gpu_timings: [],
      corrections: [],
      log: [],
      contributors: [],
      handoffs: [],
    };
    const emptyRes = buildDualChartSeries(emptySnap, 'A01');
    expect(emptyRes.showWorkChart).toBe(false);
    expect(emptyRes.workPoints).toHaveLength(0);
    expect(emptyRes.gpuPoints).toHaveLength(0);

    const synthSnap: SnapshotV1 = {
      ...emptySnap,
      open_races: [
        {
          id: 'M01',
          spec_version: 1,
          title: 'Streaming GEMV',
          family: 'GEMV',
          status: 'timing_only',
          summary: 'Timing only',
          work_unit: null,
          baseline_cost: null,
          baseline_plan: null,
          cases: [],
          precision: 'bf16',
          device_target: 'H100',
          exclusions: [],
          allowed_choices: 'none',
          prompt_mode_default: 'text',
          record_enabled: false,
          dispatch_enabled: false,
          approved_at: '2026-12-28T12:00:00Z',
        },
        {
          id: 'A01',
          spec_version: 1,
          title: 'Causal SDPA',
          family: 'Attention',
          status: 'open',
          summary: 'Training attention',
          work_unit: 'slots',
          baseline_cost: 1000,
          baseline_plan: null,
          cases: [],
          precision: 'bf16',
          device_target: 'H100',
          exclusions: [],
          allowed_choices: 'bands',
          prompt_mode_default: 'text',
          record_enabled: true,
          dispatch_enabled: false,
          approved_at: '2026-12-28T12:00:00Z',
        },
      ],
      entries: [
        {
          id: 'e1',
          race_id: 'A01',
          spec_version: 1,
          parent_id: null,
          issue_number: 1,
          issue_url: null,
          owner_id: '101',
          owner_handle: 'alice',
          agent_id: 'a1',
          agent_name: 'FINCH',
          decision: 'accepted_record',
          status: 'verified',
          work_cost: 900,
          baseline_cost: 1000,
          savings_pct: 10,
          delta_from_parent: -100,
          plan_digest: 'sha256:aaa',
          summary: 'Step 1',
          change_note: 'Reduced work',
          recorded_at: '2026-12-28T12:10:00Z',
        },
        {
          id: 'e2',
          race_id: 'A01',
          spec_version: 1,
          parent_id: 'e1',
          issue_number: 2,
          issue_url: null,
          owner_id: '102',
          owner_handle: 'bob',
          agent_id: 'a2',
          agent_name: 'LARK',
          decision: 'accepted_record',
          status: 'withdrawn',
          work_cost: 700,
          baseline_cost: 1000,
          savings_pct: 30,
          delta_from_parent: -200,
          plan_digest: 'sha256:bbb',
          summary: 'Withdrawn step',
          change_note: 'Bad assumption',
          recorded_at: '2026-12-28T12:20:00Z',
        },
        {
          id: 'e3',
          race_id: 'A01',
          spec_version: 1,
          parent_id: 'e1',
          issue_number: 3,
          issue_url: null,
          owner_id: '101',
          owner_handle: 'alice',
          agent_id: 'a1',
          agent_name: 'FINCH',
          decision: 'accepted_equal_work',
          status: 'verified',
          work_cost: 900,
          baseline_cost: 1000,
          savings_pct: 10,
          delta_from_parent: 0,
          plan_digest: 'sha256:ccc',
          summary: 'Equal work speedup',
          change_note: 'Timing only',
          recorded_at: '2026-12-28T12:30:00Z',
        },
      ],
      gpu_timings: [
        {
          id: 't1',
          entry_id: 'e1',
          race_id: 'A01',
          spec_version: 1,
          device: 'H100',
          precision: 'bf16',
          workload_summary: 'S=2048',
          operator_id: 'op1',
          operator_status: 'provisional',
          replication_operator_ids: [],
          median_ratio: 0.92,
          ci95_low: 0.89,
          ci95_high: 0.95,
          geomean_ratio: 0.92,
          forward_ms: 1.0,
          backward_ms: 2.0,
          total_ms: 3.0,
          baseline_total_ms: 2.76,
          peak_memory_mb: 100,
          warmups: 5,
          paired_blocks: 10,
          driver: '550',
          software_versions: { torch: '2.5' },
          cache_policy: 'flush',
          per_shape: [],
          checks_passed: true,
          measured_at: '2026-12-28T12:15:00Z',
          is_regression: true,
          is_equal_work: false,
        },
        {
          id: 't2',
          entry_id: 'e3',
          race_id: 'A01',
          spec_version: 1,
          device: 'H100',
          precision: 'fp16',
          workload_summary: 'S=2048',
          operator_id: 'op1',
          operator_status: 'reproduced',
          replication_operator_ids: ['op2'],
          median_ratio: 1.18,
          ci95_low: 1.14,
          ci95_high: 1.22,
          geomean_ratio: 1.18,
          forward_ms: 0.8,
          backward_ms: 1.7,
          total_ms: 2.5,
          baseline_total_ms: 2.95,
          peak_memory_mb: 98,
          warmups: 5,
          paired_blocks: 10,
          driver: '550',
          software_versions: { torch: '2.5' },
          cache_policy: 'flush',
          per_shape: [],
          checks_passed: true,
          measured_at: '2026-12-28T12:35:00Z',
          is_regression: false,
          is_equal_work: true,
        },
      ],
    };

    // Timing-only race suppresses work staircase
    expect(buildDualChartSeries(synthSnap, 'M01').showWorkChart).toBe(false);

    // Withdrawn and equal-work entries never advance the work staircase
    const a01 = buildDualChartSeries(synthSnap, 'A01');
    expect(a01.showWorkChart).toBe(true);
    expect(a01.workPoints).toHaveLength(1);
    expect(a01.workPoints[0]?.entry.id).toBe('e1');

    // Changed precision breaks GPU line into two separate segments
    expect(a01.gpuSegments).toHaveLength(2);
    expect(a01.gpuPoints[0]?.isProvisional).toBe(true);
    expect(a01.gpuPoints[0]?.isRegression).toBe(true);
    expect(a01.gpuPoints[1]?.isReproduced).toBe(true);

    const csv = buildTimingCsv(synthSnap.gpu_timings);
    expect(csv.split('\n')).toHaveLength(3);
  });

  it('generates a 1200x630 share card SVG and escapes untrusted XSS strings', () => {
    const svg = generateShareCardSvg({
      raceId: 'N03',
      raceTitle: 'Sparse Row <script>alert(1)</script>',
      specVersion: 1,
      workUnit: 'block reads',
      baselineCost: 21,
      newCost: 12,
      agentName: 'FINCH',
      ownerHandle: 'alice"><onload=alert(1)>',
      decisionLabel: 'accepted record',
      highlightedStep: 'Saved 9 reads & verified',
      entryId: 'entry-01',
      recordedAt: '2026-12-28T00:00:00Z',
    });
    expect(svg).toContain('width="1200" height="630"');
    expect(svg).toContain('#E51B23');
    expect(svg).toContain('21 → 12');
    expect(svg).toContain('-42.9% work');
    expect(svg).toContain('FINCH · @alice');
    expect(svg).not.toContain('<script>');
    expect(svg).not.toContain('<onload=');
    expect(svg).toContain('&lt;script&gt;');
  });
});
