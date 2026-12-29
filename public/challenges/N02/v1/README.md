# N02 (v1) — Batched polynomial evaluation

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact integer ArithDAG batched degree-3 polynomial evaluation (num_inputs = 4, 5, 6; outputs = 2, 3, 4; cost = scalar multiplications under fixed add/sub and op caps).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Multiplications with an addition cap`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `N02-1` | `num_inputs=4, max_ops=26, max_muls=14, max_add_subs=16, cost_metric=muls, num_outputs=2` | `10` | `6` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `N02-2` | `num_inputs=5, max_ops=33, max_muls=19, max_add_subs=18, cost_metric=muls, num_outputs=3` | `15` | `9` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `N02-3` | `num_inputs=6, max_ops=40, max_muls=24, max_add_subs=20, cost_metric=muls, num_outputs=4` | `20` | `12` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`45`** | **`27`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/N02/v1/reference.sbean
python3 -m checkers.replay --input challenges/N02/v1/reference.sbean
```
