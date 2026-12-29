# H07 (v1) — Discrete cosine transform

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact integer ArithDAG bilinear DCT-butterfly subproblem (num_inputs = 6, 10, 14; outputs = 2, 4, 6; cost = scalar multiplications under fixed add/sub and op caps), not full floating-point 1D/2D DCT kernels.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications under fixed addition and storage caps`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `H07-1` | `num_inputs=6, max_ops=26, max_muls=12, max_add_subs=18, cost_metric=muls, num_outputs=2` | `8` | `4` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `H07-2` | `num_inputs=10, max_ops=40, max_muls=20, max_add_subs=24, cost_metric=muls, num_outputs=4` | `16` | `8` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `H07-3` | `num_inputs=14, max_ops=54, max_muls=28, max_add_subs=30, cost_metric=muls, num_outputs=6` | `24` | `12` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`48`** | **`24`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/H07/v1/reference.sbean
python3 -m checkers.replay --input challenges/H07/v1/reference.sbean
```
