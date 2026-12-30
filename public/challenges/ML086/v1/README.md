# ML086 (v1) — Pipeline-parallel scheduling and rematerialization

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM 1F1B pipeline-parallel fwd+bwd DAG across (2 stages x 3 micro), (3 stages x 3 micro), and (4 stages x 3 micro) with alternating size-3/size-2 activations.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete pipeline activation rematerialization schedule abstraction only; does not model cross-device network latency or CUDA streams.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML086-1` | `num_nodes=18, capacity=14, allow_recompute=true` | `132` | `54` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML086-2` | `num_nodes=24, capacity=14, allow_recompute=true` | `210` | `78` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML086-3` | `num_nodes=30, capacity=14, allow_recompute=true` | `272` | `72` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`614`** | **`204`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML086/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML086/v1/reference.sbean
```
