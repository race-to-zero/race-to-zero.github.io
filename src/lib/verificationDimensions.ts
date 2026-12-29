// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import type { ApprovedRace, EvidenceEntry, GpuTimingResult } from '../types/snapshot';

export interface VerificationDimensionEntry {
  status: string;
  label?: string;
  method?: string;
  evidence?: string;
  detail?: string;
}

/**
 * Builds the authoritative 10-dimension verification status map for a single
 * discovery entry so VerifyDrawer and the entry page always show identical checks.
 */
export function buildEntryVerificationDimensions(
  entry: EvidenceEntry,
  race: ApprovedRace | null,
  timings: GpuTimingResult[],
): Record<string, VerificationDimensionEntry> {
  const formalStatus = (entry.formal_status ?? entry.status ?? '').trim().toLowerCase();
  const formalPassed = formalStatus === 'verified' || entry.decision === 'accepted_record';
  const formalFailed = ['failed_check', 'rejected', 'withdrawn'].includes(formalStatus);
  const dimStatus = formalPassed ? 'passed' : formalFailed ? 'failed' : 'pending';
  const latestTiming = timings.length > 0 ? timings[timings.length - 1] : null;
  const theorem = entry.theorem ?? race?.lean_theorem ?? null;
  const leanReplayMethod = entry.lean_version
    ? `${entry.lean_version} (${theorem ?? 'replay'})`
    : race?.lean_theorem
      ? `Lean 4.14.0 (${race.lean_theorem})`
      : 'Pinned Lean 4.14.0 theorem & axiom audit';

  return {
    format_valid: {
      status: dimStatus,
      label: 'Format validated',
      method: 'Strict .sbean parser',
    },
    structural_safety: {
      status: dimStatus,
      label: 'Structural safety gate',
      method: 'Positive AST allowlist',
    },
    resource_bounds: {
      status: dimStatus,
      label: 'Resource bounds',
      method: 'Loop depth, trip counts, expanded ops & memory caps',
    },
    bean_strict_check: {
      status: 'not_run',
      label: 'Bean strict check',
      method: 'Direct .sbean lowering (compilation != proof)',
    },
    semantic_correctness: {
      status: theorem ? dimStatus : 'pending',
      label: 'Mathematical correctness',
      method: theorem ?? 'Exact contract replay against frozen inputs',
    },
    numerical_compliance: {
      status: dimStatus,
      label: 'Numerical compliance',
      method: race?.precision ?? 'Exact discrete arithmetic (Lean 4.14.0)',
    },
    gradient_completeness: {
      status: 'not_applicable',
      label: 'Gradient completeness',
      method: 'Forward / non-gradient contract',
    },
    cost_accounting: {
      status: entry.work_cost !== null ? dimStatus : 'pending',
      label: 'Cost accounting',
      method: race?.work_unit ?? 'Frozen work metric',
    },
    lean_kernel_replay: {
      status: entry.theorem && entry.lean_version ? dimStatus : 'pending',
      label: 'Lean 4 kernel replay',
      method: leanReplayMethod,
    },
    empirical_performance: {
      status: latestTiming ? (latestTiming.checks_passed ? 'passed' : 'failed') : 'unmeasured',
      label: 'Empirical GPU performance',
      method: latestTiming
        ? `${latestTiming.device} (${latestTiming.precision})`
        : 'Separate paired timing (planned)',
    },
  };
}
