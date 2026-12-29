# D05 (v1) — Distillation KL divergence

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete distillation KL-divergence fwd+bwd teacher/student logit-block visit ordering abstraction (N = 64, 96, 128 logit blocks; cap = 5, 6, 7). Does not verify floating-point KL divergence or gradients.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.PermutationCache.checkPermCache_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fwd+bwd logit-block cache schedule only; does not verify floating-point KL divergence or backward gradients.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled block transfers (LRU cache misses + permutation table + output restoration)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `D05-1` | `num_rows=64, cache_capacity=5, perm_table_blocks=2, restore_rows_per_block=8` | `272` | `44` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `D05-2` | `num_rows=96, cache_capacity=6, perm_table_blocks=3, restore_rows_per_block=8` | `408` | `192` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `D05-3` | `num_rows=128, cache_capacity=7, perm_table_blocks=4, restore_rows_per_block=8` | `545` | `196` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`1225`** | **`432`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/D05/v1/reference.sbean
python3 -m checkers.replay --input challenges/D05/v1/reference.sbean
```
