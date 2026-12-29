# ML020 (v1) — GQA backward with shared gradient computation

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM GQA backward DAG accumulating shared dK and dV across 2 query heads per KV tile (3, 4, and 5 KV blocks).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete GQA backward HBM-IO schedule abstraction only; does not verify floating-point attention arithmetic.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML020-1` | `num_nodes=40, capacity=14, allow_recompute=true` | `432` | `144` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML020-2` | `num_nodes=52, capacity=14, allow_recompute=true` | `576` | `192` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML020-3` | `num_nodes=64, capacity=14, allow_recompute=true` | `720` | `240` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`1728`** | **`576`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML020/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML020/v1/reference.sbean
```
