# ML073 (v1) — Gated DeltaNet forward and backward

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM Gated DeltaNet fwd+bwd DAG carrying size-4 matrix state S_t with rank-1 delta-error recomputation across 3, 4, and 5 chunks.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete DeltaNet HBM-IO schedule abstraction only; does not verify floating-point matrix-state updates.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML073-1` | `num_nodes=20, capacity=15, allow_recompute=true` | `222` | `83` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML073-2` | `num_nodes=26, capacity=16, allow_recompute=true` | `290` | `120` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML073-3` | `num_nodes=32, capacity=17, allow_recompute=true` | `350` | `136` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`862`** | **`339`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML073/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML073/v1/reference.sbean
```
