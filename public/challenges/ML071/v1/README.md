# ML071 (v1) — Mamba-style state-space forward and backward

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Weighted-SRAM selective SSM (Mamba-style) fwd+bwd DAG carrying state h_t (size 3) and input-dependent gate (size 1) across 4, 6, and 8 steps.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.FusionRematDAG.checkFusionRematDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete SSM HBM-IO schedule abstraction only; does not verify continuous-time discretization or floating-point scan.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Weighted HBM IO + rematerialization cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML071-1` | `num_nodes=22, capacity=12, allow_recompute=true` | `168` | `61` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML071-2` | `num_nodes=32, capacity=13, allow_recompute=true` | `254` | `107` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML071-3` | `num_nodes=42, capacity=14, allow_recompute=true` | `340` | `158` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`762`** | **`326`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML071/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML071/v1/reference.sbean
```
