# ML012 (v1) — Two-of-four sparse matrix multiplication

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact integer bilinear tensor decomposition for 2:4-pruned left operand A (exactly 2 nonzeros per 4-wide K group) times dense B: (2x4)x(4x2) (8->7), (4x4)x(4x2) (16->14), and (4x4)x(4x4) (32->28).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.BilinearTensor.checkBilinearTensor_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact integer bilinear rank over fixed 2:4 support patterns only; excludes 2-bit sparse-index decoding hardware cost.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Bilinear multiplications (tensor rank R)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML012-1` | `n_a=8, n_b=8, n_c=4, max_rank=16, max_add_ops=256, max_denom=8, num_entries=8` | `8` | `7` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML012-2` | `n_a=16, n_b=8, n_c=8, max_rank=24, max_add_ops=256, max_denom=8, num_entries=16` | `16` | `14` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML012-3` | `n_a=16, n_b=16, n_c=16, max_rank=40, max_add_ops=256, max_denom=8, num_entries=32` | `32` | `28` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`56`** | **`49`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML012/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML012/v1/reference.sbean
```
