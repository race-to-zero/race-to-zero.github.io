# ML019 (v1) — GQA forward with shared KV computation

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM GQA forward DAG (G=2 query heads sharing each KV tile) across 1x2, 2x3, and 2x4 group/KV configurations.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete GQA forward HBM-IO schedule abstraction only; does not verify floating-point softmax arithmetic.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML019-1` | `num_nodes=26, capacity=10, allow_recompute=true` | `256` | `72` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML019-2` | `num_nodes=46, capacity=11, allow_recompute=true` | `512` | `128` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML019-3` | `num_nodes=60, capacity=12, allow_recompute=true` | `688` | `160` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`1456`** | **`360`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML019/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML019/v1/reference.sbean
```
