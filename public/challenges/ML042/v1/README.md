# ML042 (v1) — Hadamard and alternative orthogonal transform factorizations

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact integer add/sub DAG factorization for orthogonal Paley Type-I Hadamard matrices of orders 8, 12, and 20 (H*H^T = n*I_n; includes non-power-of-two orders 12 and 20 where standard radix-2 butterfly does not apply).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact integer add/sub count only; excludes final 1/sqrt(n) scaling and floating-point rounding.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Exact additions and subtractions`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML042-1` | `num_inputs=8, max_ops=64, max_l1=16, num_outputs=8` | `56` | `38` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML042-2` | `num_inputs=12, max_ops=140, max_l1=24, num_outputs=12` | `132` | `82` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML042-3` | `num_inputs=20, max_ops=388, max_l1=40, num_outputs=20` | `380` | `218` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`568`** | **`338`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML042/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML042/v1/reference.sbean
```
