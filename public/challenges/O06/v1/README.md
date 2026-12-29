# O06 (v1) — Run-length encoding

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `complete_problem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact Boolean run-boundary detection and transition-count circuits over all 2^N inputs (N = 6, 7, 8; cost = nonlinear AND/OR gates; XOR/NOT free).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.BitwiseCircuit.checkBitDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Nonlinear Boolean gates (AND + OR)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `O06-1` | `num_inputs=6, max_ops=96, cost_mode=nonlinear, num_outputs=7` | `41` | `11` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `O06-2` | `num_inputs=7, max_ops=98, cost_mode=nonlinear, num_outputs=7` | `44` | `11` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `O06-3` | `num_inputs=8, max_ops=103, cost_mode=nonlinear, num_outputs=7` | `47` | `11` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`132`** | **`33`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/O06/v1/reference.sbean
python3 -m checkers.replay --input challenges/O06/v1/reference.sbean
```
