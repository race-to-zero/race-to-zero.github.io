# C02 (v1) — Depthwise and pointwise fusion

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete fast-memory & rematerialisation schedule for fused depthwise+pointwise convolution DAGs (18/24/30 nodes, capacity 5..6, recompute allowed).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.MemorySchedule.checkMemSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fast-memory / rematerialisation schedule contract only; does not verify floating-point kernel arithmetic or backward gradients.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled fast-memory transfer & rematerialisation cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `C02-1` | `num_nodes=18, capacity=5, load_cost=5, store_cost=5, recompute_cost=1, allow_recompute=true` | `225` | `90` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `C02-2` | `num_nodes=24, capacity=5, load_cost=5, store_cost=5, recompute_cost=1, allow_recompute=true` | `320` | `41` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `C02-3` | `num_nodes=30, capacity=6, load_cost=5, store_cost=5, recompute_cost=1, allow_recompute=true` | `425` | `35` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`970`** | **`166`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/C02/v1/reference.sbean
python3 -m checkers.replay --input challenges/C02/v1/reference.sbean
```
