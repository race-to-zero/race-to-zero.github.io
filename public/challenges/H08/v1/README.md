# H08 (v1) — Polyphase resampling

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact integer ArithDAG symmetric 5-tap polyphase filter subproblem (num_inputs = 9, 10, 11; outputs = 2, 3, 4; cost = scalar multiplications under fixed add/sub and op caps), not full floating-point audio/image resampling pipelines.
- **Headroom note:** H08-1 is formally proved optimal (mul LB = 6 via bilinear flattening, excluded from search); H08-2 and H08-3 remain open (LOWER_BOUND_PENDING; flattening yields 7 < 9 and 8 < 12).
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiply-adds including padding and recomputation under fixed auxiliary limits`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `H08-1` | `num_inputs=9, max_ops=30, max_muls=14, max_add_subs=20, cost_metric=muls, num_outputs=2` | `10` | `6` | `6` | `PROVEN_OPTIMAL` | `no` |
| `H08-2` | `num_inputs=10, max_ops=39, max_muls=19, max_add_subs=24, cost_metric=muls, num_outputs=3` | `15` | `9` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `H08-3` | `num_inputs=11, max_ops=48, max_muls=24, max_add_subs=28, cost_metric=muls, num_outputs=4` | `20` | `12` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`45`** | **`27`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Formally Verified Lower-Bound Theorems

- `H08-1` (`>= 6`): `RaceToZero.LowerBoundCerts.h08_1_mul_lower_bound`

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/H08/v1/reference.sbean
python3 -m checkers.replay --input challenges/H08/v1/reference.sbean
```
