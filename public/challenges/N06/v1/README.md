# N06 (v1) — Squared distance matrix

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `optimal` / `PROVEN_OPTIMAL`
- **Executable scope:** Exact integer ArithDAG pairwise squared-difference subproblem (num_inputs = 3, 4, 5; outputs = 3, 6, 10 quadratic polynomials; cost = scalar multiplications). Formally proved optimal under v1 contract via nonlinear monomial rank; does not cover full N x D matrices.
- **Headroom note:** All 3 cases formally proved optimal in pure core Lean 4.14.0 (upper = lower = 19). Shipped reference earns 0 pts; archived and excluded from bot search.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Lower-bound replay:** `cd checkers/lean && lake build RaceToZero.LowerBoundCerts && python3 check_axioms.py` (shipped reference earns `0` pts; archived and excluded from bot search)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Multiplications with an addition cap`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `N06-1` | `num_inputs=3, max_ops=30, max_muls=13, max_add_subs=18, cost_metric=muls, num_outputs=3` | `9` | `3` | `3` | `PROVEN_OPTIMAL` | `no` |
| `N06-2` | `num_inputs=4, max_ops=48, max_muls=22, max_add_subs=24, cost_metric=muls, num_outputs=6` | `18` | `6` | `6` | `PROVEN_OPTIMAL` | `no` |
| `N06-3` | `num_inputs=5, max_ops=72, max_muls=34, max_add_subs=32, cost_metric=muls, num_outputs=10` | `30` | `10` | `10` | `PROVEN_OPTIMAL` | `no` |
| **Total** | | **`57`** | **`19`** | **`19`** | **`PROVEN_OPTIMAL`** | **`no`** |

## Formally Verified Lower-Bound Theorems

- `N06-1` (`>= 3`): `RaceToZero.LowerBoundCerts.n06_1_mul_lower_bound`
- `N06-2` (`>= 6`): `RaceToZero.LowerBoundCerts.n06_2_mul_lower_bound`
- `N06-3` (`>= 10`): `RaceToZero.LowerBoundCerts.n06_3_mul_lower_bound`

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/N06/v1/reference.sbean
python3 -m checkers.replay --input challenges/N06/v1/reference.sbean
```
