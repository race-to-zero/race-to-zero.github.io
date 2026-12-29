# O04 (v1) — Integer bit packing

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `complete_problem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact Boolean bit-packing & differential Gray/parity encoding circuits over all 2^N inputs (N = 4, 5, 6; outputs = 4, 5, 6; cost = total logic gates).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.BitwiseCircuit.checkBitDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Boolean logic gates`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `O04-1` | `num_inputs=4, max_ops=64, cost_mode=total, num_outputs=4` | `38` | `13` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `O04-2` | `num_inputs=5, max_ops=65, cost_mode=total, num_outputs=5` | `49` | `16` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `O04-3` | `num_inputs=6, max_ops=76, cost_mode=total, num_outputs=6` | `60` | `19` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`147`** | **`48`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/O04/v1/reference.sbean
python3 -m checkers.replay --input challenges/O04/v1/reference.sbean
```
