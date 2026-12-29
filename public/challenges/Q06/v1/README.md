# Q06 (v1) — Product-quantised lookup

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact product-quantised sub-codebook lookup polynomial circuits (reusing shared query-to-codeword inner products across composite quantized vectors; cost = scalar multiplications).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAGWitness_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `Q06-1` | `num_inputs=12, max_ops=128, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=4` | `16` | `12` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `Q06-2` | `num_inputs=16, max_ops=128, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=9` | `36` | `24` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `Q06-3` | `num_inputs=24, max_ops=163, max_muls=70, max_add_subs=128, cost_metric=muls, num_outputs=9` | `54` | `36` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`106`** | **`72`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/Q06/v1/reference.sbean
python3 -m checkers.replay --input challenges/Q06/v1/reference.sbean
```
