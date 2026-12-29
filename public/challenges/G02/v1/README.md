# G02 (v1) — Weighted shortest paths

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `complete_problem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact integer min-plus tropical shortest-path distance operator over all Z^N (4x4, 6x6, 8x8 structured multi-source DAGs; cost = tropical DAG ops).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.TropicalCircuit.checkMinPlusDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Tropical min-plus ops`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `G02-1` | `num_inputs=4, max_ops=64, semiring=min_plus, num_outputs=4` | `24` | `22` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `G02-2` | `num_inputs=6, max_ops=64, semiring=min_plus, num_outputs=6` | `46` | `40` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `G02-3` | `num_inputs=8, max_ops=84, semiring=min_plus, num_outputs=8` | `68` | `58` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`138`** | **`120`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/G02/v1/reference.sbean
python3 -m checkers.replay --input challenges/G02/v1/reference.sbean
```
