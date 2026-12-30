# ML003 (v1) — Batched GEMM with shared operands

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact integer bilinear tensor decomposition for 2-batch GEMM [A_0*B, A_1*B] sharing right operand B across <2,2,2> (16->14), <2,3,2> (24->22), and <2,3,3> (36->30).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.BilinearTensor.checkBilinearTensor_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact integer bilinear rank only; excludes floating-point rounding and GPU batching latency.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Bilinear multiplications (tensor rank R)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML003-1` | `n_a=8, n_b=4, n_c=8, max_rank=24, max_add_ops=256, max_denom=8, num_entries=16` | `16` | `14` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML003-2` | `n_a=12, n_b=6, n_c=8, max_rank=32, max_add_ops=256, max_denom=8, num_entries=24` | `24` | `22` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML003-3` | `n_a=12, n_b=9, n_c=12, max_rank=44, max_add_ops=292, max_denom=8, num_entries=36` | `36` | `30` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`76`** | **`66`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML003/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML003/v1/reference.sbean
```
