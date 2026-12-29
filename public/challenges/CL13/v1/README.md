# CL13 (v1) — Stable integer sorting

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `complete_problem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact stable comparator-network sorting over all 2^N 0-1 inputs for widths N = 8, 10, 12 with Lean-verified multiset preservation and (key, origIdx) tie-break stability.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ComparatorNetwork.checkStableSortNet_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Compare-exchanges`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `CL13-1` | `width=8, max_comparators=64` | `28` | `22` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `CL13-2` | `width=10, max_comparators=96` | `45` | `35` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `CL13-3` | `width=12, max_comparators=128` | `66` | `47` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`139`** | **`104`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/CL13/v1/reference.sbean
python3 -m checkers.replay --input challenges/CL13/v1/reference.sbean
```
