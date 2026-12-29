# ML058 (v1) — Activation checkpointing and rematerialization

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM deep residual checkpointing chain (8, 12, and 16 forward layers + reverse backward pass) with heterogeneous tensor sizes [2,3,1,4] and recompute costs [1,2,1,3].
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete checkpointing/rematerialization schedule abstraction only; does not verify floating-point autograd.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML058-1` | `num_nodes=18, capacity=11, allow_recompute=true` | `172` | `32` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML058-2` | `num_nodes=26, capacity=12, allow_recompute=true` | `262` | `45` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML058-3` | `num_nodes=34, capacity=13, allow_recompute=true` | `352` | `68` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`786`** | **`145`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML058/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML058/v1/reference.sbean
```
