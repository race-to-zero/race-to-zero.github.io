# CL06 (v1) — Strongly connected components

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `complete_problem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact directed-graph strongly-connected-components (SCC) adjacency-block visit ordering minimizing LRU block misses + restoration (N = 64, 96, 128 vertices; cap = 5, 6, 7).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.PermutationCache.checkPermCache_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled block transfers (LRU cache misses + permutation table + output restoration)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `CL06-1` | `num_rows=64, cache_capacity=5, perm_table_blocks=2, restore_rows_per_block=8` | `239` | `43` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `CL06-2` | `num_rows=96, cache_capacity=6, perm_table_blocks=3, restore_rows_per_block=8` | `401` | `184` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `CL06-3` | `num_rows=128, cache_capacity=7, perm_table_blocks=4, restore_rows_per_block=8` | `550` | `195` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`1190`** | **`422`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/CL06/v1/reference.sbean
python3 -m checkers.replay --input challenges/CL06/v1/reference.sbean
```
