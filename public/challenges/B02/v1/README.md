# B02 (v1) — Softmax backward

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact dense coupled signed-integer softmax-backward row Jacobian-vector linear DAG abstraction (12x12, 14x14, 16x16 structured signed matrices; cost = binary add/sub ops). Covers discrete linear J_s*v subproblem only; does not verify floating-point softmax or full autograd.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fwd+bwd linear Jacobian-vector subproblem only; does not verify floating-point softmax backward kernels.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Binary additions and subtractions`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `B02-1` | `num_inputs=12, max_ops=240, max_l1=48, num_outputs=12` | `84` | `63` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `B02-2` | `num_inputs=14, max_ops=240, max_l1=48, num_outputs=14` | `97` | `81` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `B02-3` | `num_inputs=16, max_ops=240, max_l1=48, num_outputs=16` | `112` | `97` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`293`** | **`241`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/B02/v1/reference.sbean
python3 -m checkers.replay --input challenges/B02/v1/reference.sbean
```
