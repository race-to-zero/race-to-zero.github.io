# B03 (v1) — Dropout and residual addition

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Discrete Boolean masked-residual adder micro-circuit (x0 = keep-mask bit; remaining bits form activation + residual operands, N = 5, 5, 7 -> N = 4, 5, 6; cost = total logic gates). Does not verify floating-point dropout scaling or backward gradient kernels.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.BitwiseCircuit.checkBitDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete Boolean circuit subproblem verified in pure core Lean 4.14.0; does not verify floating-point forward/backward training kernels.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Boolean logic gates`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `B03-1` | `num_inputs=5, max_ops=64, cost_mode=total, num_outputs=3` | `23` | `11` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `B03-2` | `num_inputs=6, max_ops=64, cost_mode=total, num_outputs=3` | `23` | `11` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `B03-3` | `num_inputs=6, max_ops=64, cost_mode=total, num_outputs=3` | `32` | `16` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`78`** | **`38`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/B03/v1/reference.sbean
python3 -m checkers.replay --input challenges/B03/v1/reference.sbean
```
