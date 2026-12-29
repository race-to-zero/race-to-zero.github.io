# I06 (v2) — Vertex transforms (v2)

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact coupled Hamilton-quaternion & multi-quaternion 3D/4D bilinear vertex-transform circuits (v2 successor to formally optimal I06 v1; single quaternion 16->8 rank, coupled dual-quaternion q*p1 & q*p2, and coupled triple-quaternion q*p1, q*p2, q*p3; cost = scalar multiplications).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAGWitness_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `I06-1` | `num_inputs=8, max_ops=180, max_muls=64, max_add_subs=180, cost_metric=muls, num_outputs=4` | `16` | `12` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `I06-2` | `num_inputs=12, max_ops=180, max_muls=64, max_add_subs=180, cost_metric=muls, num_outputs=8` | `32` | `24` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `I06-3` | `num_inputs=16, max_ops=216, max_muls=64, max_add_subs=210, cost_metric=muls, num_outputs=12` | `48` | `36` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`96`** | **`72`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/I06/v2/reference.sbean
python3 -m checkers.replay --input challenges/I06/v2/reference.sbean
```
