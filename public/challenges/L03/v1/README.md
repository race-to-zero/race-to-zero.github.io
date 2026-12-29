# L03 (v1) — Warp lane broadcast

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact Boolean lane-broadcast & cyclic-shuffle multiplexer circuits over all 2^N inputs (N = 4, 5, 6 combining selector and lane data bits; cost = total logic gates).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.BitwiseCircuit.checkBitDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Boolean logic gates`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `L03-1` | `num_inputs=4, max_ops=64, cost_mode=total, num_outputs=2` | `28` | `22` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `L03-2` | `num_inputs=5, max_ops=64, cost_mode=total, num_outputs=3` | `42` | `30` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `L03-3` | `num_inputs=6, max_ops=72, cost_mode=total, num_outputs=4` | `56` | `38` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`126`** | **`90`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/L03/v1/reference.sbean
python3 -m checkers.replay --input challenges/L03/v1/reference.sbean
```
