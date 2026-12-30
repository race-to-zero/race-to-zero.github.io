# ML057 (v1) — Gradient accumulation and intermediate reuse

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM gradient-accumulation DAG across 3, 4, and 5 microbatches keeping partial dW (size 3) resident in SRAM vs spilling to HBM.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete gradient-accumulation HBM-IO schedule abstraction only; does not verify floating-point accumulation rounding.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML057-1` | `num_nodes=16, capacity=13, allow_recompute=true` | `150` | `36` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML057-2` | `num_nodes=21, capacity=13, allow_recompute=true` | `202` | `48` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML057-3` | `num_nodes=26, capacity=13, allow_recompute=true` | `254` | `60` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`606`** | **`144`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML057/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML057/v1/reference.sbean
```
