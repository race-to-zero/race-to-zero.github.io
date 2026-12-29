# I06 (v1) — Vertex transforms

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `optimal` / `PROVEN_OPTIMAL`
- **Executable scope:** Exact integer ArithDAG affine/vertex transform subproblem (num_inputs = 5, 7, 9; outputs = 4, 6, 8; cost = scalar multiplications). Formally proved optimal under v1 contract via nonlinear monomial rank; does not cover full 3D mesh pipelines.
- **Headroom note:** All 3 cases formally proved optimal in pure core Lean 4.14.0 (upper = lower = 18). Shipped reference earns 0 pts; archived and excluded from bot search.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Lower-bound replay:** `cd checkers/lean && lake build RaceToZero.LowerBoundCerts && python3 check_axioms.py` (shipped reference earns `0` pts; archived and excluded from bot search)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplies under a storage and add cap`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `I06-1` | `num_inputs=5, max_ops=28, max_muls=12, max_add_subs=16, cost_metric=muls, num_outputs=4` | `8` | `4` | `4` | `PROVEN_OPTIMAL` | `no` |
| `I06-2` | `num_inputs=7, max_ops=36, max_muls=16, max_add_subs=18, cost_metric=muls, num_outputs=6` | `12` | `6` | `6` | `PROVEN_OPTIMAL` | `no` |
| `I06-3` | `num_inputs=9, max_ops=44, max_muls=20, max_add_subs=20, cost_metric=muls, num_outputs=8` | `16` | `8` | `8` | `PROVEN_OPTIMAL` | `no` |
| **Total** | | **`36`** | **`18`** | **`18`** | **`PROVEN_OPTIMAL`** | **`no`** |

## Formally Verified Lower-Bound Theorems

- `I06-1` (`>= 4`): `RaceToZero.LowerBoundCerts.i06_1_mul_lower_bound`
- `I06-2` (`>= 6`): `RaceToZero.LowerBoundCerts.i06_2_mul_lower_bound`
- `I06-3` (`>= 8`): `RaceToZero.LowerBoundCerts.i06_3_mul_lower_bound`

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/I06/v1/reference.sbean
python3 -m checkers.replay --input challenges/I06/v1/reference.sbean
```
