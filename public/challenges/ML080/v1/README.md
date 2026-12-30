# ML080 (v1) — Reduce-scatter and all-gather joint optimization

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact BSP joint ReduceScatter+AllGather (FSDP/ZeRO-3 style) schedules across 4, 6, and 8 ranks minimizing alpha*rounds + ring traffic.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.CommunicationSchedule.checkCommSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete BSP collective schedule abstraction only; does not verify floating-point reductions or hardware NCCL timing.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modeled alpha-beta latency + bandwidth transfer cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML080-1` | `num_ranks=4, num_chunks=4, port_limit=2, max_rounds=20, max_transfers=40, alpha=10, num_edges=8` | `168` | `108` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML080-2` | `num_ranks=6, num_chunks=6, port_limit=2, max_rounds=38, max_transfers=76, alpha=12, num_edges=12` | `480` | `240` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML080-3` | `num_ranks=8, num_chunks=8, port_limit=2, max_rounds=64, max_transfers=128, alpha=14, num_edges=16` | `1008` | `420` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`1656`** | **`768`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML080/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML080/v1/reference.sbean
```
