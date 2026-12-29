# ML054 (v1) — Full MLP forward/backward fusion

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM full MLP block forward+backward DAG (RMSNorm -> Up/Gate -> Act -> Down -> Residual -> backward grads) across 2, 3, and 4 token tiles.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete full-MLP fwd+bwd HBM-IO schedule abstraction only; does not verify floating-point kernel arithmetic.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML054-1` | `num_nodes=26, capacity=13, allow_recompute=true` | `232` | `78` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML054-2` | `num_nodes=37, capacity=13, allow_recompute=true` | `348` | `116` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML054-3` | `num_nodes=48, capacity=13, allow_recompute=true` | `464` | `154` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`1044`** | **`348`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML054/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML054/v1/reference.sbean
```
