# H03 (v1) — Sparse matrix product

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `complete_problem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact sparse matrix-product (SpGEMM) output-row permutation minimizing LRU column-panel misses + restoration (N = 32, 64, 96 rows; cap = 5, 6, 7).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.PermutationCache.checkPermCache_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled block transfers (LRU cache misses + permutation table + output restoration)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `H03-1` | `num_rows=32, cache_capacity=5, perm_table_blocks=1, restore_rows_per_block=8` | `121` | `46` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `H03-2` | `num_rows=64, cache_capacity=6, perm_table_blocks=2, restore_rows_per_block=8` | `267` | `55` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `H03-3` | `num_rows=96, cache_capacity=7, perm_table_blocks=3, restore_rows_per_block=8` | `492` | `213` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`880`** | **`314`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/H03/v1/reference.sbean
python3 -m checkers.replay --input challenges/H03/v1/reference.sbean
```
