# ML050 (v1) — Fused GeGLU forward and backward

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM fused GeGLU fwd+bwd DAG with elevated GELU recompute cost (3 vs SwiGLU 1) across 2, 3, and 4 token tiles.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete GeGLU fwd+bwd HBM-IO schedule abstraction only; does not verify floating-point GELU arithmetic.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML050-1` | `num_nodes=21, capacity=14, allow_recompute=true` | `200` | `64` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML050-2` | `num_nodes=30, capacity=15, allow_recompute=true` | `300` | `72` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML050-3` | `num_nodes=39, capacity=16, allow_recompute=true` | `400` | `92` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`900`** | **`228`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML050/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML050/v1/reference.sbean
```
