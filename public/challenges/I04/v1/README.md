# I04 (v1) — Palette assignment

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact Boolean quantized RGB-cube channel-dominance & palette-octant assignment circuits over all 2^N inputs (N = 6, 7, 8; cost = nonlinear AND/OR gates).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.BitwiseCircuit.checkBitDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Nonlinear Boolean gates (AND + OR)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `I04-1` | `num_inputs=6, max_ops=96, cost_mode=nonlinear, num_outputs=4` | `28` | `16` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `I04-2` | `num_inputs=7, max_ops=96, cost_mode=nonlinear, num_outputs=4` | `28` | `16` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `I04-3` | `num_inputs=8, max_ops=96, cost_mode=nonlinear, num_outputs=4` | `38` | `23` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`94`** | **`55`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/I04/v1/reference.sbean
python3 -m checkers.replay --input challenges/I04/v1/reference.sbean
```
