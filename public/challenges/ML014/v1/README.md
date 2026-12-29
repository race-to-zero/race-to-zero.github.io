# ML014 (v1) — Joint forward+backward linear-layer bilinear computation (Y=XW, dX, dW)

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact joint forward+backward linear-layer bilinear tensor (Y=XW, dX=dY W^T, dW=X^T dY) over Z for (B,I,O) in {(2,2,2), (2,3,2), (2,3,3)} (naive 24/36/54 -> 3x-fast reference 21/33/45). Forward and backward share X and W inputs; covers exact integer multilinearity, not FP rounding.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.BilinearTensor.checkBilinearTensor_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact integer bilinear forward+backward linear-layer tensor only; does not verify floating-point rounding.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Joint fwd+bwd bilinear multiplications (tensor rank R)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML014-1` | `n_a=8, n_b=8, n_c=12, max_rank=24, max_add_ops=246, max_denom=1000, num_entries=24` | `24` | `21` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML014-2` | `n_a=10, n_b=10, n_c=16, max_rank=36, max_add_ops=254, max_denom=1000, num_entries=36` | `36` | `33` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML014-3` | `n_a=12, n_b=15, n_c=21, max_rank=54, max_add_ops=408, max_denom=1000, num_entries=54` | `54` | `45` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`114`** | **`99`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML014/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML014/v1/reference.sbean
```
