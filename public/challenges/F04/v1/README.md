# F04 (v1) — Rotary embeddings with QKV packing

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete fast-memory scheduling abstraction for Rotary Embeddings + QKV packing DAGs (capacity 4..6, no recomputation); does not verify FP32 backward.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.MemorySchedule.checkMemSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fast-memory / rematerialisation schedule contract only; does not verify floating-point kernel arithmetic or backward gradients.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted fast-memory transfer and recomputation cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `F04-1` | `num_nodes=8, capacity=4, load_cost=4, store_cost=4, recompute_cost=2, allow_recompute=false` | `68` | `16` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `F04-2` | `num_nodes=11, capacity=5, load_cost=4, store_cost=4, recompute_cost=2, allow_recompute=false` | `108` | `16` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `F04-3` | `num_nodes=14, capacity=5, load_cost=4, store_cost=4, recompute_cost=2, allow_recompute=false` | `144` | `20` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`320`** | **`52`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/F04/v1/reference.sbean
python3 -m checkers.replay --input challenges/F04/v1/reference.sbean
```
