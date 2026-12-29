# P07 (v1) — Distributed batch statistics

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete collective communication scheduling abstraction for distributed batch-statistics all-reduce (P = 6, 8, 10 ranks; intra-island cost 1, inter-island bridge cost 10; cost = alpha*rounds + directed link bytes). Does not verify floating-point kernel arithmetic.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.CommunicationSchedule.checkCommSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete collective communication schedule contract only; does not verify floating-point kernel arithmetic, autograd, or hardware NCCL lowering.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled collective communication cost (alpha * rounds + directed link bytes)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `P07-1` | `num_ranks=6, num_chunks=3, port_limit=2, max_rounds=24, max_transfers=128, alpha=5, num_edges=16` | `220` | `170` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `P07-2` | `num_ranks=8, num_chunks=3, port_limit=2, max_rounds=32, max_transfers=128, alpha=5, num_edges=20` | `281` | `211` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `P07-3` | `num_ranks=10, num_chunks=3, port_limit=2, max_rounds=40, max_transfers=128, alpha=5, num_edges=24` | `333` | `243` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`834`** | **`624`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/P07/v1/reference.sbean
python3 -m checkers.replay --input challenges/P07/v1/reference.sbean
```
