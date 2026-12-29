# S05 (v1) — Stable expert dispatch

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `complete_problem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact stable expert-dispatch routing comparator networks over all 2^N 0-1 inputs for widths N = 6, 8, 10 with Lean-verified (key, origIdx) stability.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ComparatorNetwork.checkStableSortNet_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Compare-exchanges`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `S05-1` | `width=6, max_comparators=48` | `15` | `13` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `S05-2` | `width=8, max_comparators=60` | `28` | `21` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `S05-3` | `width=10, max_comparators=77` | `45` | `33` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`88`** | **`67`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/S05/v1/reference.sbean
python3 -m checkers.replay --input challenges/S05/v1/reference.sbean
```
