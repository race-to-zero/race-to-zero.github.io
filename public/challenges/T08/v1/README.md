# T08 (v1) — Parallel attention summary merge

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete fast-memory & rematerialisation schedule for parallel online-softmax attention summary merge DAGs (18/24/30 nodes, capacity 5..6, recompute allowed).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.MemorySchedule.checkMemSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fast-memory / rematerialisation schedule contract only; does not verify floating-point kernel arithmetic or backward gradients.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled fast-memory transfer & rematerialisation cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `T08-1` | `num_nodes=18, capacity=5, load_cost=5, store_cost=4, recompute_cost=1, allow_recompute=true` | `221` | `83` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `T08-2` | `num_nodes=24, capacity=5, load_cost=5, store_cost=4, recompute_cost=1, allow_recompute=true` | `300` | `59` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `T08-3` | `num_nodes=30, capacity=6, load_cost=5, store_cost=4, recompute_cost=1, allow_recompute=true` | `399` | `107` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`920`** | **`249`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/T08/v1/reference.sbean
python3 -m checkers.replay --input challenges/T08/v1/reference.sbean
```
