# T04 (v1) — History-based logits penalties

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact sparse token-history penalty update ordering minimizing LRU vocabulary-block reads + restoration (N = 32, 64, 96 token batches; cap = 4, 5, 6).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.PermutationCache.checkPermCache_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete permutation & fully-associative LRU block-transfer schedule contract only; hardware wall-clock latency and floating-point arithmetic are outside the Lean model.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled block transfers (LRU cache misses + permutation table + output restoration)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `T04-1` | `num_rows=32, cache_capacity=4, perm_table_blocks=1, restore_rows_per_block=8` | `117` | `46` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `T04-2` | `num_rows=64, cache_capacity=5, perm_table_blocks=2, restore_rows_per_block=8` | `262` | `86` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `T04-3` | `num_rows=96, cache_capacity=6, perm_table_blocks=3, restore_rows_per_block=8` | `489` | `266` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`868`** | **`398`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/T04/v1/reference.sbean
python3 -m checkers.replay --input challenges/T04/v1/reference.sbean
```
