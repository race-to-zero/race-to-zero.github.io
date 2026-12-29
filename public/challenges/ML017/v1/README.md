# ML017 (v1) — Exact SDPA backward IO minimization

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM SDPA backward IO schedule (Q/dO/K/V size 2, L size 1, S/P/dP/dS size 3, recompute cost 1..2) for 2x2, 2x2-wide/3x3, and 3x3 tiled blocks contrasting materialized activations against fused recomputation.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete weighted-SRAM SDPA backward HBM-IO schedule abstraction only; does not verify floating-point softmax arithmetic.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML017-1` | `num_nodes=38, capacity=15, allow_recompute=true` | `384` | `297` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML017-2` | `num_nodes=54, capacity=17, allow_recompute=true` | `580` | `374` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML017-3` | `num_nodes=70, capacity=22, allow_recompute=true` | `776` | `388` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`1740`** | **`1059`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML017/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML017/v1/reference.sbean
```
