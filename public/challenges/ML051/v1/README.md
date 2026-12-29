# ML051 (v1) — Residual plus RMSNorm forward and backward

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM fused residual+RMSNorm forward+backward DAG across 3, 4, and 5 token tiles sharing gamma and accumulating dgamma.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete residual+RMSNorm fwd+bwd HBM-IO schedule abstraction only; does not verify floating-point reduction accuracy.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML051-1` | `num_nodes=28, capacity=10, allow_recompute=true` | `154` | `64` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML051-2` | `num_nodes=37, capacity=11, allow_recompute=true` | `206` | `84` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML051-3` | `num_nodes=46, capacity=12, allow_recompute=true` | `258` | `104` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`618`** | **`252`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML051/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML051/v1/reference.sbean
```
