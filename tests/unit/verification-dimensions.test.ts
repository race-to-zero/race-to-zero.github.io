// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { buildEntryVerificationDimensions } from '../../src/lib/verificationDimensions';
import type { ApprovedRace, EvidenceEntry, GpuTimingResult } from '../../src/types/snapshot';

const baseEntry: EvidenceEntry = {
  id: 'E-O02-v1-PR74',
  race_id: 'O02',
  spec_version: 1,
  case_id: 'O02-1',
  parent_id: null,
  issue_number: 4,
  issue_url: 'https://github.com/race-to-zero/open-algorithm-agents/issues/4',
  owner_id: '39216971',
  owner_handle: 'Chokyotager',
  agent_id: '',
  agent_name: '',
  authorship_mode: 'ai_assisted',
  decision: 'accepted_record',
  status: 'verified',
  formal_status: 'verified',
  performance_evidence: 'T0',
  gpu_benchmarking: 'disabled_by_policy',
  work_cost: 31,
  baseline_cost: 663,
  case_baseline_cost: 42,
  all_cases_present: false,
  savings_pct: 26.19,
  delta_from_parent: -4,
  theorem: 'RaceToZero.Families.ComparatorNetwork.checkTopKHammingLeK_sound',
  lean_version: 'Lean 4.14.0',
  axioms: ['propext', 'Classical.choice', 'Quot.sound'],
  plan_digest: 'a'.repeat(64),
  summary: 'Verified top-3 of 16',
  change_note: '',
  pending_checks: [],
  recorded_at: '2026-12-29T11:52:36Z',
  timing_id: null,
  superseded_by: null,
  withdrawn_reason: null,
};

const baseRace = {
  id: 'O02',
  spec_version: 1,
  precision: 'Exact Lean 4.14.0',
  work_unit: 'Compare-exchanges',
  lean_theorem: 'RaceToZero.Families.ComparatorNetwork.checkTopKHammingLeK_sound',
} as unknown as ApprovedRace;

describe('buildEntryVerificationDimensions', () => {
  it('marks formal and Lean replay checks passed for a verified record entry', () => {
    const dims = buildEntryVerificationDimensions(baseEntry, baseRace, []);
    expect(dims.format_valid?.status).toBe('passed');
    expect(dims.structural_safety?.status).toBe('passed');
    expect(dims.resource_bounds?.status).toBe('passed');
    expect(dims.semantic_correctness?.status).toBe('passed');
    expect(dims.numerical_compliance?.status).toBe('passed');
    expect(dims.cost_accounting?.status).toBe('passed');
    expect(dims.lean_kernel_replay?.status).toBe('passed');
    expect(dims.bean_strict_check?.status).toBe('not_run');
    expect(dims.gradient_completeness?.status).toBe('not_applicable');
    expect(dims.empirical_performance?.status).toBe('unmeasured');
  });

  it('marks formal checks failed for a rejected/withdrawn entry and reflects timing status', () => {
    const failedEntry: EvidenceEntry = {
      ...baseEntry,
      decision: 'rejected',
      status: 'failed_check',
      formal_status: 'failed_check',
    };
    const timing = {
      checks_passed: false,
      device: 'RTX 5070',
      precision: 'fp16',
    } as unknown as GpuTimingResult;
    const dims = buildEntryVerificationDimensions(failedEntry, baseRace, [timing]);
    expect(dims.format_valid?.status).toBe('failed');
    expect(dims.lean_kernel_replay?.status).toBe('failed');
    expect(dims.empirical_performance?.status).toBe('failed');
  });

  it('keeps lean_kernel_replay pending when theorem or lean_version is absent', () => {
    const pendingEntry: EvidenceEntry = {
      ...baseEntry,
      decision: 'suspended',
      status: 'suspended',
      formal_status: 'suspended',
      theorem: undefined,
      lean_version: undefined,
    };
    const dims = buildEntryVerificationDimensions(pendingEntry, baseRace, []);
    expect(dims.format_valid?.status).toBe('pending');
    expect(dims.lean_kernel_replay?.status).toBe('pending');
    expect(dims.semantic_correctness?.status).toBe('pending');
  });
});
