# ML009 (v1) — Structured sparse GEMM with exact algebraic equivalence

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact integer bilinear tensor decomposition for upper-triangular sparse matrix multiplication C = U*V (i <= p <= j) at dimensions 4x4 (20->19), 5x5 (35->34), and 6x6 (56->53, embedding Hopcroft-Kerr <2,3,3>).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.BilinearTensor.checkBilinearTensor_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact integer bilinear rank over fixed upper-triangular support only; excludes metadata indexing and floating-point rounding.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Bilinear multiplications (tensor rank R)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML009-1` | `n_a=16, n_b=16, n_c=16, max_rank=28, max_add_ops=256, max_denom=8, num_entries=20` | `20` | `19` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML009-2` | `n_a=25, n_b=25, n_c=25, max_rank=43, max_add_ops=256, max_denom=8, num_entries=35` | `35` | `34` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML009-3` | `n_a=36, n_b=36, n_c=36, max_rank=64, max_add_ops=256, max_denom=8, num_entries=56` | `56` | `53` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`111`** | **`106`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML009/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML009/v1/reference.sbean
```
