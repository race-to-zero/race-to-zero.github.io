# ML079 (v1) — All-reduce communication schedules

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact BSP ring+chord AllReduce schedules across 4, 6, and 8 ranks spanning latency-dominated (alpha=20) to bandwidth-heavy (link=4) regimes.
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.CommunicationSchedule.checkCommSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete BSP collective schedule abstraction only; does not verify floating-point reductions or hardware NCCL timing.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modeled alpha-beta latency + bandwidth transfer cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML079-1` | `num_ranks=4, num_chunks=4, port_limit=2, max_rounds=20, max_transfers=40, alpha=20, num_edges=12` | `288` | `168` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML079-2` | `num_ranks=6, num_chunks=6, port_limit=2, max_rounds=38, max_transfers=76, alpha=14, num_edges=18` | `600` | `320` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML079-3` | `num_ranks=8, num_chunks=8, port_limit=2, max_rounds=64, max_transfers=128, alpha=12, num_edges=24` | `1120` | `616` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`2008`** | **`1104`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML079/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML079/v1/reference.sbean
```
