# P08 (v1) — Pipeline activation rematerialisation

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete pipeline activation rematerialisation / Revolve pebbling schedule (capacity 3..5, recompute allowed); does not verify FP32 training.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.MemorySchedule.checkMemSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fast-memory / rematerialisation schedule contract only; does not verify floating-point kernel arithmetic or backward gradients.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted fast-memory transfer and recomputation cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `P08-1` | `num_nodes=8, capacity=4, load_cost=6, store_cost=6, recompute_cost=1, allow_recompute=true` | `102` | `24` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `P08-2` | `num_nodes=11, capacity=5, load_cost=6, store_cost=6, recompute_cost=1, allow_recompute=true` | `162` | `24` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `P08-3` | `num_nodes=14, capacity=5, load_cost=6, store_cost=6, recompute_cost=1, allow_recompute=true` | `216` | `30` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`480`** | **`78`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/P08/v1/reference.sbean
python3 -m checkers.replay --input challenges/P08/v1/reference.sbean
```
