# ML023 (v1) — Multi-head latent attention training

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM MLA forward+backward DAG coupling latent down/up projection, decoupled RoPE key, and dW_down reduction across 3, 4, and 5 token tiles.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete MLA training HBM-IO schedule abstraction only; does not verify floating-point attention arithmetic.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML023-1` | `num_nodes=24, capacity=12, allow_recompute=true` | `182` | `50` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML023-2` | `num_nodes=31, capacity=13, allow_recompute=true` | `244` | `54` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML023-3` | `num_nodes=38, capacity=14, allow_recompute=true` | `306` | `66` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`732`** | **`170`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML023/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML023/v1/reference.sbean
```
