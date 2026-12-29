# G04 (v1) — Connected components

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact connected-component contraction vertex ordering preserving original vertex map under fixed LRU cache (N = 32, 64, 96 vertices; cap = 4, 5, 6).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.PermutationCache.checkPermCache_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete permutation & fully-associative LRU block-transfer schedule contract only; hardware wall-clock latency and floating-point arithmetic are outside the Lean model.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled block transfers (LRU cache misses + permutation table + output restoration)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `G04-1` | `num_rows=32, cache_capacity=4, perm_table_blocks=1, restore_rows_per_block=8` | `112` | `54` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `G04-2` | `num_rows=64, cache_capacity=5, perm_table_blocks=2, restore_rows_per_block=8` | `257` | `87` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `G04-3` | `num_rows=96, cache_capacity=6, perm_table_blocks=3, restore_rows_per_block=8` | `483` | `275` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`852`** | **`416`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/G04/v1/reference.sbean
python3 -m checkers.replay --input challenges/G04/v1/reference.sbean
```
