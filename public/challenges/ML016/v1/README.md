# ML016 (v1) — Exact SDPA forward IO minimization (tiled online-softmax schedule)

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete SDPA forward tiled online-softmax HBM IO minimization schedule (39/50/61 DAG nodes modeling 3x3, 3x4, 3x5 QxKV score/online-softmax/accumulator tiles, SRAM capacity 7/8/9). Contrasts materialized S/P HBM stores against FlashAttention-style SRAM tiling; does not verify floating-point softmax arithmetic.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.MemorySchedule.checkMemSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete SDPA forward tiled HBM-IO schedule abstraction only; does not verify floating-point kernel arithmetic.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modeled fast-memory transfer & rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML016-1` | `num_nodes=39, capacity=7, load_cost=6, store_cost=5, recompute_cost=1, allow_recompute=true` | `195` | `120` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `ML016-2` | `num_nodes=50, capacity=8, load_cost=6, store_cost=5, recompute_cost=1, allow_recompute=true` | `228` | `138` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `ML016-3` | `num_nodes=61, capacity=9, load_cost=6, store_cost=5, recompute_cost=1, allow_recompute=true` | `282` | `162` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`705`** | **`420`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML016/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML016/v1/reference.sbean
```
