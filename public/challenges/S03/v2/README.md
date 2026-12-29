# S03 (v2) — Affine recurrence (v2)

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact dense coupled signed-integer multi-rate affine-recurrence linear DAGs (v2 successor to formally optimal S03 v1; 12x12, 14x14, 16x16 matrices in {-2,-1,0,1,2}; cost = binary add/sub ops).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Binary additions and subtractions`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `S03-1` | `num_inputs=12, max_ops=240, max_l1=48, num_outputs=12` | `84` | `67` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `S03-2` | `num_inputs=14, max_ops=240, max_l1=48, num_outputs=14` | `97` | `76` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `S03-3` | `num_inputs=16, max_ops=240, max_l1=48, num_outputs=16` | `109` | `92` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`290`** | **`235`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/S03/v2/reference.sbean
python3 -m checkers.replay --input challenges/S03/v2/reference.sbean
```
