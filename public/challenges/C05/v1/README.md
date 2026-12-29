# C05 (v1) — Max pooling with backward

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Discrete Boolean priority-winner (first-argmax one-hot gradient routing mask + pooled OR) circuits over all 2^N inputs (N = 4, 5, 6; outputs = N+1; cost = nonlinear AND/OR gates). Does not verify floating-point max-pooling backward kernels.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.BitwiseCircuit.checkBitDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete Boolean circuit subproblem verified in pure core Lean 4.14.0; does not verify floating-point forward/backward training kernels.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Nonlinear Boolean gates (AND/OR)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `C05-1` | `num_inputs=4, max_ops=64, cost_mode=nonlinear, num_outputs=5` | `9` | `7` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `C05-2` | `num_inputs=5, max_ops=64, cost_mode=nonlinear, num_outputs=6` | `14` | `9` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `C05-3` | `num_inputs=6, max_ops=64, cost_mode=nonlinear, num_outputs=7` | `20` | `11` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`43`** | **`27`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/C05/v1/reference.sbean
python3 -m checkers.replay --input challenges/C05/v1/reference.sbean
```
