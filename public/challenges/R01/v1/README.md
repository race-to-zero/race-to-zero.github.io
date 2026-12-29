# R01 (v1) — GRU cell

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete fast-memory & rematerialisation schedule for unrolled GRU cell gate-projection & interpolation DAGs (18/24/30 nodes, capacity 5..6, recompute allowed).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.MemorySchedule.checkMemSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fast-memory / rematerialisation schedule contract only; does not verify floating-point kernel arithmetic or backward gradients.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled fast-memory transfer & rematerialisation cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `R01-1` | `num_nodes=18, capacity=5, load_cost=5, store_cost=5, recompute_cost=1, allow_recompute=true` | `220` | `55` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `R01-2` | `num_nodes=24, capacity=5, load_cost=5, store_cost=5, recompute_cost=1, allow_recompute=true` | `325` | `80` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `R01-3` | `num_nodes=30, capacity=6, load_cost=5, store_cost=5, recompute_cost=1, allow_recompute=true` | `425` | `75` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`970`** | **`210`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/R01/v1/reference.sbean
python3 -m checkers.replay --input challenges/R01/v1/reference.sbean
```
