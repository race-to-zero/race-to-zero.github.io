# ML077 (v1) — Parallel recurrent backpropagation

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM non-uniform BPTT reverse-mode checkpointing DAG (alternating size-4/recompute-3 heavy chunks) across 6, 9, and 12 steps.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete BPTT checkpointing HBM-IO schedule abstraction only; does not verify floating-point gradient stability.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML077-1` | `num_nodes=14, capacity=12, allow_recompute=true` | `140` | `19` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML077-2` | `num_nodes=20, capacity=13, allow_recompute=true` | `212` | `29` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML077-3` | `num_nodes=26, capacity=14, allow_recompute=true` | `280` | `37` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`632`** | **`85`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML077/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML077/v1/reference.sbean
```
