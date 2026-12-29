# V03 (v1) — Factorisation machine interactions

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact integer ArithDAG factorisation-machine bilinear interaction subproblem (cost = scalar multiplications); does not verify FP32 backward.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete integer arithmetic subproblem verified in pure core Lean 4.14.0; does not verify floating-point forward/backward training kernels.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications under fixed addition and storage caps`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `V03-1` | `num_inputs=8, max_ops=128, max_muls=32, max_add_subs=96, cost_metric=muls, num_outputs=2` | `12` | `8` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `V03-2` | `num_inputs=12, max_ops=128, max_muls=32, max_add_subs=96, cost_metric=muls, num_outputs=3` | `18` | `13` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `V03-3` | `num_inputs=16, max_ops=128, max_muls=32, max_add_subs=96, cost_metric=muls, num_outputs=4` | `24` | `18` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`54`** | **`39`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/V03/v1/reference.sbean
python3 -m checkers.replay --input challenges/V03/v1/reference.sbean
```
