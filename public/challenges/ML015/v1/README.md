# ML015 (v1) — Simultaneous input-gradient and weight-gradient computation

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact bilinear tensor rank decomposition for simultaneous backward gradients dX = dY*W^T and dW = X^T*dY sharing dY (no forward Y) across 1/2/3 coupled 2x2 blocks (naive 16/32/48 vs Strassen 14/28/42; cross-gradient sharing headroom remains open).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.BilinearTensor.checkBilinearTensor_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact integer bilinear rank for backward dX+dW only; excludes forward pass and floating-point rounding.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Joint dX+dW bilinear multiplications (tensor rank R)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML015-1` | `n_a=4, n_b=8, n_c=8, max_rank=24, max_add_ops=256, max_denom=8, num_entries=16` | `16` | `14` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML015-2` | `n_a=4, n_b=16, n_c=16, max_rank=40, max_add_ops=256, max_denom=8, num_entries=32` | `32` | `28` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML015-3` | `n_a=4, n_b=24, n_c=24, max_rank=56, max_add_ops=256, max_denom=8, num_entries=48` | `48` | `42` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`96`** | **`84`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML015/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML015/v1/reference.sbean
```
