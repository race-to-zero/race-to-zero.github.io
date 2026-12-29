# K06 (v1) — Radial basis SVM inference

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact degree-2 multi-class SVM support-vector bilinear scoring circuits (frozen dual weights w_{c,i} times symbolic query x and support vectors s_i; cost = scalar multiplications).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAGWitness_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `K06-1` | `num_inputs=8, max_ops=128, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=3` | `18` | `14` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `K06-2` | `num_inputs=10, max_ops=128, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=3` | `24` | `20` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `K06-3` | `num_inputs=15, max_ops=165, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=4` | `48` | `39` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`90`** | **`73`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/K06/v1/reference.sbean
python3 -m checkers.replay --input challenges/K06/v1/reference.sbean
```
