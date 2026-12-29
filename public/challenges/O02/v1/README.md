# O02 (v1) — Top-k network

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `complete_problem`
- **Lifecycle / Headroom status:** `open` / `POTENTIALLY_VERIFIER_LIMITED`
- **Executable scope:** Exact stable top-k comparator networks for (N=16, k=3), (N=32, k=5), and (N=64, k=8), minimizing compare-exchange count. O02-1 uses unrestricted Hamming-weight<=3 Lean verification; O02-2 is verifier-limited and O02-3 is certificate-scoped.
- **Headroom note:** O02-1 has demonstrated headroom (live record 31 vs ref 35); O02-2 is verifier-limited (excluded from search); O02-3 is potentially verifier-limited (assignable).
- **Verifier theorem:** `RaceToZero.O02TopK.checkO02Case_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Compare-exchanges`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `O02-1` | `width=16, top_k=3, max_comparators=256` | `42` | `35` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `O02-2` | `width=32, top_k=5, max_comparators=1024` | `145` | `102` | `Unproved` | `VERIFIER_LIMITED` | `no` |
| `O02-3` | `width=64, top_k=8, max_comparators=4096` | `476` | `292` | `Unproved` | `POTENTIALLY_VERIFIER_LIMITED` | `yes` |
| **Total** | | **`663`** | **`429`** | **`Unproved`** | **`POTENTIALLY_VERIFIER_LIMITED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/O02/v1/reference.sbean
python3 -m checkers.replay --input challenges/O02/v1/reference.sbean
```
