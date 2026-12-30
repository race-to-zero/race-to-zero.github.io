# ML075 (v1) — Multi-scale retention

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact integer add/sub DAG factorization for multi-head Kronecker-block causal retention operators with distinct per-head sign-decay periods (2x5=10, 2x6=12, 3x5=15).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact integer add/sub DAG operation count only; excludes floating-point scaling and GPU recurrence timing.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Exact additions and subtractions`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML075-1` | `num_inputs=10, max_ops=36, max_l1=18, num_outputs=10` | `20` | `16` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML075-2` | `num_inputs=12, max_ops=46, max_l1=20, num_outputs=12` | `30` | `24` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML075-3` | `num_inputs=15, max_ops=46, max_l1=18, num_outputs=15` | `30` | `26` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`80`** | **`66`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML075/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML075/v1/reference.sbean
```
