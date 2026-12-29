# CL19 (v1) — Edit distance

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete 2D edit-distance DP grid pebbling & Hirschberg-style recomputation schedule (36/46/56 DP cells, SRAM cap 6..8, recompute allowed).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.MemorySchedule.checkMemSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fast-memory / rematerialisation schedule contract only; does not verify floating-point kernel arithmetic.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled fast-memory transfer & rematerialisation cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `CL19-1` | `num_nodes=34, capacity=6, load_cost=5, store_cost=5, recompute_cost=1, allow_recompute=true` | `220` | `145` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `CL19-2` | `num_nodes=42, capacity=7, load_cost=5, store_cost=5, recompute_cost=1, allow_recompute=true` | `240` | `145` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `CL19-3` | `num_nodes=50, capacity=8, load_cost=5, store_cost=5, recompute_cost=1, allow_recompute=true` | `260` | `145` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`720`** | **`435`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/CL19/v1/reference.sbean
python3 -m checkers.replay --input challenges/CL19/v1/reference.sbean
```
