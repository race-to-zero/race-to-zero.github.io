# V01 (v1) — Embedding bag pooling

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `complete_problem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact embedding-bag evaluation ordering minimizing LRU table-row block misses + output restoration (N = 32, 64, 96 bags; cap = 5, 6, 7).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.PermutationCache.checkPermCache_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled block transfers (LRU cache misses + permutation table + output restoration)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `V01-1` | `num_rows=32, cache_capacity=5, perm_table_blocks=1, restore_rows_per_block=8` | `126` | `45` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `V01-2` | `num_rows=64, cache_capacity=6, perm_table_blocks=2, restore_rows_per_block=8` | `257` | `54` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `V01-3` | `num_rows=96, cache_capacity=7, perm_table_blocks=3, restore_rows_per_block=8` | `490` | `209` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`873`** | **`308`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/V01/v1/reference.sbean
python3 -m checkers.replay --input challenges/V01/v1/reference.sbean
```
