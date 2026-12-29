# R07 (v1) — Multi-scale retention

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact multi-scale geometric-decay polynomial convolution circuits (shared decay kernel across h = 3, 4, 5 retention chunks; cost = scalar multiplications; 8/10/12 inputs, 9/12/15 outputs).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAGWitness_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `R07-1` | `num_inputs=8, max_ops=128, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=9` | `12` | `11` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `R07-2` | `num_inputs=10, max_ops=128, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=12` | `16` | `15` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `R07-3` | `num_inputs=12, max_ops=128, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=15` | `20` | `19` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`48`** | **`45`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/R07/v1/reference.sbean
python3 -m checkers.replay --input challenges/R07/v1/reference.sbean
```
