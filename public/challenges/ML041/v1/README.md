# ML041 (v1) — Quantized GEMV with outlier decomposition

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact shift-add linear DAG for mixed-scale quantized GEMV with sparse high-magnitude outlier columns (±4, ±8 via shl) plus ternary bulk weights (16x16, 20x20, 24x24), minimizing total add/sub/neg/shl operations.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.QuantizedLinear.checkQuantLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact integer shift-add linear DAG only; does not model floating-point activation outlier detection.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Shift-add operations (add/sub/neg/shl)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML041-1` | `max_depth=32, max_ops=164, n_in=16, n_out=16, max_l1_norm=42, max_shift=4, nnz=128` | `148` | `110` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML041-2` | `max_depth=32, max_ops=230, n_in=20, n_out=20, max_l1_norm=42, max_shift=4, nnz=183` | `214` | `159` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML041-3` | `max_depth=32, max_ops=337, n_in=24, n_out=24, max_l1_norm=47, max_shift=4, nnz=277` | `321` | `250` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`683`** | **`519`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML041/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML041/v1/reference.sbean
```
