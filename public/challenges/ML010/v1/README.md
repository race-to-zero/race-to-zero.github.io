# ML010 (v1) — Unstructured sparse GEMV with shared intermediate sums

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact shift-add linear DAG over unstructured sparse ternary {-1,0,+1} matrices (16x16, 20x20, 24x24, ~28-35% nnz with correlated sparse motifs) minimizing total add/sub/neg/shl operations under bounded L1 norm.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.QuantizedLinear.checkQuantLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact integer shift-add linear DAG only; excludes sparse index decoding overhead and GPU memory bandwidth.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Shift-add operations (add/sub/neg/shl)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML010-1` | `max_depth=32, max_ops=111, n_in=16, n_out=16, max_l1_norm=19, max_shift=4, nnz=107` | `95` | `84` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML010-2` | `max_depth=32, max_ops=151, n_in=20, n_out=20, max_l1_norm=18, max_shift=4, nnz=144` | `135` | `117` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML010-3` | `max_depth=32, max_ops=207, n_in=24, n_out=24, max_l1_norm=20, max_shift=4, nnz=209` | `191` | `176` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`421`** | **`377`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML010/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML010/v1/reference.sbean
```
