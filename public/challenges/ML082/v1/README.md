# ML082 (v1) — Expert all-to-all under highly skewed routing

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact BSP personalized skewed MoE All-to-All schedules across 4, 6, and 8 ranks (port_limit=2) concentrating routed chunks onto hot expert ranks 0/1.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.CommunicationSchedule.checkCommSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete BSP collective schedule abstraction only; does not verify floating-point reductions or hardware NCCL timing.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modeled alpha-beta latency + bandwidth transfer cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML082-1` | `num_ranks=4, num_chunks=8, port_limit=2, max_rounds=16, max_transfers=24, alpha=8, num_edges=12` | `76` | `28` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML082-2` | `num_ranks=6, num_chunks=12, port_limit=2, max_rounds=20, max_transfers=28, alpha=10, num_edges=30` | `144` | `54` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML082-3` | `num_ranks=8, num_chunks=16, port_limit=2, max_rounds=24, max_transfers=32, alpha=12, num_edges=56` | `228` | `84` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`448`** | **`166`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML082/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML082/v1/reference.sbean
```
