# I02 (v1) — Box filter bank

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact integer LinearDAG 1D 4-tap box-filter bank (num_inputs = 6, 8, 10; outputs = 3, 5, 7; cost = binary additions/subtractions), representing the core sliding-window linear algebra rather than full 2D image buffers.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Binary additions`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `I02-1` | `num_inputs=6, max_ops=32, max_l1=10, num_outputs=3` | `9` | `8` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `I02-2` | `num_inputs=8, max_ops=32, max_l1=12, num_outputs=5` | `15` | `12` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `I02-3` | `num_inputs=10, max_ops=32, max_l1=14, num_outputs=7` | `21` | `16` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`45`** | **`36`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/I02/v1/reference.sbean
python3 -m checkers.replay --input challenges/I02/v1/reference.sbean
```
