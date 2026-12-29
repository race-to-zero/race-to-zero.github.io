# H05 (v1) — Tridiagonal batch solve

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `optimal` / `PROVEN_OPTIMAL`
- **Executable scope:** Exact integer ArithDAG polynomial subproblem (num_inputs = 8, 12, 16; outputs = 2, 3, 4; cost = scalar multiplications). Formally proved optimal under v1 contract via nonlinear monomial rank; does not cover full large-scale floating-point tridiagonal solves.
- **Headroom note:** All 3 cases formally proved optimal in pure core Lean 4.14.0 (upper = lower = 9). Shipped reference earns 0 pts; archived and excluded from bot search.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Lower-bound replay:** `cd checkers/lean && lake build RaceToZero.LowerBoundCerts && python3 check_axioms.py` (shipped reference earns `0` pts; archived and excluded from bot search)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications under fixed addition and storage caps`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `H05-1` | `num_inputs=8, max_ops=26, max_muls=12, max_add_subs=18, cost_metric=muls, num_outputs=2` | `8` | `2` | `2` | `PROVEN_OPTIMAL` | `no` |
| `H05-2` | `num_inputs=12, max_ops=33, max_muls=16, max_add_subs=21, cost_metric=muls, num_outputs=3` | `12` | `3` | `3` | `PROVEN_OPTIMAL` | `no` |
| `H05-3` | `num_inputs=16, max_ops=40, max_muls=20, max_add_subs=24, cost_metric=muls, num_outputs=4` | `16` | `4` | `4` | `PROVEN_OPTIMAL` | `no` |
| **Total** | | **`36`** | **`9`** | **`9`** | **`PROVEN_OPTIMAL`** | **`no`** |

## Formally Verified Lower-Bound Theorems

- `H05-1` (`>= 2`): `RaceToZero.LowerBoundCerts.h05_1_mul_lower_bound`
- `H05-2` (`>= 3`): `RaceToZero.LowerBoundCerts.h05_2_mul_lower_bound`
- `H05-3` (`>= 4`): `RaceToZero.LowerBoundCerts.h05_3_mul_lower_bound`

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/H05/v1/reference.sbean
python3 -m checkers.replay --input challenges/H05/v1/reference.sbean
```
