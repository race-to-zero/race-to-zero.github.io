# N05 (v1) — FFT butterfly layout

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact integer ArithDAG batched complex radix-2 FFT butterfly multiplications (cost = scalar multiplications; Gauss 3-mul factoring beats naive 4-mul).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Global block transfers`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `N05-1` | `num_inputs=8, max_ops=128, max_muls=32, max_add_subs=96, cost_metric=muls, num_outputs=4` | `8` | `7` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `N05-2` | `num_inputs=12, max_ops=128, max_muls=32, max_add_subs=96, cost_metric=muls, num_outputs=6` | `12` | `11` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `N05-3` | `num_inputs=16, max_ops=128, max_muls=32, max_add_subs=96, cost_metric=muls, num_outputs=8` | `16` | `15` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`36`** | **`33`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/N05/v1/reference.sbean
python3 -m checkers.replay --input challenges/N05/v1/reference.sbean
```
