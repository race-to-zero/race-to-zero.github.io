# ML018 (v1) — Joint SDPA forward/backward recomputation optimization

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM joint SDPA forward+backward DAG coupling forward P/O generation with backward dP/dS/dQ/dK reduction across 2x2, 2x3, and 2x4 tiles.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete joint fwd+bwd HBM-IO schedule abstraction only; does not verify floating-point softmax arithmetic.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML018-1` | `num_nodes=36, capacity=14, allow_recompute=true` | `394` | `164` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML018-2` | `num_nodes=52, capacity=16, allow_recompute=true` | `596` | `236` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML018-3` | `num_nodes=68, capacity=18, allow_recompute=true` | `798` | `296` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`1788`** | **`696`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML018/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML018/v1/reference.sbean
```
