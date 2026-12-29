# K05 (v1) — Gaussian mixture expectation

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact degree-2 Gaussian-mixture diagonal-precision quadratic-form polynomial circuits across K = 3, 4, 5 mixture components with frozen integer precisions; cost = scalar multiplications.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAGWitness_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `K05-1` | `num_inputs=6, max_ops=128, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=3` | `9` | `7` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `K05-2` | `num_inputs=8, max_ops=128, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=4` | `16` | `13` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `K05-3` | `num_inputs=8, max_ops=131, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=5` | `20` | `16` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`45`** | **`36`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/K05/v1/reference.sbean
python3 -m checkers.replay --input challenges/K05/v1/reference.sbean
```
