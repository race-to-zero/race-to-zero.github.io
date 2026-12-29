# K04 (v2) — PCA covariance formation (v2)

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact coupled symmetric Gram-matrix (X^T X upper triangle) quadratic-form polynomial circuits (v2 successor to formally optimal K04 v1; X shapes 2x4, 2x5, 4x4; cost = scalar multiplications).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAGWitness_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `K04-1` | `num_inputs=8, max_ops=180, max_muls=64, max_add_subs=180, cost_metric=muls, num_outputs=10` | `20` | `19` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `K04-2` | `num_inputs=10, max_ops=180, max_muls=64, max_add_subs=180, cost_metric=muls, num_outputs=15` | `30` | `28` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `K04-3` | `num_inputs=16, max_ops=190, max_muls=64, max_add_subs=180, cost_metric=muls, num_outputs=10` | `40` | `38` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`90`** | **`85`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/K04/v2/reference.sbean
python3 -m checkers.replay --input challenges/K04/v2/reference.sbean
```
