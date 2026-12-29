# I05 (v1) — Bilinear resampling

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `optimal` / `PROVEN_OPTIMAL`
- **Executable scope:** Exact integer ArithDAG bilinear interpolation subproblem (num_inputs = 8, 12, 16; outputs = 2, 3, 4; cost = scalar multiplications). Formally proved optimal under v1 contract via nonlinear monomial rank; does not cover full image-resampling pipelines.
- **Headroom note:** All 3 cases formally proved optimal in pure core Lean 4.14.0 (upper = lower = 9). Shipped reference earns 0 pts; archived and excluded from bot search.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Lower-bound replay:** `cd checkers/lean && lake build RaceToZero.LowerBoundCerts && python3 check_axioms.py` (shipped reference earns `0` pts; archived and excluded from bot search)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Integer multiplications with capped additions`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `I05-1` | `num_inputs=8, max_ops=34, max_muls=12, max_add_subs=18, cost_metric=muls, num_outputs=2` | `8` | `2` | `2` | `PROVEN_OPTIMAL` | `no` |
| `I05-2` | `num_inputs=12, max_ops=45, max_muls=16, max_add_subs=21, cost_metric=muls, num_outputs=3` | `12` | `3` | `3` | `PROVEN_OPTIMAL` | `no` |
| `I05-3` | `num_inputs=16, max_ops=56, max_muls=20, max_add_subs=24, cost_metric=muls, num_outputs=4` | `16` | `4` | `4` | `PROVEN_OPTIMAL` | `no` |
| **Total** | | **`36`** | **`9`** | **`9`** | **`PROVEN_OPTIMAL`** | **`no`** |

## Formally Verified Lower-Bound Theorems

- `I05-1` (`>= 2`): `RaceToZero.LowerBoundCerts.i05_1_mul_lower_bound`
- `I05-2` (`>= 3`): `RaceToZero.LowerBoundCerts.i05_2_mul_lower_bound`
- `I05-3` (`>= 4`): `RaceToZero.LowerBoundCerts.i05_3_mul_lower_bound`

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/I05/v1/reference.sbean
python3 -m checkers.replay --input challenges/I05/v1/reference.sbean
```
