# G07 (v1) — Maximal independent set

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact neighbour-scan vertex ordering for maximal independent set conflict checks under fixed LRU cache (N = 32, 64, 96 vertices; cap = 4, 5, 6).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.PermutationCache.checkPermCache_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete permutation & fully-associative LRU block-transfer schedule contract only; hardware wall-clock latency and floating-point arithmetic are outside the Lean model.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled block transfers (LRU cache misses + permutation table + output restoration)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `G07-1` | `num_rows=32, cache_capacity=4, perm_table_blocks=1, restore_rows_per_block=8` | `103` | `53` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `G07-2` | `num_rows=64, cache_capacity=5, perm_table_blocks=2, restore_rows_per_block=8` | `262` | `86` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `G07-3` | `num_rows=96, cache_capacity=6, perm_table_blocks=3, restore_rows_per_block=8` | `476` | `270` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`841`** | **`409`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/G07/v1/reference.sbean
python3 -m checkers.replay --input challenges/G07/v1/reference.sbean
```
