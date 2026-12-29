# Q03 (v1) — Structured two-of-four pruning

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `complete_problem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact Boolean 2-of-N structured sparsity pruning circuits (N = 4, 5, 6 priority-ordered magnitude indicators -> exact kept mask with at most 2 active bits; cost = nonlinear AND/OR gates).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.BitwiseCircuit.checkBitDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Nonlinear Boolean gates (AND/OR)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `Q03-1` | `num_inputs=4, max_ops=64, cost_mode=nonlinear, num_outputs=4` | `8` | `7` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `Q03-2` | `num_inputs=5, max_ops=64, cost_mode=nonlinear, num_outputs=5` | `20` | `11` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `Q03-3` | `num_inputs=6, max_ops=64, cost_mode=nonlinear, num_outputs=6` | `40` | `15` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`68`** | **`33`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/Q03/v1/reference.sbean
python3 -m checkers.replay --input challenges/Q03/v1/reference.sbean
```
