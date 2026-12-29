# K02 (v1) — Nearest-neighbour classification

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact integer ArithDAG batched query-prototype inner-product / distance subproblem (cost = scalar multiplications).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications under fixed addition and storage caps`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `K02-1` | `num_inputs=8, max_ops=128, max_muls=32, max_add_subs=96, cost_metric=muls, num_outputs=4` | `24` | `16` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `K02-2` | `num_inputs=10, max_ops=136, max_muls=44, max_add_subs=108, cost_metric=muls, num_outputs=6` | `36` | `22` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `K02-3` | `num_inputs=12, max_ops=160, max_muls=56, max_add_subs=120, cost_metric=muls, num_outputs=8` | `48` | `28` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`108`** | **`66`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/K02/v1/reference.sbean
python3 -m checkers.replay --input challenges/K02/v1/reference.sbean
```
