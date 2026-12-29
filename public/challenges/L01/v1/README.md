# L01 (v1) — Rectangular transpose

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact rectangular-transpose tile-visit permutation & LRU scratch-block transfer model (N = 32, 64, 96 tiles; cap = 4, 5, 6); charges exact cache misses + permutation table + output restoration.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.PermutationCache.checkPermCache_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete permutation & fully-associative LRU block-transfer schedule contract only; hardware wall-clock latency and floating-point arithmetic are outside the Lean model.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled block transfers (LRU cache misses + permutation table + output restoration)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `L01-1` | `num_rows=32, cache_capacity=4, perm_table_blocks=1, restore_rows_per_block=8` | `111` | `50` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `L01-2` | `num_rows=64, cache_capacity=5, perm_table_blocks=2, restore_rows_per_block=8` | `249` | `86` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `L01-3` | `num_rows=96, cache_capacity=6, perm_table_blocks=3, restore_rows_per_block=8` | `487` | `275` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`847`** | **`411`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/L01/v1/reference.sbean
python3 -m checkers.replay --input challenges/L01/v1/reference.sbean
```
