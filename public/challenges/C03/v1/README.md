# C03 (v1) — Transposed convolution

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact integer ArithDAG 1D transposed-convolution / Winograd bilinear product subproblem (cost = scalar multiplications).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiply-adds including padding and recomputation under fixed auxiliary limits`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `C03-1` | `num_inputs=8, max_ops=128, max_muls=32, max_add_subs=96, cost_metric=muls, num_outputs=6` | `8` | `7` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `C03-2` | `num_inputs=12, max_ops=128, max_muls=32, max_add_subs=96, cost_metric=muls, num_outputs=9` | `12` | `11` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `C03-3` | `num_inputs=16, max_ops=128, max_muls=32, max_add_subs=96, cost_metric=muls, num_outputs=12` | `16` | `15` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`36`** | **`33`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/C03/v1/reference.sbean
python3 -m checkers.replay --input challenges/C03/v1/reference.sbean
```
