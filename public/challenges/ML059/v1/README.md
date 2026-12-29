# ML059 (v1) — AdamW state update and data movement

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM multi-tensor AdamW optimizer update DAG (2, 3, and 4 parameter shards) fusing global gradient-norm clipping with momentum/variance/parameter updates.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete optimizer state-traffic schedule abstraction only; does not verify floating-point AdamW rounding.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML059-1` | `num_nodes=20, capacity=10, allow_recompute=true` | `96` | `60` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML059-2` | `num_nodes=30, capacity=11, allow_recompute=true` | `144` | `88` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML059-3` | `num_nodes=40, capacity=12, allow_recompute=true` | `192` | `120` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`432`** | **`268`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML059/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML059/v1/reference.sbean
```
