# P04 (v1) — Spatial halo exchange

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete collective communication scheduling abstraction for 2D-torus 8-neighbor (orthogonal + diagonal) spatial halo exchange (2x3, 2x4, 3x4 rank grids; port_limit = 2; cost = alpha*rounds + directed link bytes). Does not verify floating-point stencil arithmetic.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.CommunicationSchedule.checkCommSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete collective communication schedule contract only; does not verify floating-point kernel arithmetic, autograd, or hardware NCCL lowering.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled collective communication cost (alpha * rounds + directed link bytes)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `P04-1` | `num_ranks=6, num_chunks=6, port_limit=2, max_rounds=9, max_transfers=62, alpha=6, num_edges=18` | `78` | `72` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `P04-2` | `num_ranks=8, num_chunks=8, port_limit=2, max_rounds=9, max_transfers=72, alpha=6, num_edges=24` | `94` | `88` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `P04-3` | `num_ranks=12, num_chunks=12, port_limit=2, max_rounds=12, max_transfers=128, alpha=6, num_edges=48` | `216` | `210` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`388`** | **`370`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/P04/v1/reference.sbean
python3 -m checkers.replay --input challenges/P04/v1/reference.sbean
```
