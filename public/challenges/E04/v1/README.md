# E04 (v1) — Shampoo statistics

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact integer ArithDAG symmetric Gram-matrix G*G^T Shampoo statistics subproblem (cost = scalar multiplications); does not verify FP32 backward.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete integer arithmetic subproblem verified in pure core Lean 4.14.0; does not verify floating-point forward/backward training kernels.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiply-adds including padding and recomputation under fixed auxiliary limits`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `E04-1` | `num_inputs=8, max_ops=128, max_muls=32, max_add_subs=96, cost_metric=muls, num_outputs=12` | `24` | `20` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `E04-2` | `num_inputs=12, max_ops=128, max_muls=44, max_add_subs=96, cost_metric=muls, num_outputs=18` | `36` | `32` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `E04-3` | `num_inputs=16, max_ops=136, max_muls=56, max_add_subs=96, cost_metric=muls, num_outputs=24` | `48` | `44` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`108`** | **`96`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/E04/v1/reference.sbean
python3 -m checkers.replay --input challenges/E04/v1/reference.sbean
```
