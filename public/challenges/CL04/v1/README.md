# CL04 (v1) — Maximum flow

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete capacitated multi-path s-t multi-chunk flow routing schedules on layered parallel-corridor networks (P = 8, 10, 12 nodes; C = 8, 12, 16 flow chunks; port_limit = 2; cost = alpha*rounds + edge costs). Does not verify continuous real-valued LP flow solvers.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.CommunicationSchedule.checkCommSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete capacitated multi-path flow-routing schedule contract only; does not verify floating-point LP solvers.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled collective communication cost (alpha * rounds + directed link bytes)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `CL04-1` | `num_ranks=6, num_chunks=8, port_limit=2, max_rounds=28, max_transfers=128, alpha=8, num_edges=8` | `128` | `104` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `CL04-2` | `num_ranks=8, num_chunks=12, port_limit=2, max_rounds=28, max_transfers=128, alpha=9, num_edges=12` | `231` | `183` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `CL04-3` | `num_ranks=10, num_chunks=16, port_limit=2, max_rounds=28, max_transfers=128, alpha=10, num_edges=16` | `360` | `280` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`719`** | **`567`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/CL04/v1/reference.sbean
python3 -m checkers.replay --input challenges/CL04/v1/reference.sbean
```
