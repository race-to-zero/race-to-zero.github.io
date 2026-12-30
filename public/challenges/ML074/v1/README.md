# ML074 (v1) — Linear attention recurrence

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact integer add/sub DAG factorization for causal kernelized linear-attention state readout operators with anchor column and sliding feature windows (10x10, 12x12, 16x16).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact integer add/sub DAG operation count only; excludes floating-point scaling and GPU recurrence timing.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Exact additions and subtractions`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML074-1` | `num_inputs=10, max_ops=55, max_l1=22, num_outputs=10` | `39` | `28` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML074-2` | `num_inputs=12, max_ops=76, max_l1=26, num_outputs=12` | `60` | `43` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML074-3` | `num_inputs=16, max_ops=121, max_l1=30, num_outputs=16` | `105` | `74` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`204`** | **`145`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML074/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML074/v1/reference.sbean
```
