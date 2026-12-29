# ML049 (v1) — Fused SwiGLU forward and backward

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM fused SwiGLU forward+backward DAG across 2, 3, and 4 token tiles sharing W_gate, W_up, and W_down (size-3 intermediates, size-2 inputs/outputs).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete SwiGLU fwd+bwd HBM-IO schedule abstraction only; does not verify floating-point SiLU or GEMM arithmetic.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML049-1` | `num_nodes=23, capacity=13, allow_recompute=true` | `208` | `56` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML049-2` | `num_nodes=33, capacity=13, allow_recompute=true` | `312` | `80` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML049-3` | `num_nodes=43, capacity=13, allow_recompute=true` | `416` | `104` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`936`** | **`240`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML049/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML049/v1/reference.sbean
```
