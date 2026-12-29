# L02 (v1) — In-place tensor permutation

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `complete_problem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact in-place tensor-permutation block-cycle ordering under fixed LRU cache & restoration cost (N = 32, 64, 96 block groups; cap = 4, 5, 6).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.PermutationCache.checkPermCache_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled block transfers (LRU cache misses + permutation table + output restoration)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `L02-1` | `num_rows=32, cache_capacity=4, perm_table_blocks=1, restore_rows_per_block=8` | `118` | `46` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `L02-2` | `num_rows=64, cache_capacity=5, perm_table_blocks=2, restore_rows_per_block=8` | `256` | `88` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `L02-3` | `num_rows=96, cache_capacity=6, perm_table_blocks=3, restore_rows_per_block=8` | `488` | `273` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`862`** | **`407`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/L02/v1/reference.sbean
python3 -m checkers.replay --input challenges/L02/v1/reference.sbean
```
