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
});
