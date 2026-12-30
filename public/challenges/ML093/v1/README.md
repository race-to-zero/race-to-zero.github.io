# ML093 (v1) — Dynamic batching and request scheduling

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Offline dynamic-batching request reordering over 20, 28, and 36 heterogeneous-length requests sharing bucketed KV pages under associative LRU cache (capacities 6, 7, 7).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.PermutationCache.checkPermCache_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Offline discrete LRU page-cache reordering model only (no online future-blindness constraint or GPU serving timing).

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Paged KV-cache block misses + reordering overhead`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML093-1` | `num_rows=20, cache_capacity=6, perm_table_blocks=1, restore_rows_per_block=4` | `72` | `27` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML093-2` | `num_rows=28, cache_capacity=7, perm_table_blocks=1, restore_rows_per_block=4` | `99` | `34` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML093-3` | `num_rows=36, cache_capacity=7, perm_table_blocks=1, restore_rows_per_block=4` | `125` | `34` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`296`** | **`95`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML093/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML093/v1/reference.sbean
```
