# K01 (v1) — Tree ensemble inference

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `complete_problem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact Boolean decision-forest inference circuits sharing equivalent splits across 4/5/6 trees over all 2^N binary feature inputs (N = 6, 7, 8; cost = total Boolean gates).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.BitwiseCircuit.checkBitDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Boolean gates (total ops)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `K01-1` | `num_inputs=6, max_ops=96, cost_mode=total, num_outputs=4` | `36` | `30` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `K01-2` | `num_inputs=7, max_ops=96, cost_mode=total, num_outputs=5` | `44` | `36` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `K01-3` | `num_inputs=8, max_ops=96, cost_mode=total, num_outputs=6` | `52` | `42` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`132`** | **`108`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/K01/v1/reference.sbean
python3 -m checkers.replay --input challenges/K01/v1/reference.sbean
```
