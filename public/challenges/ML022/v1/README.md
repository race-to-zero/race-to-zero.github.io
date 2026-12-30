# ML022 (v1) — Multi-head latent attention decoding

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM MLA decoding DAG caching compressed latent vectors c_kv (size 1) and up-projecting K/V (size 3) across 4, 6, and 8 decode steps.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete MLA decode HBM-IO schedule abstraction only; does not verify floating-point attention arithmetic.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML022-1` | `num_nodes=23, capacity=12, allow_recompute=true` | `220` | `56` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML022-2` | `num_nodes=33, capacity=12, allow_recompute=true` | `332` | `84` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML022-3` | `num_nodes=43, capacity=11, allow_recompute=true` | `444` | `141` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`996`** | **`281`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML022/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML022/v1/reference.sbean
```
