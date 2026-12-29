# O01 (v1) — Median filter network

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `complete_problem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact median-selecting comparator networks over all 2^N 0-1 inputs for widths N = 5 (mid=2), N = 6 (mid=2), and N = 7 (mid=3), minimizing compare-exchange count.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ComparatorNetwork.checkMedian01_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Compare-exchanges`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `O01-1` | `width=5, mid=2, max_comparators=16` | `10` | `8` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `O01-2` | `width=6, mid=2, max_comparators=24` | `15` | `11` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `O01-3` | `width=7, mid=3, max_comparators=32` | `21` | `15` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`46`** | **`34`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/O01/v1/reference.sbean
python3 -m checkers.replay --input challenges/O01/v1/reference.sbean
```
