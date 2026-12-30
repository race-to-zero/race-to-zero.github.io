// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { validateSbean } from '../../src/lib/sbean-core';

describe('Wave D and P1 GraphElimination Safe Bean v2 parsing', () => {
  it('accepts valid poly_dag_approx submissions', () => {
    const src = `#@sbean version=2
#@kind alg
#@race ML063
#@spec_version 1
#@case ML063-1
#@parent baseline
alg ml063_ref {
  poly_dag_approx main(outputs: 1) {
    n0 = var();
    n1 = mul(n0, n0);
    n2 = mul(n1, n0);
    n3 = lincomb([(n0, 3, 2), (n2, -1, 2)]);
    out[0] = n3;
  }
}
`;
    const res = validateSbean(src);
    expect(res.ok, res.errors.join('; ')).toBe(true);
    expect(res.algSummary?.polyDagApprox).toEqual({
      name: 'main',
      outputs: 1,
      nodeCount: 4,
      mulCount: 2,
    });
  });

  it('accepts valid hier_schedule and rejects recompute when disabled', () => {
    const okSrc = `#@sbean version=2
#@kind alg
#@race ML083
#@spec_version 1
#@case ML083-1
#@parent baseline
alg ml083_ref {
  hier_schedule main(reg_capacity: 10, sram_capacity: 16, allow_recompute: true) {
    hbm_load(0);
    sram_load(0);
    compute(1);
    recompute(1);
    sram_store(1);
    hbm_store(1);
  }
}
`;
    const res = validateSbean(okSrc);
    expect(res.ok, res.errors.join('; ')).toBe(true);
    expect(res.algSummary?.hierSchedule?.instrCount).toBe(6);

    const badSrc = okSrc.replace('allow_recompute: true', 'allow_recompute: false');
    const badRes = validateSbean(badSrc);
    expect(badRes.ok).toBe(false);
  });

  it('accepts valid comm_comp_schedule with send and exec events', () => {
    const src = `#@sbean version=2
#@kind alg
#@race ML084
#@spec_version 1
#@case ML084-1
#@parent baseline
alg ml084_ref {
  comm_comp_schedule main(ranks: 3, chunks: 6, tasks: 6) {
    send(0 -> 1, chunk: 0, start: 0, dur: 3);
    exec(rank: 0, task: 0, start: 0, dur: 4);
  }
}
`;
    const res = validateSbean(src);
    expect(res.ok, res.errors.join('; ')).toBe(true);
    expect(res.algSummary?.commCompSchedule?.eventCount).toBe(2);

    const selfLoop = src.replace('send(0 -> 1,', 'send(0 -> 0,');
    expect(validateSbean(selfLoop).ok).toBe(false);
  });

  it('accepts valid AD01 and SP01 graph_elim submissions and rejects duplicate vertices', () => {
    const ad = `#@sbean version=2
#@kind alg
#@race AD01
#@spec_version 1
#@case AD01-1
#@parent baseline
alg ad01_ref {
  graph_elim main(mode: jacobian) {
    order [2, 3, 4, 5, 6];
  }
}
`;
    const sp = `#@sbean version=2
#@kind alg
#@race SP01
#@spec_version 1
#@case SP01-1
#@parent baseline
alg sp01_ref {
  graph_elim main(mode: fill_in) {
    order [0, 2, 6, 8, 1, 3, 5, 7, 4];
  }
}
`;
    expect(validateSbean(ad).ok).toBe(true);
    expect(validateSbean(sp).ok).toBe(true);
    expect(validateSbean(ad.replace('[2, 3, 4, 5, 6]', '[2, 2, 3]')).ok).toBe(false);
  });
});
