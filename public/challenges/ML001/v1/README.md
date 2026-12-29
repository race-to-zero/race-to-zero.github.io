# ML001 (v1) — Dense GEMM exact bilinear rank (<2,2,2>, <2,3,3>, <3,3,3>)

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact non-commutative integer bilinear tensor decompositions for dense GEMM <2,2,2> (naive 8 -> Strassen 7), <2,3,3> (naive 18 -> Hopcroft-Kerr 15), and <3,3,3> (naive 27 -> Laderman 23; open integer rank 19..23). Bounded add_ops prevents linear bloat.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.BilinearTensor.checkBilinearTensor_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Bilinear multiplications (tensor rank R)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML001-1` | `n_a=4, n_b=4, n_c=4, max_rank=8, max_add_ops=146, max_denom=1000, num_entries=8` | `8` | `7` | `Unproved` | `HEADROOM_UNKNOWN` | `no` |
| `ML001-2` | `n_a=6, n_b=9, n_c=6, max_rank=18, max_add_ops=201, max_denom=1000, num_entries=18` | `18` | `15` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML001-3` | `n_a=9, n_b=9, n_c=9, max_rank=27, max_add_ops=226, max_denom=1000, num_entries=27` | `27` | `23` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`53`** | **`45`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML001/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML001/v1/reference.sbean
```
