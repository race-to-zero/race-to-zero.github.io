# B01 (v1) — Batch normalisation training

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete batch-normalisation streaming statistics & update fast-memory transfer schedule abstraction (36/46/56 nodes, SRAM cap 6..8, no recomputation).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.MemorySchedule.checkMemSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fast-memory / rematerialisation schedule contract only; does not verify floating-point kernel arithmetic.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled fast-memory transfer & rematerialisation cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `B01-1` | `num_nodes=34, capacity=6, load_cost=5, store_cost=4, recompute_cost=2, allow_recompute=false` | `138` | `94` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `B01-2` | `num_nodes=42, capacity=7, load_cost=5, store_cost=4, recompute_cost=2, allow_recompute=false` | `122` | `62` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `B01-3` | `num_nodes=50, capacity=8, load_cost=5, store_cost=4, recompute_cost=2, allow_recompute=false` | `120` | `44` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`380`** | **`200`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/B01/v1/reference.sbean
python3 -m checkers.replay --input challenges/B01/v1/reference.sbean
```
