# ML028 (v1) — Paged KV-cache allocation and access scheduling

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact paged KV-cache request reordering schedule over 16/24/32 requests sharing 4/5 multi-page system prefixes under an associative LRU page cache (capacity 5/6/6), including permutation-table and output-restoration block overhead.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.PermutationCache.checkPermCache_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete LRU page-cache miss model only; does not execute attention kernels or dynamic page-table allocation on GPU.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Paged KV-cache block misses + reordering overhead`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML028-1` | `num_rows=16, cache_capacity=5, perm_table_blocks=1, restore_rows_per_block=4` | `63` | `26` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML028-2` | `num_rows=24, cache_capacity=6, perm_table_blocks=1, restore_rows_per_block=4` | `92` | `33` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML028-3` | `num_rows=32, cache_capacity=6, perm_table_blocks=1, restore_rows_per_block=4` | `120` | `37` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`275`** | **`96`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML028/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML028/v1/reference.sbean
```
