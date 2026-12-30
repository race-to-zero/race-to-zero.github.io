# ML065 (v1) — Adafactor factored second moments

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM Adafactor update DAG with size-1 row/col factor accumulators vs size-3 parameter/gradient matrices across 2, 3, and 4 shards.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete optimizer state-traffic schedule abstraction only; does not verify floating-point Adafactor arithmetic.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML065-1` | `num_nodes=18, capacity=13, allow_recompute=true` | `112` | `52` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML065-2` | `num_nodes=27, capacity=14, allow_recompute=true` | `168` | `78` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML065-3` | `num_nodes=36, capacity=15, allow_recompute=true` | `224` | `104` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`504`** | **`234`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML065/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML065/v1/reference.sbean
```
