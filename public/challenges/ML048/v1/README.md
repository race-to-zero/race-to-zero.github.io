# ML048 (v1) — Vocabulary-parallel cross-entropy

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_UNKNOWN`
- **Executable scope:** Exact BSP AllReduce communication schedule for vocabulary-parallel cross-entropy logsumexp/gradient reductions across 4/6/8 ranks on heterogeneous intra-island and cross-island bridge links (cost = alpha*rounds + directed link traffic).
- **Headroom note:** Open for algorithmic discovery; neither a tight Lean lower bound nor a strictly better valid candidate has been established yet.
- **Verifier theorem:** `RaceToZero.Families.CommunicationSchedule.checkCommSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete BSP collective schedule abstraction only; does not verify floating-point cross-entropy arithmetic or hardware NCCL timing.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modeled alpha-beta latency + bandwidth transfer cost`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML048-1` | `num_ranks=4, num_chunks=4, port_limit=1, max_rounds=32, max_transfers=40, alpha=10, num_edges=10` | `264` | `84` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML048-2` | `num_ranks=6, num_chunks=3, port_limit=1, max_rounds=38, max_transfers=46, alpha=12, num_edges=16` | `414` | `174` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| `ML048-3` | `num_ranks=8, num_chunks=4, port_limit=2, max_rounds=40, max_transfers=72, alpha=14, num_edges=28` | `544` | `222` | `Unproved` | `HEADROOM_UNKNOWN` | `yes` |
| **Total** | | **`1222`** | **`480`** | **`Unproved`** | **`HEADROOM_UNKNOWN`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML048/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML048/v1/reference.sbean
```
