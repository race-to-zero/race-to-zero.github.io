// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import {
  SAMPLE_SBEAN_N03_V2,
  SAMPLE_SBEAN_O02_V1,
  validateSbean,
} from '../../src/lib/sbean';

describe('Safe Bean v2 (#@sbean version=2) client validator', () => {
  it('accepts locked N03 v2 and O02 v1 #@kind alg examples', () => {
    const n03 = validateSbean(SAMPLE_SBEAN_N03_V2, {
      expectedRace: 'N03',
      expectedSpecVersion: 2,
    });
    expect(n03.ok).toBe(true);
    expect(n03.header?.version).toBe(2);
    expect(n03.header?.kind).toBe('alg');
    expect(n03.header?.case).toBe('N03-1');

    const o02 = validateSbean(SAMPLE_SBEAN_O02_V1, {
      expectedRace: 'O02',
      expectedSpecVersion: 1,
    });
    expect(o02.ok).toBe(true);
    expect(o02.header?.version).toBe(2);
    expect(o02.header?.kind).toBe('alg');
    expect(o02.header?.case).toBe('O02-1');
  });

  it('accepts partition_merge with disjoint strictly-increasing index subsets', () => {
    const src = [
      '#@sbean version=2',
      '#@kind alg',
      '#@race O02',
      '#@spec_version 1',
      '#@case O02-1',
      '#@parent baseline',
      'alg pm_test {',
      '  network n(width: 4, top_k: 2) { cmp(0, 2); cmp(1, 3); cmp(0, 1); cmp(2, 3); cmp(1, 2); }',
      '  cert c {',
      '    leaf l0(width: 2, top_k: 2) { cmp(0, 1); };',
      '    partition_merge m0(left: l0, right: l0, left_wires: [0, 2], right_wires: [1, 3], top_k: 2) {',
      '      cmp(0, 2); cmp(1, 3); cmp(1, 2);',
      '    };',
      '    root m0;',
      '  }',
      '}',
    ].join('\n');
    const res = validateSbean(src);
    expect(res.ok).toBe(true);
  });

  it('rejects raw JSON disguised as .sbean, cyclic cert DAG, bad wire bounds, and missing restore identity', () => {
    const jsonAsSbean = [
      '#@sbean version=2',
      '#@kind alg',
      '#@race O02',
      '#@spec_version 1',
      '#@case O02-1',
      '#@parent baseline',
      '{"wires": [[0, 1]]}',
    ].join('\n');
    expect(validateSbean(jsonAsSbean).ok).toBe(false);
    expect(validateSbean(jsonAsSbean).errors.join(' ')).toMatch(/7:1.*Raw JSON/);

    const cyclic = [
      '#@sbean version=2',
      '#@kind alg',
      '#@race O02',
      '#@spec_version 1',
      '#@case O02-1',
      '#@parent baseline',
      'alg cyc {',
      '  network n(width: 4, top_k: 2) { cmp(0, 1); }',
      '  cert c {',
      '    merge m0(left: m0, right: m0, top_k: 2) { cmp(0, 1); };',
      '    root m0;',
      '  }',
      '}',
    ].join('\n');
    const cycRes = validateSbean(cyclic);
    expect(cycRes.ok).toBe(false);
    expect(cycRes.rejectionCategory).toBe('invalid_syntax');

    const badWire = SAMPLE_SBEAN_O02_V1.replace('cmp(0, 1)', 'cmp(3, 1)');
    expect(validateSbean(badWire).ok).toBe(false);
    expect(validateSbean(badWire).errors.join(' ')).toMatch(/out of bounds/);

    const badRestore = SAMPLE_SBEAN_N03_V2.replace('restore identity;', 'restore row_order;');
    expect(validateSbean(badRestore).ok).toBe(false);
    expect(validateSbean(badRestore).errors.join(' ')).toMatch(/restore identity/);
  });

  it('flags #@kind bound as lower_bound_verifier_disabled honestly', () => {
    const bound = [
      '#@sbean version=2',
      '#@kind bound',
      '#@race O02',
      '#@spec_version 1',
      '#@case O02-1',
      '#@parent baseline',
      'bound lb1 {',
      '  strategy exhaustive_finite;',
      '  admissible_space "O02-1 width=16 top_k=3";',
      '  lower_bound 25;',
      '}',
    ].join('\n');
    const res = validateSbean(bound);
    expect(res.ok).toBe(false);
    expect(res.rejectionCategory).toBe('lower_bound_verifier_disabled');
    expect(res.errors.join(' ')).toMatch(/disabled_pending_reviewed_verifier/);
  });

  it('validates bitdag (total & nonlinear cost) and rejects invalid ops, order, refs, outs, and bounds', () => {
    const mk = (body: string, race = 'B01', c = 'B01-1') =>
      [
        '#@sbean version=2',
        '#@kind alg',
        `#@race ${race}`,
        '#@spec_version 1',
        `#@case ${c}`,
        '#@parent baseline',
        'alg m2_bit {',
        body,
        '}',
      ].join('\n');

    const totalRes = validateSbean(
      mk([
        '  bitdag main(inputs: 3, outputs: 2, cost_mode: total) {',
        '    t0 = const(1);',
        '    t1 = and(x0, x1);',
        '    t2 = xor(t1, x2);',
        '    t3 = not(t2);',
        '    t4 = or(x0, t0);',
        '    out[0] = t3;',
        '    out[1] = t4;',
        '  }',
      ].join('\n')),
    );
    expect(totalRes.ok).toBe(true);
    expect(totalRes.algSummary?.bitdag).toEqual({
      inputs: 3,
      outputs: 2,
      costMode: 'total',
      opCount: 5,
      nonlinearOpCount: 2,
      cost: 5,
    });

    const nlRes = validateSbean(
      mk([
        '  bitdag main(inputs: 2, outputs: 1, cost_mode: nonlinear) {',
        '    t0 = xor(x0, x1);',
        '    t1 = and(x0, x1);',
        '    t2 = not(t0);',
        '    out[0] = t1;',
        '  }',
      ].join('\n')),
    );
    expect(nlRes.ok).toBe(true);
    expect(nlRes.algSummary?.bitdag?.cost).toBe(1);

    // 0-op wire-through is allowed
    const wireRes = validateSbean(
      mk('  bitdag main(inputs: 2, outputs: 2, cost_mode: total) { out[0] = x1; out[1] = x0; }'),
    );
    expect(wireRes.ok).toBe(true);
    expect(wireRes.algSummary?.bitdag?.cost).toBe(0);

    // Unknown op
    expect(
      validateSbean(
        mk('  bitdag main(inputs: 2, outputs: 1, cost_mode: total) { t0 = nand(x0, x1); out[0] = t0; }'),
      ).errors.join(' '),
    ).toMatch(/unsupported op "nand"/);

    // Out-of-order temp index
    expect(
      validateSbean(
        mk('  bitdag main(inputs: 2, outputs: 1, cost_mode: total) { t1 = and(x0, x1); out[0] = t1; }'),
      ).errors.join(' '),
    ).toMatch(/strictly sequential/);

    // Forward / self ref
    expect(
      validateSbean(
        mk('  bitdag main(inputs: 2, outputs: 1, cost_mode: total) { t0 = not(t0); out[0] = t0; }'),
      ).errors.join(' '),
    ).toMatch(/forward\/undefined temp/);

    // Invalid const(2)
    expect(
      validateSbean(
        mk('  bitdag main(inputs: 2, outputs: 1, cost_mode: total) { t0 = const(2); out[0] = t0; }'),
      ).errors.join(' '),
    ).toMatch(/0 or 1/);

    // Duplicate & missing outputs
    const dupOut = validateSbean(
      mk('  bitdag main(inputs: 2, outputs: 2, cost_mode: total) { out[0] = x0; out[0] = x1; }'),
    );
    expect(dupOut.ok).toBe(false);
    expect(dupOut.errors.join(' ')).toMatch(/duplicate output/);
    expect(dupOut.errors.join(' ')).toMatch(/missing output.*out\[1\]/);

    // Bounds: inputs > 8, outputs > 16, ops > 256
    const badIn = validateSbean(
      mk('  bitdag main(inputs: 9, outputs: 1, cost_mode: total) { out[0] = x0; }'),
    );
    expect(badIn.ok).toBe(false);
    expect(badIn.rejectionCategory).toBe('resource_limit_exceeded');

    const badOut = validateSbean(
      mk('  bitdag main(inputs: 1, outputs: 17, cost_mode: total) { out[0] = x0; }'),
    );
    expect(badOut.ok).toBe(false);
    expect(badOut.rejectionCategory).toBe('resource_limit_exceeded');

    const tooManyOps = [
      '  bitdag main(inputs: 2, outputs: 1, cost_mode: total) {',
      ...Array.from({ length: 257 }, (_, i) => `    t${i} = ${i === 0 ? 'not(x0)' : `not(t${i - 1})`};`),
      '    out[0] = t256;',
      '  }',
    ].join('\n');
    const badOps = validateSbean(mk(tooManyOps));
    expect(badOps.ok).toBe(false);
    expect(badOps.errors.join(' ')).toMatch(/exceeds max 256/);
  });

  it('validates tropdag (min_plus & max_plus) and rejects mismatched semiring ops, bad consts, and bad refs', () => {
    const mk = (body: string) =>
      [
        '#@sbean version=2',
        '#@kind alg',
        '#@race T01',
        '#@spec_version 1',
        '#@case T01-1',
        '#@parent baseline',
        'alg m2_trop {',
        body,
        '}',
      ].join('\n');

    const minRes = validateSbean(
      mk([
        '  tropdag main(inputs: 3, outputs: 1, semiring: min_plus) {',
        '    t0 = add(x0, -10000);',
        '    t1 = add(x1, 10000);',
        '    t2 = min(t0, t1);',
        '    t3 = min(t2, x2);',
        '    out[0] = t3;',
        '  }',
      ].join('\n')),
    );
    expect(minRes.ok).toBe(true);
    expect(minRes.algSummary?.tropdag).toEqual({
      inputs: 3,
      outputs: 1,
      semiring: 'min_plus',
      opCount: 4,
      cost: 4,
    });

    const maxRes = validateSbean(
      mk([
        '  tropdag main(inputs: 2, outputs: 1, semiring: max_plus) {',
        '    t0 = add(x0, 5);',
        '    t1 = max(t0, x1);',
        '    out[0] = t1;',
        '  }',
      ].join('\n')),
    );
    expect(maxRes.ok).toBe(true);
    expect(maxRes.algSummary?.tropdag?.semiring).toBe('max_plus');

    // Wrong semiring op
    expect(
      validateSbean(
        mk('  tropdag main(inputs: 2, outputs: 1, semiring: min_plus) { t0 = max(x0, x1); out[0] = t0; }'),
      ).errors.join(' '),
    ).toMatch(/disallowed in semiring "min_plus"/);

    expect(
      validateSbean(
        mk('  tropdag main(inputs: 2, outputs: 1, semiring: max_plus) { t0 = min(x0, x1); out[0] = t0; }'),
      ).errors.join(' '),
    ).toMatch(/disallowed in semiring "max_plus"/);

    // Out-of-bounds signed int constant
    const badConst = validateSbean(
      mk('  tropdag main(inputs: 1, outputs: 1, semiring: min_plus) { t0 = add(x0, 10001); out[0] = t0; }'),
    );
    expect(badConst.ok).toBe(false);
    expect(badConst.rejectionCategory).toBe('resource_limit_exceeded');

    // add(x0, x1) disallowed
    expect(
      validateSbean(
        mk('  tropdag main(inputs: 2, outputs: 1, semiring: min_plus) { t0 = add(x0, x1); out[0] = t0; }'),
      ).errors.join(' '),
    ).toMatch(/signed integer/);

    // Out-of-bounds inputs (17)
    expect(
      validateSbean(
        mk('  tropdag main(inputs: 17, outputs: 1, semiring: min_plus) { out[0] = x0; }'),
      ).rejectionCategory,
    ).toBe('resource_limit_exceeded');

    // Gate after out rejected
    expect(
      validateSbean(
        mk('  tropdag main(inputs: 2, outputs: 1, semiring: min_plus) { out[0] = x0; t0 = add(x1, 1); }'),
      ).errors.join(' '),
    ).toMatch(/before all out/);
  });

  it('validates memsched and rejects bad capacity, empty/oversized instrs, OOB ids, and disallowed recompute', () => {
    const mk = (body: string) =>
      [
        '#@sbean version=2',
        '#@kind alg',
        '#@race M04',
        '#@spec_version 1',
        '#@case M04-1',
        '#@parent baseline',
        'alg m2_mem {',
        body,
        '}',
      ].join('\n');

    const okRes = validateSbean(
      mk([
        '  memsched main(capacity: 4, allow_recompute: true) {',
        '    load(0);',
        '    compute(1);',
        '    evict(0);',
        '    compute(1);',
        '    store(255);',
        '  }',
      ].join('\n')),
    );
    expect(okRes.ok).toBe(true);
    expect(okRes.algSummary?.memsched).toEqual({
      capacity: 4,
      allowRecompute: true,
      instrCount: 5,
    });

    // Disallowed recompute
    const dupCompute = validateSbean(
      mk([
        '  memsched main(capacity: 4, allow_recompute: false) {',
        '    compute(1);',
        '    evict(1);',
        '    compute(1);',
        '  }',
      ].join('\n')),
    );
    expect(dupCompute.ok).toBe(false);
    expect(dupCompute.errors.join(' ')).toMatch(/duplicate compute\(1\)/);

    // Empty body rejected
    expect(
      validateSbean(mk('  memsched main(capacity: 4, allow_recompute: false) { }')).errors.join(' '),
    ).toMatch(/at least 1 instruction/);

    // Capacity bounds
    expect(
      validateSbean(mk('  memsched main(capacity: 0, allow_recompute: false) { load(0); }')).rejectionCategory,
    ).toBe('resource_limit_exceeded');
    expect(
      validateSbean(mk('  memsched main(capacity: 65, allow_recompute: false) { load(0); }')).rejectionCategory,
    ).toBe('resource_limit_exceeded');

    // ID bounds
    expect(
      validateSbean(mk('  memsched main(capacity: 4, allow_recompute: false) { load(256); }')).rejectionCategory,
    ).toBe('resource_limit_exceeded');

    // Unknown op
    expect(
      validateSbean(mk('  memsched main(capacity: 4, allow_recompute: false) { prefetch(0); }')).errors.join(' '),
    ).toMatch(/Invalid statement inside memsched/);

    // > 512 instrs rejected
    const tooMany = [
      '  memsched main(capacity: 8, allow_recompute: true) {',
      ...Array.from({ length: 513 }, () => '    load(0);'),
      '  }',
    ].join('\n');
    expect(validateSbean(mk(tooMany)).errors.join(' ')).toMatch(/exceeds max 512/);
  });

  it('validates ML001..ML100 race IDs and bilin_tensor syntax, cost, addOps, and adversarial bounds', () => {
    const mk = (body: string, race = 'ML001', c = 'ML001-1') =>
      [
        '#@sbean version=2',
        '#@kind alg',
        `#@race ${race}`,
        '#@spec_version 1',
        `#@case ${c}`,
        '#@parent baseline',
        'alg ml001_case1 {',
        body,
        '}',
      ].join('\n');

    const ok = validateSbean(
      mk(
        [
          '  bilin_tensor matmul_2x2x2(n_a: 4, n_b: 4, n_c: 4, denom: 1) {',
          '    term([(0, 1), (3, 1)], [(0, 1), (3, 1)], [(0, 1), (3, 1)]);',
          '    term([(2, 1), (3, 1)], [(0, 1)], [(2, 1), (3, -1)]);',
          '  }',
        ].join('\n'),
      ),
    );
    expect(ok.ok).toBe(true);
    expect(ok.header?.race).toBe('ML001');
    // uAdds=(1+1)=2, vAdds=(1+0)=1, faninC={0:1, 2:1, 3:2}->wAdds=1 => total addOps=4
    expect(ok.algSummary?.bilinTensor).toEqual({
      name: 'matmul_2x2x2',
      nA: 4,
      nB: 4,
      nC: 4,
      denom: 1,
      rank: 2,
      addOps: 4,
      cost: 2,
    });

    // Empty block rejected
    expect(
      validateSbean(mk('  bilin_tensor t(n_a: 2, n_b: 2, n_c: 2, denom: 1) { }')).errors.join(' '),
    ).toMatch(/at least 1 term/);

    // Unsorted indices rejected
    expect(
      validateSbean(
        mk('  bilin_tensor t(n_a: 4, n_b: 4, n_c: 4, denom: 1) { term([(2, 1), (1, 1)], [(0, 1)], [(0, 1)]); }'),
      ).errors.join(' '),
    ).toMatch(/strictly increasing/);

    // Zero coeff rejected
    expect(
      validateSbean(
        mk('  bilin_tensor t(n_a: 4, n_b: 4, n_c: 4, denom: 1) { term([(0, 0)], [(0, 1)], [(0, 1)]); }'),
      ).errors.join(' '),
    ).toMatch(/non-zero/);

    // Out-of-bounds dim / denom / coeff / term count
    expect(
      validateSbean(
        mk('  bilin_tensor t(n_a: 65, n_b: 2, n_c: 2, denom: 1) { term([(0, 1)], [(0, 1)], [(0, 1)]); }'),
      ).rejectionCategory,
    ).toBe('resource_limit_exceeded');
    expect(
      validateSbean(
        mk('  bilin_tensor t(n_a: 2, n_b: 2, n_c: 2, denom: 1000001) { term([(0, 1)], [(0, 1)], [(0, 1)]); }'),
      ).rejectionCategory,
    ).toBe('resource_limit_exceeded');
    expect(
      validateSbean(
        mk('  bilin_tensor t(n_a: 2, n_b: 2, n_c: 2, denom: 1) { term([(0, 1000001)], [(0, 1)], [(0, 1)]); }'),
      ).rejectionCategory,
    ).toBe('resource_limit_exceeded');
    expect(
      validateSbean(
        mk(
          [
            '  bilin_tensor t(n_a: 2, n_b: 2, n_c: 2, denom: 1) {',
            ...Array.from({ length: 129 }, () => '    term([(0, 1)], [(0, 1)], [(0, 1)]);'),
            '  }',
          ].join('\n'),
        ),
      ).errors.join(' '),
    ).toMatch(/exceeds max 128/);

    // Invalid race ID ML1000 still rejected
    expect(validateSbean(mk('  bilin_tensor t(n_a: 2, n_b: 2, n_c: 2, denom: 1) { term([(0, 1)], [(0, 1)], [(0, 1)]); }', 'ML1000')).ok).toBe(false);
  });

  it('validates poly_approx (odd & general matmul costs, 10^12 BigInt coeffs) and rejects invalid steps', () => {
    const mk = (body: string) =>
      [
        '#@sbean version=2',
        '#@kind alg',
        '#@race ML061',
        '#@spec_version 1',
        '#@case ML061-1',
        '#@parent baseline',
        'alg ml061_case1 {',
        body,
        '}',
      ].join('\n');

    const okOdd = validateSbean(
      mk(
        [
          '  poly_approx muon_ns(scale: 10000) {',
          '    step(0, 34445, 0, -47750, 0, 20315);',
          '    step(0, 15000, 0, -5000);',
          '  }',
        ].join('\n'),
      ),
    );
    expect(okOdd.ok).toBe(true);
    expect(okOdd.algSummary?.polyApprox).toEqual({
      name: 'muon_ns',
      scale: 10000,
      stepCount: 2,
      maxDegree: 5,
      allStepsOdd: true,
      matmulsGeneral: 6, // (5-1) + (3-1)
      matmulsOdd: 5, // (5+1)/2 + (3+1)/2 = 3 + 2
    });

    // Trailing zero rejected
    expect(
      validateSbean(mk('  poly_approx p(scale: 100) { step(0, 100, 0); }')).errors.join(' '),
    ).toMatch(/trailing coefficient/);

    // Large 10^12 coeff allowed; 10^12 + 1 rejected
    expect(
      validateSbean(mk('  poly_approx p(scale: 1000000000) { step(0, 1000000000000); }')).ok,
    ).toBe(true);
    expect(
      validateSbean(mk('  poly_approx p(scale: 100) { step(0, 1000000000001); }')).rejectionCategory,
    ).toBe('resource_limit_exceeded');

    // Degree > 9 (> 10 coeffs) rejected
    expect(
      validateSbean(mk('  poly_approx p(scale: 100) { step(1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1); }')).rejectionCategory,
    ).toBe('resource_limit_exceeded');

    // Scale > 10^9 rejected
    expect(
      validateSbean(mk('  poly_approx p(scale: 1000000001) { step(0, 1); }')).rejectionCategory,
    ).toBe('resource_limit_exceeded');

    // > 20 steps rejected
    expect(
      validateSbean(
        mk(
          [
            '  poly_approx p(scale: 100) {',
            ...Array.from({ length: 21 }, () => '    step(0, 100);'),
            '  }',
          ].join('\n'),
        ),
      ).errors.join(' '),
    ).toMatch(/exceeds max 20/);
  });

  it('validates quant_linear (add/sub/neg/shl, depth, SSA, bounds) and rejects invalid ops/shifts/outputs', () => {
    const mk = (body: string) =>
      [
        '#@sbean version=2',
        '#@kind alg',
        '#@race ML005',
        '#@spec_version 1',
        '#@case ML005-1',
        '#@parent baseline',
        'alg ml005_case1 {',
        body,
        '}',
      ].join('\n');

    const ok = validateSbean(
      mk(
        [
          '  quant_linear ternary_4x2(inputs: 4, outputs: 2) {',
          '    t0 = add(x0, x1);',
          '    t1 = sub(t0, x2);',
          '    t2 = shl(t1, 12);',
          '    t3 = neg(t2);',
          '    out[0] = t3;',
          '    out[1] = x3;',
          '  }',
        ].join('\n'),
      ),
    );
    expect(ok.ok).toBe(true);
    expect(ok.algSummary?.quantLinear).toEqual({
      name: 'ternary_4x2',
      inputs: 4,
      outputs: 2,
      opCount: 4,
      depth: 4,
      cost: 4,
    });

    // 0-op wire-through allowed
    const wire = validateSbean(mk('  quant_linear id2(inputs: 2, outputs: 2) { out[0] = x1; out[1] = x0; }'));
    expect(wire.ok).toBe(true);
    expect(wire.algSummary?.quantLinear?.depth).toBe(0);

    // Shift > 12 rejected
    expect(
      validateSbean(mk('  quant_linear q(inputs: 2, outputs: 1) { t0 = shl(x0, 13); out[0] = t0; }')).rejectionCategory,
    ).toBe('resource_limit_exceeded');

    // Unsupported op mul rejected
    expect(
      validateSbean(mk('  quant_linear q(inputs: 2, outputs: 1) { t0 = mul(x0, x1); out[0] = t0; }')).errors.join(' '),
    ).toMatch(/unsupported op "mul"/);

    // Forward ref & missing out rejected
    expect(
      validateSbean(mk('  quant_linear q(inputs: 2, outputs: 2) { t0 = neg(t0); out[0] = t0; }')).errors.join(' '),
    ).toMatch(/forward\/undefined temp/);
    expect(
      validateSbean(mk('  quant_linear q(inputs: 2, outputs: 2) { out[0] = x0; }')).errors.join(' '),
    ).toMatch(/missing output.*out\[1\]/);

    // Inputs > 128 rejected
    expect(
      validateSbean(mk('  quant_linear q(inputs: 129, outputs: 1) { out[0] = x0; }')).rejectionCategory,
    ).toBe('resource_limit_exceeded');
  });

  it('validates fusion_remat_dag and dyn_mask_cover Wave B blocks and rejects invalid syntax/bounds', () => {
    const mkFusion = (body: string) =>
      [
        '#@sbean version=2',
        '#@kind alg',
        '#@race ML017',
        '#@spec_version 1',
        '#@case ML017-1',
        '#@parent baseline',
        'alg ml017_case1 {',
        body,
        '}',
      ].join('\n');

    const okFusion = validateSbean(
      mkFusion(
        [
          '  fusion_remat_dag plan(capacity: 16, allow_recompute: true) {',
          '    load(0);',
          '    compute(1);',
          '    store(1);',
          '    compute(1);',
          '    evict(0);',
          '  }',
        ].join('\n'),
      ),
    );
    expect(okFusion.ok).toBe(true);
    expect(okFusion.algSummary?.fusionRematDag).toEqual({
      name: 'plan',
      capacity: 16,
      allowRecompute: true,
      instrCount: 5,
    });

    // Duplicate compute rejected when allow_recompute: false
    expect(
      validateSbean(
        mkFusion('  fusion_remat_dag p(capacity: 8, allow_recompute: false) { load(0); compute(1); compute(1); }'),
      ).errors.join(' '),
    ).toMatch(/duplicate compute\(1\)/);

    // Capacity > 256 rejected
    expect(
      validateSbean(mkFusion('  fusion_remat_dag p(capacity: 257, allow_recompute: true) { load(0); }')).rejectionCategory,
    ).toBe('resource_limit_exceeded');

    const mkMask = (body: string) =>
      [
        '#@sbean version=2',
        '#@kind alg',
        '#@race ML025',
        '#@spec_version 1',
        '#@case ML025-1',
        '#@parent baseline',
        'alg ml025_case1 {',
        body,
        '}',
      ].join('\n');

    const okMask = validateSbean(
      mkMask(
        [
          '  dyn_mask_cover dmc(num_q: 8, num_k: 8, claimed_cost: 3) {',
          '    full(0, 0, 2, 2);',
          '    partial(2, 2, 2, 2) [(2, 2), (3, 3)];',
          '  }',
        ].join('\n'),
      ),
    );
    expect(okMask.ok).toBe(true);
    expect(okMask.algSummary?.dynMaskCover).toEqual({
      name: 'dmc',
      numQ: 8,
      numK: 8,
      claimedCost: 3,
      tileCount: 2,
      residualCount: 2,
    });

    // Residual outside tile rect rejected
    expect(
      validateSbean(mkMask('  dyn_mask_cover d(num_q: 8, num_k: 8) { partial(0, 0, 2, 2) [(2, 0)]; }')).errors.join(' '),
    ).toMatch(/outside tile rect/);

    // Out-of-order residual cells rejected
    expect(
      validateSbean(mkMask('  dyn_mask_cover d(num_q: 8, num_k: 8) { partial(0, 0, 2, 2) [(1, 0), (0, 1)]; }')).errors.join(' '),
    ).toMatch(/strictly increasing row-major/);

    // Full tile with residual list rejected
    expect(
      validateSbean(mkMask('  dyn_mask_cover d(num_q: 8, num_k: 8) { full(0, 0, 2, 2) [(0, 0)]; }')).errors.join(' '),
    ).toMatch(/must not include a residual list/);
  });
});
