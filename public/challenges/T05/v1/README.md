# T05 (v1) — Shared KV prefix reuse

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete slow-memory transfer schedule for shared KV-prefix copy-on-write branching DAGs (18/24/30 nodes, capacity 5..6, no recomputation).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.MemorySchedule.checkMemSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fast-memory / rematerialisation schedule contract only; does not verify floating-point kernel arithmetic or backward gradients.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled fast-memory transfer & rematerialisation cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `T05-1` | `num_nodes=18, capacity=5, load_cost=5, store_cost=4, recompute_cost=2, allow_recompute=false` | `211` | `40` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `T05-2` | `num_nodes=24, capacity=5, load_cost=5, store_cost=4, recompute_cost=2, allow_recompute=false` | `305` | `31` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `T05-3` | `num_nodes=30, capacity=6, load_cost=5, store_cost=4, recompute_cost=2, allow_recompute=false` | `394` | `26` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`910`** | **`97`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/T05/v1/reference.sbean
python3 -m checkers.replay --input challenges/T05/v1/reference.sbean
```
