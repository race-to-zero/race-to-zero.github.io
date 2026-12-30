# ML067 (v1) — Gradient clipping and norm reduction

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact BSP hierarchical two-island norm AllReduce schedule across 4, 6, and 8 ranks (2 chunks, cheap intra-island=1, expensive bridge=5..7).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.CommunicationSchedule.checkCommSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete BSP collective schedule abstraction only; does not verify floating-point reductions or hardware NCCL timing.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modeled alpha-beta latency + bandwidth transfer cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML067-1` | `num_ranks=4, num_chunks=2, port_limit=1, max_rounds=20, max_transfers=28, alpha=10, num_edges=8` | `148` | `68` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML067-2` | `num_ranks=6, num_chunks=2, port_limit=1, max_rounds=28, max_transfers=36, alpha=12, num_edges=16` | `280` | `112` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML067-3` | `num_ranks=8, num_chunks=2, port_limit=1, max_rounds=36, max_transfers=44, alpha=14, num_edges=28` | `444` | `164` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`872`** | **`344`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML067/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML067/v1/reference.sbean
```
