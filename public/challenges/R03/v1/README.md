# R03 (v1) — Delta-rule memory

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact coupled symmetric bilinear delta-memory update polynomials (A*B_h + B_h*A for shared 2x2 memory state A and h = 1, 2, 3 update blocks; cost = scalar multiplications).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAGWitness_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `R03-1` | `num_inputs=8, max_ops=128, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=4` | `16` | `15` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `R03-2` | `num_inputs=12, max_ops=172, max_muls=64, max_add_subs=144, cost_metric=muls, num_outputs=8` | `32` | `31` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `R03-3` | `num_inputs=16, max_ops=226, max_muls=64, max_add_subs=184, cost_metric=muls, num_outputs=12` | `48` | `47` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`96`** | **`93`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/R03/v1/reference.sbean
python3 -m checkers.replay --input challenges/R03/v1/reference.sbean
```
