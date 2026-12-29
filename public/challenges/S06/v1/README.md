# S06 (v1) — Stable stream compaction

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `complete_problem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact stable stream-compaction / predicate-partition comparator networks over all 2^N 0-1 inputs for widths N = 7, 9, 11 with Lean-verified (key, origIdx) stability.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ComparatorNetwork.checkStableSortNet_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Compare-exchanges`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `S06-1` | `width=7, max_comparators=53` | `21` | `17` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `S06-2` | `width=9, max_comparators=68` | `36` | `28` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `S06-3` | `width=11, max_comparators=87` | `55` | `41` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`112`** | **`86`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/S06/v1/reference.sbean
python3 -m checkers.replay --input challenges/S06/v1/reference.sbean
```
