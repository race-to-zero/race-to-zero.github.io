# Q08 (v1) — Gradient compression with residuals

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete fwd+bwd collective communication schedule for residual-feedback compressed gradient exchange over asymmetric 2D torus interconnects (2x4, 3x4, 4x3 ranks; intra-row cost 1, inter-row cost 7). Does not verify floating-point compression or error feedback.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.CommunicationSchedule.checkCommSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fwd+bwd compressed-gradient collective schedule only; does not verify floating-point quantisation or autograd.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled collective communication cost (alpha * rounds + directed link bytes)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `Q08-1` | `num_ranks=8, num_chunks=6, port_limit=2, max_rounds=32, max_transfers=260, alpha=5, num_edges=24` | `350` | `280` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `Q08-2` | `num_ranks=12, num_chunks=5, port_limit=2, max_rounds=48, max_transfers=260, alpha=5, num_edges=48` | `552` | `442` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `Q08-3` | `num_ranks=12, num_chunks=5, port_limit=2, max_rounds=48, max_transfers=260, alpha=5, num_edges=48` | `552` | `442` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`1454`** | **`1164`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/Q08/v1/reference.sbean
python3 -m checkers.replay --input challenges/Q08/v1/reference.sbean
```
