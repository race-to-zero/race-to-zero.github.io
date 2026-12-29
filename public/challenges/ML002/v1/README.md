# ML002 (v1) — Rectangular GEMM exact bilinear rank (<2,3,2>, <2,2,4>, <2,4,4>)

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact non-commutative integer bilinear tensor decompositions for rectangular GEMM <2,3,2> (12 -> 11), <2,2,4> (16 -> 14), and <2,4,4> (32 -> 28 block-Strassen reference; coupled rank <= 26). Bounded add_ops prevents linear bloat.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.BilinearTensor.checkBilinearTensor_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Bilinear multiplications (tensor rank R)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML002-1` | `n_a=6, n_b=6, n_c=4, max_rank=12, max_add_ops=150, max_denom=1000, num_entries=12` | `12` | `11` | `Unproved` | `HEADROOM_UNKNOWN` | `no` |
| `ML002-2` | `n_a=4, n_b=8, n_c=8, max_rank=16, max_add_ops=164, max_denom=1000, num_entries=16` | `16` | `14` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML002-3` | `n_a=8, n_b=16, n_c=8, max_rank=32, max_add_ops=208, max_denom=1000, num_entries=32` | `32` | `28` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`60`** | **`53`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML002/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML002/v1/reference.sbean
```
