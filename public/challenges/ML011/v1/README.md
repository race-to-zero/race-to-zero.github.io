# ML011 (v1) — Block-sparse matrix multiplication

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact integer bilinear tensor decomposition for 2x2-block-sparse matrix products with 3 active blocks on 4x4 (24->21), 4 active blocks on 6x6 (32->28), and 5 coupled active blocks on 6x6 (40->35).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.BilinearTensor.checkBilinearTensor_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact integer bilinear rank over fixed 2x2 block masks only; excludes block-metadata reads and GPU tile scheduling.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Bilinear multiplications (tensor rank R)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML011-1` | `n_a=16, n_b=16, n_c=16, max_rank=32, max_add_ops=256, max_denom=8, num_entries=24` | `24` | `21` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML011-2` | `n_a=36, n_b=36, n_c=36, max_rank=40, max_add_ops=256, max_denom=8, num_entries=32` | `32` | `28` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML011-3` | `n_a=36, n_b=36, n_c=36, max_rank=48, max_add_ops=256, max_denom=8, num_entries=40` | `40` | `35` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`96`** | **`84`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML011/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML011/v1/reference.sbean
```
