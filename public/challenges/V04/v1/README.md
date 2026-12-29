# V04 (v1) — Sampled dense matrix product

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact integer ArithDAG sampled dense matrix-product bilinear subproblem (cost = scalar multiplications; Strassen/Winograd headroom).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiply-adds including padding and recomputation under fixed auxiliary limits`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `V04-1` | `num_inputs=12, max_ops=128, max_muls=32, max_add_subs=96, cost_metric=muls, num_outputs=8` | `16` | `15` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `V04-2` | `num_inputs=16, max_ops=128, max_muls=32, max_add_subs=96, cost_metric=muls, num_outputs=12` | `24` | `23` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `V04-3` | `num_inputs=20, max_ops=128, max_muls=40, max_add_subs=96, cost_metric=muls, num_outputs=16` | `32` | `31` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`72`** | **`69`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/V04/v1/reference.sbean
python3 -m checkers.replay --input challenges/V04/v1/reference.sbean
```
