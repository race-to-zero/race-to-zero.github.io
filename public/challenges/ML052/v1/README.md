# ML052 (v1) — QKV projection, rotary embeddings and attention fusion

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM QKV+RoPE+attention fusion DAG across 2, 3, and 4 sequence tiles sharing W_q, W_k, W_v, and RoPE tables (size 1).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete QKV+RoPE+attention HBM-IO schedule abstraction only; does not verify floating-point trigonometric or GEMM arithmetic.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML052-1` | `num_nodes=24, capacity=14, allow_recompute=true` | `212` | `111` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML052-2` | `num_nodes=40, capacity=15, allow_recompute=true` | `404` | `260` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML052-3` | `num_nodes=60, capacity=24, allow_recompute=true` | `584` | `278` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`1200`** | **`649`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML052/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML052/v1/reference.sbean
```
