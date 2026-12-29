# K08 (v1) — Histogram tree split

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact integer LinearDAG prefix/suffix histogram-split subproblem (num_inputs = 6, 8, 10; outputs = 8, 12, 16; cost = binary additions/subtractions), capturing exact split-sum reuse rather than full decision-tree training.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Binary additions and subtractions under fixed depth and storage limits`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `K08-1` | `num_inputs=6, max_ops=32, max_l1=10, num_outputs=8` | `16` | `9` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `K08-2` | `num_inputs=8, max_ops=44, max_l1=12, num_outputs=12` | `36` | `13` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `K08-3` | `num_inputs=10, max_ops=72, max_l1=14, num_outputs=16` | `64` | `17` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`116`** | **`39`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/K08/v1/reference.sbean
python3 -m checkers.replay --input challenges/K08/v1/reference.sbean
```
