# Q05 (v1) — Stochastic rounding

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact Boolean fixed-point stochastic-rounding bit-circuits (N = 4, 5, 6 inputs combining value and PRNG threshold bits; M = 2, 3, 4 rounded outputs; cost = nonlinear AND/OR gates).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.BitwiseCircuit.checkBitDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Nonlinear Boolean gates (AND/OR)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `Q05-1` | `num_inputs=4, max_ops=64, cost_mode=nonlinear, num_outputs=3` | `15` | `6` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `Q05-2` | `num_inputs=5, max_ops=64, cost_mode=nonlinear, num_outputs=3` | `22` | `10` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `Q05-3` | `num_inputs=6, max_ops=64, cost_mode=nonlinear, num_outputs=4` | `26` | `11` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`63`** | **`27`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/Q05/v1/reference.sbean
python3 -m checkers.replay --input challenges/Q05/v1/reference.sbean
```
