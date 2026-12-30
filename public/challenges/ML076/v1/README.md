# ML076 (v1) — Chunkwise recurrent computation

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM chunkwise parallel intra-chunk (size 4) + sequential inter-chunk carry (size 2) fwd+bwd DAG across 3, 4, and 5 chunks.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete chunkwise recurrence HBM-IO schedule abstraction only; does not verify floating-point recurrence equivalence.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML076-1` | `num_nodes=17, capacity=14, allow_recompute=true` | `160` | `65` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML076-2` | `num_nodes=22, capacity=14, allow_recompute=true` | `212` | `107` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML076-3` | `num_nodes=27, capacity=14, allow_recompute=true` | `268` | `158` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`640`** | **`330`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML076/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML076/v1/reference.sbean
```
