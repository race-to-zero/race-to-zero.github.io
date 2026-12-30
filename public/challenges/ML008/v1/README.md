# ML008 (v1) — Low-bit integer matrix multiplication circuits

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact shift-add linear DAGs for signed INT5/INT8 CSD weights in {-17,-15,-12,-9,-7,-6,-5,-3,3,5,6,7,9,12,15,17} across 12x12, 16x16, and 20x20 structured sparse-correlated matrices.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.QuantizedLinear.checkQuantLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact integer shift-add linear DAG only; excludes packed bit-extraction overhead and floating-point dequantization.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Shift-add operations (add/sub/neg/shl)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML008-1` | `max_depth=32, max_ops=253, n_in=12, n_out=12, max_l1_norm=98, max_shift=5, nnz=65` | `237` | `152` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML008-2` | `max_depth=32, max_ops=380, n_in=16, n_out=16, max_l1_norm=121, max_shift=5, nnz=90` | `364` | `243` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML008-3` | `max_depth=32, max_ops=484, n_in=20, n_out=20, max_l1_norm=137, max_shift=5, nnz=128` | `468` | `298` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`1069`** | **`693`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML008/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML008/v1/reference.sbean
```
