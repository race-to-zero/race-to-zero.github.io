# ML007 (v1) — Binary-weight ({-1,+1}) matrix multiplication circuits (16x16 dense; 32x32, 48x48 structured-support)

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact shift-add linear circuits for binary-weight ({-1,+1}) matrix multiplication: 16x16 dense binary, 32x32 structured block-binary (9 {-1,+1} weights/row), and 48x48 structured block-binary (7 {-1,+1} weights/row). Minimizes exact add/sub/shl/neg ops under bounded depth and L1 norm.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.QuantizedLinear.checkQuantLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Exact shift-add DAG operations (add/sub/shl/neg)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML007-1` | `max_depth=27, max_ops=272, n_in=16, n_out=16, max_l1_norm=48, max_shift=4, nnz=256` | `240` | `128` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `ML007-2` | `max_depth=20, max_ops=288, n_in=32, n_out=32, max_l1_norm=34, max_shift=4, nnz=288` | `256` | `177` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `ML007-3` | `max_depth=18, max_ops=320, n_in=48, n_out=48, max_l1_norm=30, max_shift=4, nnz=336` | `288` | `209` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`784`** | **`514`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML007/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML007/v1/reference.sbean
```
