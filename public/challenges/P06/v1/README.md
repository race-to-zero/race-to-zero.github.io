# P06 (v1) — Vocabulary-parallel loss

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete collective communication scheduling abstraction for vocabulary-parallel loss & gradient AllReduce over 2D torus topologies (2x3, 2x4, 3x4 ranks; intra-row cost 1, inter-row cost 6; cost = alpha*rounds + directed link bytes). Does not verify floating-point softmax or backward gradients.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.CommunicationSchedule.checkCommSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete collective communication schedule contract only; does not verify floating-point kernel arithmetic, autograd, or hardware NCCL lowering.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled collective communication cost (alpha * rounds + directed link bytes)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `P06-1` | `num_ranks=6, num_chunks=3, port_limit=2, max_rounds=34, max_transfers=128, alpha=4, num_edges=18` | `195` | `120` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `P06-2` | `num_ranks=8, num_chunks=4, port_limit=2, max_rounds=60, max_transfers=128, alpha=4, num_edges=24` | `340` | `182` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `P06-3` | `num_ranks=12, num_chunks=4, port_limit=2, max_rounds=48, max_transfers=128, alpha=4, num_edges=48` | `414` | `326` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`949`** | **`628`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/P06/v1/reference.sbean
python3 -m checkers.replay --input challenges/P06/v1/reference.sbean
```
