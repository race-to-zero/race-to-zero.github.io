# H05 (v2) — Tridiagonal batch solve (v2)

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact open-frontier coupled bilinear matrix-multiplication tensors (v2 successor to formally optimal H05 v1): <2,4,4> (32 naive), <3,3,3> (27 naive; Laderman 23, open rank 19..23!), and <3,3,4> (36 naive; AlphaTensor 29); cost = scalar multiplications.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAGWitness_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `H05-1` | `num_inputs=24, max_ops=186, max_muls=64, max_add_subs=182, cost_metric=muls, num_outputs=8` | `32` | `31` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `H05-2` | `num_inputs=18, max_ops=180, max_muls=64, max_add_subs=180, cost_metric=muls, num_outputs=9` | `27` | `26` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `H05-3` | `num_inputs=21, max_ops=187, max_muls=64, max_add_subs=180, cost_metric=muls, num_outputs=12` | `36` | `35` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`95`** | **`92`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/H05/v2/reference.sbean
python3 -m checkers.replay --input challenges/H05/v2/reference.sbean
```
