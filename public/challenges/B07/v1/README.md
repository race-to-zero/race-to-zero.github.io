# B07 (v1) — Object detection suppression

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact integer max-plus overlapping neighborhood dominance operator (4x4, 6x6, 8x8 IoU-cluster suppression windows; cost = tropical DAG ops).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.TropicalCircuit.checkMaxPlusDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Tropical max-plus ops`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `B07-1` | `num_inputs=4, max_ops=64, semiring=max_plus, num_outputs=4` | `24` | `18` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `B07-2` | `num_inputs=6, max_ops=64, semiring=max_plus, num_outputs=6` | `38` | `28` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `B07-3` | `num_inputs=8, max_ops=68, semiring=max_plus, num_outputs=8` | `52` | `38` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`114`** | **`84`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/B07/v1/reference.sbean
python3 -m checkers.replay --input challenges/B07/v1/reference.sbean
```
