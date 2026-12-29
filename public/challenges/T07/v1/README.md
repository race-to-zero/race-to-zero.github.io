# T07 (v1) — Latent attention decoding

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact compressed low-rank latent-KV bilinear matrix-multiply polynomials ((2x3)(3x2), (2x3)(3x3), (3x3)(3x2); cost = scalar multiplications; genuine open bilinear tensor-rank subproblems).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAGWitness_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `T07-1` | `num_inputs=16, max_ops=128, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=4` | `16` | `15` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `T07-2` | `num_inputs=20, max_ops=132, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=6` | `24` | `23` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `T07-3` | `num_inputs=20, max_ops=132, max_muls=64, max_add_subs=128, cost_metric=muls, num_outputs=6` | `24` | `23` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`64`** | **`61`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/T07/v1/reference.sbean
python3 -m checkers.replay --input challenges/T07/v1/reference.sbean
```
