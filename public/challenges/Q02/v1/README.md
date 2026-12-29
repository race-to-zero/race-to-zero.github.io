# Q02 (v1) — Block floating-point encoding

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact Boolean block floating-point leading-one exponent & priority-mask encoding circuits over all 2^N inputs (N = 6, 7, 8; cost = total Boolean gates).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.BitwiseCircuit.checkBitDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Boolean gates (total ops)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `Q02-1` | `num_inputs=6, max_ops=96, cost_mode=total, num_outputs=6` | `19` | `17` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `Q02-2` | `num_inputs=7, max_ops=96, cost_mode=total, num_outputs=7` | `26` | `21` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `Q02-3` | `num_inputs=8, max_ops=96, cost_mode=total, num_outputs=8` | `34` | `25` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`79`** | **`63`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/Q02/v1/reference.sbean
python3 -m checkers.replay --input challenges/Q02/v1/reference.sbean
```
