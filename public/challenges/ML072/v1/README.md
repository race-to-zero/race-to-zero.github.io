# ML072 (v1) — Delta-rule memory updates

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact integer add/sub DAG factorization for stacked rank-1 delta-rule outer-product update matrices (k_t k_t^T blocks appended to identity state, widths 8, 10, 12).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact integer add/sub DAG operation count only; excludes floating-point scaling and GPU recurrence timing.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Exact additions and subtractions`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML072-1` | `num_inputs=8, max_ops=58, max_l1=20, num_outputs=18` | `42` | `23` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML072-2` | `num_inputs=10, max_ops=102, max_l1=24, num_outputs=24` | `86` | `46` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML072-3` | `num_inputs=12, max_ops=162, max_l1=28, num_outputs=30` | `146` | `73` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`274`** | **`142`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML072/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML072/v1/reference.sbean
```
