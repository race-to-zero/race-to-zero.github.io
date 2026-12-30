# ML094 (v1) — Prefix-cache allocation and eviction

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Offline tree-structured multi-turn prefix-cache request reordering over 24, 32, and 40 requests sharing a common 2-page root prompt plus 4 branch prefixes under LRU cache (capacities 6, 7, 8).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.PermutationCache.checkPermCache_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Offline discrete LRU page-cache reordering model only (no online future-blindness constraint or GPU serving timing).

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Paged KV-cache block misses + reordering overhead`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML094-1` | `num_rows=24, cache_capacity=6, perm_table_blocks=1, restore_rows_per_block=4` | `95` | `31` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML094-2` | `num_rows=32, cache_capacity=7, perm_table_blocks=1, restore_rows_per_block=4` | `126` | `37` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML094-3` | `num_rows=40, cache_capacity=8, perm_table_blocks=1, restore_rows_per_block=4` | `156` | `38` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`377`** | **`106`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML094/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML094/v1/reference.sbean
```
