# ML055 (v1) — Full transformer layer forward/backward fusion (RMSNorm+QKV+Attn+SwiGLU)

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete whole-transformer-block forward+backward fusion DAG schedule (48/56/62 nodes covering RMSNorm, QKV, attention, O-proj, residual, second RMSNorm, SwiGLU, and mirrored backward pass, SRAM capacity 7/8/8). Contrasts unfused eager checkpoints against cross-sublayer SRAM fusion; does not verify floating-point kernel arithmetic or autograd.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.MemorySchedule.checkMemSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete whole-transformer-block fwd+bwd memory schedule abstraction only; does not verify floating-point kernels.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modeled fast-memory transfer & rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML055-1` | `num_nodes=48, capacity=7, load_cost=6, store_cost=5, recompute_cost=1, allow_recompute=true` | `339` | `239` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `ML055-2` | `num_nodes=56, capacity=8, load_cost=6, store_cost=5, recompute_cost=1, allow_recompute=true` | `369` | `249` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `ML055-3` | `num_nodes=62, capacity=8, load_cost=6, store_cost=5, recompute_cost=1, allow_recompute=true` | `428` | `293` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`1136`** | **`781`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML055/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML055/v1/reference.sbean
```
