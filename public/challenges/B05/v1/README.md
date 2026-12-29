# B05 (v1) — Channel shuffle with projection

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete channel-shuffle with grouped projection block-visit permutation schedule under fixed LRU cache (N = 64, 96, 128 channel groups; cap = 5, 6, 7).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.PermutationCache.checkPermCache_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete cache-locality permutation schedule only; does not verify floating-point projection arithmetic.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled block transfers (LRU cache misses + permutation table + output restoration)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `B05-1` | `num_rows=64, cache_capacity=5, perm_table_blocks=2, restore_rows_per_block=8` | `244` | `43` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `B05-2` | `num_rows=96, cache_capacity=6, perm_table_blocks=3, restore_rows_per_block=8` | `387` | `191` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `B05-3` | `num_rows=128, cache_capacity=7, perm_table_blocks=4, restore_rows_per_block=8` | `529` | `191` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`1160`** | **`425`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/B05/v1/reference.sbean
python3 -m checkers.replay --input challenges/B05/v1/reference.sbean
```
