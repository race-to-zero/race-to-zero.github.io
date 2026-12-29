# CL02 (v1) — All-pairs shortest paths

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `complete_problem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact (min,+) tropical all-pairs shortest-path (APSP) distance contraction circuits over Z^N (10x10, 12x12, 16x16 distance matrices; cost = tropical ops).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.TropicalCircuit.checkMinPlusDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Tropical (min,+) operations`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `CL02-1` | `num_inputs=10, max_ops=160, semiring=min_plus, num_outputs=10` | `74` | `67` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `CL02-2` | `num_inputs=12, max_ops=160, semiring=min_plus, num_outputs=12` | `114` | `104` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `CL02-3` | `num_inputs=16, max_ops=186, semiring=min_plus, num_outputs=16` | `154` | `141` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`342`** | **`312`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/CL02/v1/reference.sbean
python3 -m checkers.replay --input challenges/CL02/v1/reference.sbean
```
