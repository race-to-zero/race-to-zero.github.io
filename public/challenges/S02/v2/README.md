# S02 (v2) — Segmented scan (v2)

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact dense coupled signed-integer segmented-scan / Hadamard-prefix linear DAGs (v2 successor to formally optimal S02 v1; 12x12, 14x14, 16x16 matrices in {-2,-1,0,1,2}; cost = binary add/sub ops).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Binary additions and subtractions`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `S02-1` | `num_inputs=12, max_ops=240, max_l1=48, num_outputs=12` | `81` | `66` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `S02-2` | `num_inputs=14, max_ops=240, max_l1=48, num_outputs=14` | `95` | `82` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `S02-3` | `num_inputs=16, max_ops=240, max_l1=48, num_outputs=16` | `112` | `98` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`288`** | **`246`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/S02/v2/reference.sbean
python3 -m checkers.replay --input challenges/S02/v2/reference.sbean
```
