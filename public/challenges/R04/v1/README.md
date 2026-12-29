# R04 (v1) — Kernelised linear attention

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact integer ArithDAG kernelised linear attention Q*(K^T*V) associative-contraction subproblem (cost = scalar multiplications).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiply-adds including padding and recomputation under fixed auxiliary limits`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `R04-1` | `num_inputs=10, max_ops=128, max_muls=32, max_add_subs=96, cost_metric=muls, num_outputs=2` | `12` | `11` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `R04-2` | `num_inputs=12, max_ops=128, max_muls=32, max_add_subs=96, cost_metric=muls, num_outputs=3` | `18` | `15` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `R04-3` | `num_inputs=14, max_ops=128, max_muls=32, max_add_subs=96, cost_metric=muls, num_outputs=4` | `24` | `19` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`54`** | **`45`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/R04/v1/reference.sbean
python3 -m checkers.replay --input challenges/R04/v1/reference.sbean
```
