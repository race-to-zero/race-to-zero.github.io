# ML056 (v1) — Multi-layer transformer scheduling and fusion

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM stacked multi-layer transformer fwd+bwd DAG (2, 3, and 4 full attn+MLP residual blocks) with cross-layer activation checkpointing.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete multi-layer transformer HBM-IO schedule abstraction only; does not verify floating-point autograd or GPU timing.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML056-1` | `num_nodes=18, capacity=14, allow_recompute=true` | `188` | `32` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML056-2` | `num_nodes=26, capacity=16, allow_recompute=true` | `280` | `52` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML056-3` | `num_nodes=34, capacity=18, allow_recompute=true` | `372` | `65` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`840`** | **`149`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML056/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML056/v1/reference.sbean
```
