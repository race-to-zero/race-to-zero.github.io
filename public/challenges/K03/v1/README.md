# K03 (v1) — Lloyd clustering update

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact anisotropic weighted Lloyd k-means pairwise squared-distance polynomial circuits (sum_d w_d * (x_{i,d} - c_{j,d})^2 across P points and C centroids; cost = scalar multiplications).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAGWitness_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `K03-1` | `num_inputs=8, max_ops=128, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=4` | `24` | `16` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `K03-2` | `num_inputs=15, max_ops=196, max_muls=70, max_add_subs=128, cost_metric=muls, num_outputs=6` | `54` | `33` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `K03-3` | `num_inputs=12, max_ops=199, max_muls=70, max_add_subs=128, cost_metric=muls, num_outputs=9` | `54` | `30` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`132`** | **`79`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/K03/v1/reference.sbean
python3 -m checkers.replay --input challenges/K03/v1/reference.sbean
```
