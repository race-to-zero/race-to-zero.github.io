# ML053 (v1) — Attention plus output projection fusion

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM fused attention + W_o output projection fwd+bwd DAG across 3, 4, and 5 tiles eliminating intermediate O HBM materialization.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete attention+O-proj HBM-IO schedule abstraction only; does not verify floating-point GEMM or softmax arithmetic.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML053-1` | `num_nodes=28, capacity=13, allow_recompute=true` | `200` | `80` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML053-2` | `num_nodes=37, capacity=14, allow_recompute=true` | `268` | `104` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML053-3` | `num_nodes=46, capacity=15, allow_recompute=true` | `336` | `128` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`804`** | **`312`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML053/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML053/v1/reference.sbean
```
