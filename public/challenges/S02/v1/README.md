# S02 (v1) — Segmented scan

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `optimal` / `PROVEN_OPTIMAL`
- **Executable scope:** Exact integer LinearDAG segmented prefix-sum subproblem (num_inputs = 6, 8, 10; outputs = 6, 8, 10; 4, 6, 8 distinct non-unit rows; cost = binary additions). Formally proved optimal under v1 contract.
- **Headroom note:** All 3 cases formally proved optimal in pure core Lean 4.14.0 (upper = lower = 18). Shipped reference earns 0 pts; archived and excluded from bot search.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Lower-bound replay:** `cd checkers/lean && lake build RaceToZero.LowerBoundCerts && python3 check_axioms.py` (shipped reference earns `0` pts; archived and excluded from bot search)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Binary combines at fixed span`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `S02-1` | `num_inputs=6, max_ops=32, max_l1=10, num_outputs=6` | `6` | `4` | `4` | `PROVEN_OPTIMAL` | `no` |
| `S02-2` | `num_inputs=8, max_ops=32, max_l1=12, num_outputs=8` | `12` | `6` | `6` | `PROVEN_OPTIMAL` | `no` |
| `S02-3` | `num_inputs=10, max_ops=32, max_l1=14, num_outputs=10` | `20` | `8` | `8` | `PROVEN_OPTIMAL` | `no` |
| **Total** | | **`38`** | **`18`** | **`18`** | **`PROVEN_OPTIMAL`** | **`no`** |

## Formally Verified Lower-Bound Theorems

- `S02-1` (`>= 4`): `RaceToZero.LowerBoundCerts.s02_1_op_lower_bound`
- `S02-2` (`>= 6`): `RaceToZero.LowerBoundCerts.s02_2_op_lower_bound`
- `S02-3` (`>= 8`): `RaceToZero.LowerBoundCerts.s02_3_op_lower_bound`

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/S02/v1/reference.sbean
python3 -m checkers.replay --input challenges/S02/v1/reference.sbean
```
