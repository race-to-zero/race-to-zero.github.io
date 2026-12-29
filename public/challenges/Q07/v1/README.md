# Q07 (v1) — Fake quantisation training

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete fwd+bwd 8-bit fake-quantisation clipping-indicator & straight-through-mask coupled Boolean S-box circuits over all 2^8 inputs (M = 6, 7, 8 outputs; cost = nonlinear AND/OR gates). Does not verify floating-point fake-quantisation kernels.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.BitwiseCircuit.checkBitDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fwd+bwd 8-bit clipping-mask Boolean subproblem only; does not verify floating-point fake-quantisation training.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Nonlinear Boolean gates (AND + OR)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `Q07-1` | `num_inputs=8, max_ops=104, cost_mode=nonlinear, num_outputs=6` | `40` | `16` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `Q07-2` | `num_inputs=8, max_ops=104, cost_mode=nonlinear, num_outputs=7` | `40` | `16` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `Q07-3` | `num_inputs=8, max_ops=104, cost_mode=nonlinear, num_outputs=8` | `40` | `16` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`120`** | **`48`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/Q07/v1/reference.sbean
python3 -m checkers.replay --input challenges/Q07/v1/reference.sbean
```
