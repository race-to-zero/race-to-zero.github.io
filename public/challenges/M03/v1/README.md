# M03 · Fixed ternary GEMV (v1)

- **Domain / Family:** `ml` / Matrix kernels
- **Operational status:** `draft` (closed; never auto-activated)
- **Live maturity level:** `3` (`FORMALISED`) · target `3` (`FORMALISED`)
- **Requires backward:** `False`
- **Cost metric:** `Binary additions and subtractions` (`timing_only=False`)
- **Accepted kinds:** `json_plan, bean, cbean`

## Task
Share signed partial sums across output rows of a supplied ternary matrix.

## Required Result
Reproduce the entire integer coefficient matrix. No overflow in the declared input range.

## Tutorial Anchor & Companion Artifacts
- Unranked tutorial `demo-ternary` (`M03-1`, 16x32 exact integer matrix): baseline **80** ops, worked example **48** ops.
- Core Lean tutorial checker: `checkers/lean/RaceToZero/M03.lean`.
- Package `.sbean` artifacts (`reference.sbean`, `baseline.sbean`, `examples/candidate_48ops.sbean`, `tests/wrong_math.sbean`, `tests/compute_bomb.sbean`) are owned by Bean/sbean integration; package Lean artifacts (`contract.lean`, `checker.lean`) are owned by Lean formalisation.
- **Important:** `maturity_level` is strictly separate from `activation_status = "draft"`. Live maturity is computed dynamically by `python3 -m challenges.coverage.generate_coverage`.

## Blockers Before Activation
- Generalized competitive ternary matrices (M03-1 16x32, M03-2 32x64, M03-3 64x128) and bounded-width signed overflow limits not yet frozen.
- Strict Bean 0.5.3 Lean verification unavailable on host (host Lean 4.14.0 vs Bean pinned v4.36.0; wheel omits lean/ workspace).
- Requires two independent reviewer sign-offs and founder launch approval before moving activation_status from 'draft' to 'open'.
