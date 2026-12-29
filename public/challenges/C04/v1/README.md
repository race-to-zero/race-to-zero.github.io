# C04 (v1) — Video convolution

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete slow-memory transfer schedule for 3D video convolution frame-slab reuse DAGs (18/24/30 nodes, capacity 5..6, no recomputation).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.MemorySchedule.checkMemSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fast-memory / rematerialisation schedule contract only; does not verify floating-point kernel arithmetic or backward gradients.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled fast-memory transfer & rematerialisation cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `C04-1` | `num_nodes=18, capacity=5, load_cost=4, store_cost=4, recompute_cost=2, allow_recompute=false` | `172` | `40` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `C04-2` | `num_nodes=24, capacity=5, load_cost=4, store_cost=4, recompute_cost=2, allow_recompute=false` | `256` | `56` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `C04-3` | `num_nodes=30, capacity=6, load_cost=4, store_cost=4, recompute_cost=2, allow_recompute=false` | `328` | `32` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`756`** | **`128`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/C04/v1/reference.sbean
python3 -m checkers.replay --input challenges/C04/v1/reference.sbean
```
