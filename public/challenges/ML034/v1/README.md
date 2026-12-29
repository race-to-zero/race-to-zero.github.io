# ML034 (v1) — INT4 shift-add linear multiplication circuits (signed [-8..7])

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact shift-add linear multiplication circuits for signed INT4 ([-8..7]) structured weight matrices (12x12, 16x16, 24x24) using add/sub/shl/neg with bit-plane CSE sharing. Bounded depth and intermediate L1 norm prevent overflow and serial latency blowup.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.QuantizedLinear.checkQuantLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Exact shift-add DAG operations (add/sub/shl/neg)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML034-1` | `max_depth=22, max_ops=215, n_in=12, n_out=12, max_l1_norm=104, max_shift=6, nnz=92` | `183` | `157` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `ML034-2` | `max_depth=23, max_ops=292, n_in=16, n_out=16, max_l1_norm=126, max_shift=6, nnz=146` | `260` | `231` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `ML034-3` | `max_depth=21, max_ops=334, n_in=24, n_out=24, max_l1_norm=106, max_shift=6, nnz=157` | `302` | `267` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`745`** | **`655`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML034/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML034/v1/reference.sbean
```
