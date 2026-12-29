# ML005 (v1) — Ternary ({-1,0,+1}) GEMV shift-add circuits (16x16, 32x32, 64x64)

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact shift-add linear circuits for ternary ({-1,0,+1}) GEMV: 16x16 random, 32x32 structured, and 64x64 correlated sparse block-ternary weight matrices over Z^N. Minimizes exact add/sub/shl/neg ops subject to bounded depth and intermediate L1 norm.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.QuantizedLinear.checkQuantLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Exact shift-add DAG operations (add/sub/shl/neg)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML005-1` | `max_depth=21, max_ops=153, n_in=16, n_out=16, max_l1_norm=36, max_shift=4, nnz=137` | `121` | `87` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `ML005-2` | `max_depth=25, max_ops=293, n_in=32, n_out=32, max_l1_norm=44, max_shift=4, nnz=290` | `261` | `158` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `ML005-3` | `max_depth=20, max_ops=269, n_in=64, n_out=64, max_l1_norm=34, max_shift=4, nnz=298` | `237` | `185` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`619`** | **`430`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML005/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML005/v1/reference.sbean
```
