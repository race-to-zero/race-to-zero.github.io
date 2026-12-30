# ML069 (v1) — Parallel affine recurrence

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact integer add/sub DAG factorization for causal affine-recurrence unrolling operators (signed Toeplitz recurrence matrices of sizes 10x10, 12x12, 14x14).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact integer add/sub DAG operation count only; excludes floating-point scaling and GPU recurrence timing.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Exact additions and subtractions`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML069-1` | `num_inputs=10, max_ops=61, max_l1=28, num_outputs=10` | `45` | `34` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML069-2` | `num_inputs=12, max_ops=82, max_l1=32, num_outputs=12` | `66` | `46` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML069-3` | `num_inputs=14, max_ops=107, max_l1=36, num_outputs=14` | `91` | `60` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`202`** | **`140`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML069/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML069/v1/reference.sbean
```
