# K07 (v1) — Logistic regression curvature

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact logistic-regression Hessian-vector product (X^T diag(d) X) v polynomial circuits for frozen design matrices X (4x3, 5x3, 6x4; bilinear in diagonal curvature d and direction v; cost = scalar multiplications).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAGWitness_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `K07-1` | `num_inputs=7, max_ops=128, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=3` | `21` | `9` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `K07-2` | `num_inputs=8, max_ops=128, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=3` | `30` | `9` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `K07-3` | `num_inputs=10, max_ops=184, max_muls=70, max_add_subs=146, cost_metric=muls, num_outputs=4` | `54` | `16` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`105`** | **`34`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/K07/v1/reference.sbean
python3 -m checkers.replay --input challenges/K07/v1/reference.sbean
```
