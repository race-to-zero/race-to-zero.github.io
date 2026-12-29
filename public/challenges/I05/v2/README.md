# I05 (v2) — Bilinear resampling (v2)

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact coupled polynomial / Toeplitz bilinear convolution tensors (v2 successor to formally optimal I05 v1): 4-tap x 3-tap, 4-tap x 4-tap, and 5-tap x 4-tap full convolutions; cost = scalar multiplications.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAGWitness_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `I05-1` | `num_inputs=7, max_ops=180, max_muls=64, max_add_subs=180, cost_metric=muls, num_outputs=6` | `12` | `11` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `I05-2` | `num_inputs=8, max_ops=180, max_muls=64, max_add_subs=180, cost_metric=muls, num_outputs=7` | `16` | `15` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `I05-3` | `num_inputs=9, max_ops=180, max_muls=64, max_add_subs=181, cost_metric=muls, num_outputs=8` | `20` | `19` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`48`** | **`45`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/I05/v2/reference.sbean
python3 -m checkers.replay --input challenges/I05/v2/reference.sbean
```
