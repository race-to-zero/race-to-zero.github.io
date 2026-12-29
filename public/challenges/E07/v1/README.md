# E07 (v1) — Global gradient clipping

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete fwd+bwd collective communication schedule for global gradient-clipping norm AllReduce over 2-island NVLink+IB clusters (P = 8, 10, 12 ranks; C = 6, 6, 8 chunks; bridge cost = 9). Does not verify floating-point norm computation or gradient rescaling.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.CommunicationSchedule.checkCommSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fwd+bwd collective communication schedule only; does not verify floating-point gradient clipping.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Modelled collective communication cost (alpha * rounds + directed link bytes)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `E07-1` | `num_ranks=8, num_chunks=6, port_limit=2, max_rounds=32, max_transfers=260, alpha=5, num_edges=20` | `392` | `322` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `E07-2` | `num_ranks=10, num_chunks=6, port_limit=2, max_rounds=40, max_transfers=260, alpha=5, num_edges=24` | `456` | `366` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `E07-3` | `num_ranks=12, num_chunks=6, port_limit=2, max_rounds=48, max_transfers=260, alpha=5, num_edges=28` | `528` | `418` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`1376`** | **`1106`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/E07/v1/reference.sbean
python3 -m checkers.replay --input challenges/E07/v1/reference.sbean
```
