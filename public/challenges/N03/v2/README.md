# N03 (v2) — Sparse matrix times vector (competitive v2)

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete row-reordering and fully-associative LRU cache-miss + permutation/restoration block-transfer model over frozen clustered sparse block matrices (16, 32, 64 block rows; cache capacity 5, 6, 7). Abstracts away floating-point SpMV arithmetic.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 2/3 cases.
- **Verifier theorem:** `RaceToZero.N03Competitive.checkCase_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Block transfers including reordering`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `N03-1` | `num_rows=16, cache_capacity=5, perm_table_blocks=1, restore_rows_per_block=4` | `72` | `28` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `N03-2` | `num_rows=32, cache_capacity=6, perm_table_blocks=2, restore_rows_per_block=4` | `155` | `62` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `N03-3` | `num_rows=64, cache_capacity=7, perm_table_blocks=4, restore_rows_per_block=4` | `297` | `118` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`524`** | **`208`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/N03/v2/reference.sbean
python3 -m checkers.replay --input challenges/N03/v2/reference.sbean
```
