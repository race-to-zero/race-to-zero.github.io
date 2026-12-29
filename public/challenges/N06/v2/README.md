# N06 (v2) — Squared distance matrix (v2)

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact coupled algebraic matrix multiplication frontiers (v2 successor to formally optimal N06 v1): <3,2,3> bilinear tensor (18 naive, Winograd 15), 3x3 matrix squaring A^2 (27 naive), and 3x3 symmetric-times-general S*B (27 naive); cost = scalar multiplications.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAGWitness_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `N06-1` | `num_inputs=12, max_ops=180, max_muls=64, max_add_subs=180, cost_metric=muls, num_outputs=9` | `18` | `17` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `N06-2` | `num_inputs=9, max_ops=180, max_muls=64, max_add_subs=180, cost_metric=muls, num_outputs=9` | `27` | `26` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `N06-3` | `num_inputs=15, max_ops=180, max_muls=64, max_add_subs=180, cost_metric=muls, num_outputs=9` | `27` | `26` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`72`** | **`69`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/N06/v2/reference.sbean
python3 -m checkers.replay --input challenges/N06/v2/reference.sbean
```
