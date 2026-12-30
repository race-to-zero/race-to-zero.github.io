# ML031 (v1) — Online softmax and parallel softmax reductions

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM online softmax tree-reduction DAG contrasting size-1 running max/sum statistics against size-4 score/exp tiles across 3, 4, and 5 tiles.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete softmax reduction HBM-IO schedule abstraction only; does not verify floating-point exp stability.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML031-1` | `num_nodes=24, capacity=15, allow_recompute=true` | `176` | `40` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML031-2` | `num_nodes=32, capacity=16, allow_recompute=true` | `236` | `52` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML031-3` | `num_nodes=40, capacity=16, allow_recompute=true` | `296` | `64` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`708`** | **`156`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML031/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML031/v1/reference.sbean
```
