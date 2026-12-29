# V05 (v1) — Graph convolution

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact sparse graph-convolution contraction circuits (fixed sparse adjacency A times symbolic feature matrix X and weight matrix W; cost = scalar multiplications).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAGWitness_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `V05-1` | `num_inputs=10, max_ops=128, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=6` | `24` | `12` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `V05-2` | `num_inputs=12, max_ops=152, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=8` | `48` | `16` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `V05-3` | `num_inputs=14, max_ops=196, max_muls=88, max_add_subs=140, cost_metric=muls, num_outputs=12` | `72` | `24` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`144`** | **`52`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/V05/v1/reference.sbean
python3 -m checkers.replay --input challenges/V05/v1/reference.sbean
```
