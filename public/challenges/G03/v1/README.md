# G03 (v1) — PageRank sweep

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `complete_problem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact PageRank sparse-graph vertex-sweep reordering minimizing LRU out-degree block misses + restoration (N = 64, 96, 128 vertices; cap = 5, 6, 7).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.PermutationCache.checkPermCache_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled block transfers (LRU cache misses + permutation table + output restoration)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `G03-1` | `num_rows=64, cache_capacity=5, perm_table_blocks=2, restore_rows_per_block=8` | `264` | `117` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `G03-2` | `num_rows=96, cache_capacity=6, perm_table_blocks=3, restore_rows_per_block=8` | `396` | `190` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `G03-3` | `num_rows=128, cache_capacity=7, perm_table_blocks=4, restore_rows_per_block=8` | `547` | `196` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`1207`** | **`503`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/G03/v1/reference.sbean
python3 -m checkers.replay --input challenges/G03/v1/reference.sbean
```
