# E02 (v1) — Sparse AdaGrad

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete sparse-AdaGrad gradient-index coalescing & LRU cache row-visit permutation abstraction (N = 64, 96, 128 touched rows; cap = 5, 6, 7). Covers discrete fwd+bwd gradient-block cache locality only; does not verify floating-point AdaGrad updates.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.PermutationCache.checkPermCache_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fwd+bwd cache-locality permutation schedule only; does not verify floating-point AdaGrad arithmetic.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled block transfers (LRU cache misses + permutation table + output restoration)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `E02-1` | `num_rows=64, cache_capacity=5, perm_table_blocks=2, restore_rows_per_block=8` | `254` | `114` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `E02-2` | `num_rows=96, cache_capacity=6, perm_table_blocks=3, restore_rows_per_block=8` | `400` | `187` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `E02-3` | `num_rows=128, cache_capacity=7, perm_table_blocks=4, restore_rows_per_block=8` | `559` | `195` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`1213`** | **`496`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/E02/v1/reference.sbean
python3 -m checkers.replay --input challenges/E02/v1/reference.sbean
```
