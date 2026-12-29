# H07 (v2) — Coupled bilinear cosine-rotation transform (v2)

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact integer ArithDAG coupled bilinear cosine-rotation transform (v2 successor to formally optimal H07 v1; num_inputs = 12, 14, 16; outputs = 8, 10, 12; cost = scalar multiplications under fixed add/sub and op caps), not full floating-point 1D/2D DCT kernels.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAGWitness_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `H07-1` | `num_inputs=12, max_ops=48, max_muls=24, max_add_subs=48, cost_metric=muls, num_outputs=8` | `16` | `12` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `H07-2` | `num_inputs=14, max_ops=54, max_muls=28, max_add_subs=54, cost_metric=muls, num_outputs=10` | `20` | `15` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `H07-3` | `num_inputs=16, max_ops=60, max_muls=32, max_add_subs=60, cost_metric=muls, num_outputs=12` | `24` | `18` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`60`** | **`45`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/H07/v2/reference.sbean
python3 -m checkers.replay --input challenges/H07/v2/reference.sbean
```
