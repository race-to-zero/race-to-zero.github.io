# Q01 (v1) — Outlier-split projection

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact signed-integer outlier-split linear projection straight-line DAGs (10x10, 12x12, 14x14 structured integer matrices; cost = binary add/sub operations under bounded L1 register norms).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Binary additions and subtractions`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `Q01-1` | `num_inputs=10, max_ops=128, max_l1=32, num_outputs=10` | `75` | `55` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `Q01-2` | `num_inputs=12, max_ops=134, max_l1=32, num_outputs=12` | `102` | `76` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `Q01-3` | `num_inputs=14, max_ops=174, max_l1=32, num_outputs=14` | `142` | `114` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`319`** | **`245`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/Q01/v1/reference.sbean
python3 -m checkers.replay --input challenges/Q01/v1/reference.sbean
```
