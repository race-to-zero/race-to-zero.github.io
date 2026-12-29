# H06 (v1) — Finite element assembly

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `complete_problem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact finite-element mesh connectivity reordering minimizing LRU DOF-block misses + restoration (N = 32, 64, 96 elements; cap = 4, 5, 6).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.PermutationCache.checkPermCache_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled block transfers (LRU cache misses + permutation table + output restoration)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `H06-1` | `num_rows=32, cache_capacity=4, perm_table_blocks=1, restore_rows_per_block=8` | `109` | `52` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `H06-2` | `num_rows=64, cache_capacity=5, perm_table_blocks=2, restore_rows_per_block=8` | `255` | `87` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `H06-3` | `num_rows=96, cache_capacity=6, perm_table_blocks=3, restore_rows_per_block=8` | `489` | `271` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`853`** | **`410`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/H06/v1/reference.sbean
python3 -m checkers.replay --input challenges/H06/v1/reference.sbean
```
