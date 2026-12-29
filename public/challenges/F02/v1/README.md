# F02 (v1) — SwiGLU projection

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete fast-memory + rematerialisation scheduling abstraction for fused SwiGLU DAGs (capacity 3..5, recompute allowed); does not verify FP32 backward.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.MemorySchedule.checkMemSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fast-memory / rematerialisation schedule contract only; does not verify floating-point kernel arithmetic or backward gradients.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted fast-memory transfer and recomputation cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `F02-1` | `num_nodes=8, capacity=4, load_cost=5, store_cost=5, recompute_cost=1, allow_recompute=true` | `85` | `20` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `F02-2` | `num_nodes=11, capacity=5, load_cost=5, store_cost=5, recompute_cost=1, allow_recompute=true` | `135` | `20` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `F02-3` | `num_nodes=14, capacity=5, load_cost=5, store_cost=5, recompute_cost=1, allow_recompute=true` | `180` | `25` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`400`** | **`65`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/F02/v1/reference.sbean
python3 -m checkers.replay --input challenges/F02/v1/reference.sbean
```
