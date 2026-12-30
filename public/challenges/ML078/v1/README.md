# ML078 (v1) — Shared matrix-state updates across multiple heads

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact integer bilinear tensor decompositions for multi-head shared matrix-state updates: 2-head transposed S^T*U_h (16->14), asymmetric <3,3,2>+<2,2,2> state update (26->22), and folded 4x4 matrix-state GEMM <4,4,4> (64->49 Strassen^2 over Z; OPEN_RESEARCH, distinct from ML001-3 <3,3,3> Laderman 23).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.BilinearTensor.checkBilinearTensor_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact integer bilinear rank only; excludes recurrent softmax normalization, floating-point rounding, and GPU timing.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Bilinear multiplications (tensor rank R)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML078-1` | `n_a=4, n_b=8, n_c=8, max_rank=24, max_add_ops=256, max_denom=8, num_entries=16` | `16` | `14` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML078-2` | `n_a=13, n_b=10, n_c=10, max_rank=34, max_add_ops=256, max_denom=8, num_entries=26` | `26` | `22` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML078-3` | `n_a=16, n_b=16, n_c=16, max_rank=72, max_add_ops=636, max_denom=8, num_entries=64` | `64` | `49` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`106`** | **`85`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML078/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML078/v1/reference.sbean
```
