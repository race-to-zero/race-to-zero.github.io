# ML047 (v1) — Linear cross-entropy forward & backward (Cut Cross-Entropy IO schedule)

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete forward+backward Cut Cross-Entropy vocabulary-chunked projection & rematerialization DAG schedule (40/52/58 nodes modeling 6/8/9 vocab chunks, online LSE, and backward dH/dW, SRAM capacity 7/8/9). Contrasts materialized logits against chunked SRAM recomputation; does not verify floating-point loss or autograd derivatives.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.MemorySchedule.checkMemSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fwd+bwd Cut Cross-Entropy memory schedule abstraction only; does not verify floating-point autograd.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modeled fast-memory transfer & rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML047-1` | `num_nodes=40, capacity=7, load_cost=6, store_cost=5, recompute_cost=1, allow_recompute=true` | `222` | `162` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `ML047-2` | `num_nodes=52, capacity=8, load_cost=6, store_cost=5, recompute_cost=1, allow_recompute=true` | `292` | `212` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `ML047-3` | `num_nodes=58, capacity=9, load_cost=6, store_cost=5, recompute_cost=1, allow_recompute=true` | `324` | `229` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`838`** | **`603`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML047/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML047/v1/reference.sbean
```
