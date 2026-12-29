# V02 (v1) — Embedding table backward

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete embedding-table backward duplicate-ID gradient-scatter row-visit permutation abstraction (N = 64, 96, 128 gradient rows; cap = 5, 6, 7). Covers discrete backward index-block locality only; does not verify floating-point embedding backward kernels.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.PermutationCache.checkPermCache_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fwd+bwd embedding-gradient cache schedule only; does not verify floating-point autograd.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled block transfers (LRU cache misses + permutation table + output restoration)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `V02-1` | `num_rows=64, cache_capacity=5, perm_table_blocks=2, restore_rows_per_block=8` | `246` | `113` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `V02-2` | `num_rows=96, cache_capacity=6, perm_table_blocks=3, restore_rows_per_block=8` | `403` | `185` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `V02-3` | `num_rows=128, cache_capacity=7, perm_table_blocks=4, restore_rows_per_block=8` | `554` | `198` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`1203`** | **`496`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/V02/v1/reference.sbean
python3 -m checkers.replay --input challenges/V02/v1/reference.sbean
```
