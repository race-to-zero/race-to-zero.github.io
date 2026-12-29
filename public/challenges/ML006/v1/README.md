# ML006 (v1) — Ternary ({-1,0,+1}) GEMM multi-column shared-CSE circuits

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact multi-head / multi-column fused ternary ({-1,0,+1}) GEMM circuits sharing input activations across stacked projection heads (32x16, 48x24, 64x32). Minimizes shift-add DAG operations under bounded depth and intermediate L1 norm.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.QuantizedLinear.checkQuantLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Exact shift-add DAG operations (add/sub/shl/neg)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML006-1` | `max_depth=23, max_ops=249, n_in=16, n_out=32, max_l1_norm=40, max_shift=4, nnz=248` | `217` | `126` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `ML006-2` | `max_depth=20, max_ops=293, n_in=24, n_out=48, max_l1_norm=34, max_shift=4, nnz=307` | `261` | `179` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `ML006-3` | `max_depth=21, max_ops=320, n_in=32, n_out=64, max_l1_norm=36, max_shift=4, nnz=351` | `288` | `215` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`766`** | **`520`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML006/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML006/v1/reference.sbean
```
