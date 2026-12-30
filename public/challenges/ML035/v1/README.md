# ML035 (v1) — INT2 packing and matrix multiplication

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact shift-add linear DAGs for 4-level signed INT2-style weights in {-3,-2,2,3} (non-ternary 2-bit quantization levels) across 14x14, 18x18, and 22x22 matrices.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.QuantizedLinear.checkQuantLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact integer shift-add linear DAG only; excludes packed bit-extraction overhead and floating-point dequantization.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Shift-add operations (add/sub/neg/shl)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML035-1` | `max_depth=32, max_ops=253, n_in=14, n_out=14, max_l1_norm=53, max_shift=5, nnz=89` | `237` | `129` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML035-2` | `max_depth=32, max_ops=387, n_in=18, n_out=18, max_l1_norm=61, max_shift=5, nnz=112` | `371` | `172` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML035-3` | `max_depth=32, max_ops=509, n_in=22, n_out=22, max_l1_norm=62, max_shift=5, nnz=169` | `493` | `235` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`1101`** | **`536`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML035/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML035/v1/reference.sbean
```
