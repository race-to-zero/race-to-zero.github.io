# ML021 (v1) — Multi-query attention

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM MQA forward+backward DAG (G=4 query heads sharing 1 KV head) across 2, 3, and 4 KV tiles.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete MQA HBM-IO schedule abstraction only; does not verify floating-point softmax arithmetic.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML021-1` | `num_nodes=40, capacity=14, allow_recompute=true` | `424` | `100` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML021-2` | `num_nodes=58, capacity=15, allow_recompute=true` | `644` | `132` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML021-3` | `num_nodes=76, capacity=16, allow_recompute=true` | `864` | `140` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`1932`** | **`372`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML021/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML021/v1/reference.sbean
```
