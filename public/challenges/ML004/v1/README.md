# ML004 (v1) — Multi-output GEMM with shared intermediate computations

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact bilinear tensor rank decomposition over Int for multi-output GEMM [A*B_0..A*B_{k-1}] with shared operand A (2x2), k=2/3/4 outputs (naive 16/24/32 vs Strassen-per-output 14/21/28; cross-output sharing headroom remains open).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.BilinearTensor.checkBilinearTensor_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact integer bilinear rank only; does not model floating-point rounding or GPU kernel throughput.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Multi-output bilinear multiplications (tensor rank R)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML004-1` | `n_a=4, n_b=8, n_c=8, max_rank=24, max_add_ops=256, max_denom=8, num_entries=16` | `16` | `14` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML004-2` | `n_a=4, n_b=12, n_c=12, max_rank=32, max_add_ops=256, max_denom=8, num_entries=24` | `24` | `21` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML004-3` | `n_a=4, n_b=16, n_c=16, max_rank=40, max_add_ops=256, max_denom=8, num_entries=32` | `32` | `28` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`72`** | **`63`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML004/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML004/v1/reference.sbean
```
