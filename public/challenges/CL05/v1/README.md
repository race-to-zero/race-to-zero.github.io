# CL05 (v1) — Maximum bipartite matching

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `complete_problem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact Boolean bipartite-matching Hall-condition & augmenting-path indicator circuits over all 2^8 8-edge bipartite subgraphs (M = 6, 7, 8 outputs; cost = nonlinear AND/OR gates).
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.BitwiseCircuit.checkBitDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Nonlinear Boolean gates (AND + OR)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `CL05-1` | `num_inputs=8, max_ops=96, cost_mode=nonlinear, num_outputs=6` | `41` | `35` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `CL05-2` | `num_inputs=8, max_ops=96, cost_mode=nonlinear, num_outputs=7` | `41` | `35` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `CL05-3` | `num_inputs=8, max_ops=96, cost_mode=nonlinear, num_outputs=8` | `41` | `35` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`123`** | **`105`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/CL05/v1/reference.sbean
python3 -m checkers.replay --input challenges/CL05/v1/reference.sbean
```
