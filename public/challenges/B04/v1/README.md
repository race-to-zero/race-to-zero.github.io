# B04 (v1) — Bias and GELU training

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete fwd+bwd 8-bit bias+GELU piecewise activation-region & derivative-mask coupled Boolean circuits over all 2^8 inputs (M = 6, 7, 8 outputs; cost = total Boolean gates). Does not verify FP32 GELU kernels.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.BitwiseCircuit.checkBitDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fwd+bwd 8-bit activation-region Boolean subproblem only; does not verify floating-point bias+GELU training.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Boolean gates (total ops)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `B04-1` | `num_inputs=8, max_ops=96, cost_mode=total, num_outputs=6` | `48` | `30` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `B04-2` | `num_inputs=8, max_ops=96, cost_mode=total, num_outputs=7` | `48` | `30` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `B04-3` | `num_inputs=8, max_ops=96, cost_mode=total, num_outputs=8` | `48` | `30` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`144`** | **`90`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/B04/v1/reference.sbean
python3 -m checkers.replay --input challenges/B04/v1/reference.sbean
```
