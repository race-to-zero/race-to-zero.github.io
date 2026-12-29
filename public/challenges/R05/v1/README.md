# R05 (v1) — Selective state-space scan

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact integer max-plus log-space selective state-space scan operator (4x4, 6x6, 8x8 lower-triangular shifted recurrence matrices; cost = tropical DAG ops).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.TropicalCircuit.checkMaxPlusDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Tropical max-plus ops`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `R05-1` | `num_inputs=4, max_ops=64, semiring=max_plus, num_outputs=4` | `18` | `15` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `R05-2` | `num_inputs=6, max_ops=64, semiring=max_plus, num_outputs=6` | `38` | `33` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `R05-3` | `num_inputs=8, max_ops=82, semiring=max_plus, num_outputs=8` | `66` | `59` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`122`** | **`107`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/R05/v1/reference.sbean
python3 -m checkers.replay --input challenges/R05/v1/reference.sbean
```
