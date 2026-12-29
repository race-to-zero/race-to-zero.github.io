# A02 (v1) — Grouped-query attention backward

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete fwd+bwd grouped-query attention KV-gradient accumulation & rematerialisation schedule abstraction (36/46/56 nodes, SRAM cap 6..8); does not verify FP32/BF16 gradients.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.MemorySchedule.checkMemSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fwd+bwd fast-memory / activation-checkpointing schedule contract only; does not verify floating-point kernel arithmetic or autograd derivatives.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled fast-memory transfer & rematerialisation cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `A02-1` | `num_nodes=34, capacity=6, load_cost=6, store_cost=6, recompute_cost=1, allow_recompute=true` | `252` | `168` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `A02-2` | `num_nodes=42, capacity=7, load_cost=6, store_cost=6, recompute_cost=1, allow_recompute=true` | `312` | `204` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `A02-3` | `num_nodes=50, capacity=8, load_cost=6, store_cost=6, recompute_cost=1, allow_recompute=true` | `366` | `234` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`930`** | **`606`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/A02/v1/reference.sbean
python3 -m checkers.replay --input challenges/A02/v1/reference.sbean
```
