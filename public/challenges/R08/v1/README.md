# R08 (v1) — Gated linear attention

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact bilinear gated-channel complex-rotary contraction circuits across h = 3, 4, 5 channels (shared query rotary pair x0,x1 against h gated key-value pairs; cost = scalar multiplications).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAGWitness_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `R08-1` | `num_inputs=8, max_ops=128, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=6` | `12` | `11` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `R08-2` | `num_inputs=10, max_ops=128, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=8` | `16` | `15` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `R08-3` | `num_inputs=12, max_ops=128, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=10` | `20` | `19` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`48`** | **`45`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/R08/v1/reference.sbean
python3 -m checkers.replay --input challenges/R08/v1/reference.sbean
```
