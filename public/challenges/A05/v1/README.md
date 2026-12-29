# A05 (v1) — Decode with a paged KV cache

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete fast-memory KV-page & scratch scheduling abstraction for paged-KV decode DAGs (capacity 4..6, no recomputation).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.MemorySchedule.checkMemSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fast-memory / rematerialisation schedule contract only; does not verify floating-point kernel arithmetic or backward gradients.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted fast-memory transfer and recomputation cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `A05-1` | `num_nodes=8, capacity=4, load_cost=5, store_cost=4, recompute_cost=2, allow_recompute=false` | `79` | `18` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `A05-2` | `num_nodes=11, capacity=5, load_cost=5, store_cost=4, recompute_cost=2, allow_recompute=false` | `126` | `18` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `A05-3` | `num_nodes=14, capacity=5, load_cost=5, store_cost=4, recompute_cost=2, allow_recompute=false` | `168` | `23` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`373`** | **`59`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/A05/v1/reference.sbean
python3 -m checkers.replay --input challenges/A05/v1/reference.sbean
```
