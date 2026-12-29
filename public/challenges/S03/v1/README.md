# S03 (v1) — Affine recurrence

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `optimal` / `PROVEN_OPTIMAL`
- **Executable scope:** Exact integer ArithDAG affine-recurrence subproblem (num_inputs = 5, 6, 7; outputs = 3, 4, 5; cost = scalar multiplications). Formally proved optimal under v1 contract via nonlinear monomial rank.
- **Headroom note:** All 3 cases formally proved optimal in pure core Lean 4.14.0 (upper = lower = 12). Shipped reference earns 0 pts; archived and excluded from bot search.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Lower-bound replay:** `cd checkers/lean && lake build RaceToZero.LowerBoundCerts && python3 check_axioms.py` (shipped reference earns `0` pts; archived and excluded from bot search)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Multiplications at fixed depth and addition budget`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `S03-1` | `num_inputs=5, max_ops=26, max_muls=12, max_add_subs=18, cost_metric=muls, num_outputs=3` | `8` | `3` | `3` | `PROVEN_OPTIMAL` | `no` |
| `S03-2` | `num_inputs=6, max_ops=35, max_muls=17, max_add_subs=22, cost_metric=muls, num_outputs=4` | `13` | `4` | `4` | `PROVEN_OPTIMAL` | `no` |
| `S03-3` | `num_inputs=7, max_ops=46, max_muls=23, max_add_subs=27, cost_metric=muls, num_outputs=5` | `19` | `5` | `5` | `PROVEN_OPTIMAL` | `no` |
| **Total** | | **`40`** | **`12`** | **`12`** | **`PROVEN_OPTIMAL`** | **`no`** |

## Formally Verified Lower-Bound Theorems

- `S03-1` (`>= 3`): `RaceToZero.LowerBoundCerts.s03_1_mul_lower_bound`
- `S03-2` (`>= 4`): `RaceToZero.LowerBoundCerts.s03_2_mul_lower_bound`
- `S03-3` (`>= 5`): `RaceToZero.LowerBoundCerts.s03_3_mul_lower_bound`

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/S03/v1/reference.sbean
python3 -m checkers.replay --input challenges/S03/v1/reference.sbean
```
