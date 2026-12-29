# O03 (v1) — Merge two sorted runs

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `complete_problem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact bounded-depth comparator networks merging two sorted runs of sizes (2, 2) depth<=4, (4, 4) depth<=5, and (8, 8) depth<=6. O03-1 is formally proved optimal (M(2,2)=3); O03-2 and O03-3 remain open.
- **Headroom note:** O03-1 is formally proved optimal (M(2,2) = 3, excluded from search); O03-2 and O03-3 remain open with headroom unknown.
- **Verifier theorem:** `RaceToZero.Families.ComparatorNetwork.checkMergeSortedRunsDepth_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Compare-exchanges at fixed depth`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `O03-1` | `n1=2, n2=2, max_comparators=16, max_depth=4, cost_metric=comps` | `5` | `3` | `3` | `PROVEN_OPTIMAL` | `no` |
| `O03-2` | `n1=4, n2=4, max_comparators=32, max_depth=5, cost_metric=comps` | `13` | `9` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `O03-3` | `n1=8, n2=8, max_comparators=64, max_depth=6, cost_metric=comps` | `33` | `25` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`51`** | **`37`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Formally Verified Lower-Bound Theorems

- `O03-1` (`>= 3`): `RaceToZero.LowerBoundCerts.o03_1_lower_bound_3`

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/O03/v1/reference.sbean
python3 -m checkers.replay --input challenges/O03/v1/reference.sbean
```
