# D02 (v1) — Focal loss

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `scheduling_abstraction`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Discrete fwd+bwd focal-loss tropical (max,+) log-probability & margin contraction circuits over Z^N (10x10, 12x12, 16x16 matrices; cost = tropical ops). Does not verify floating-point focal loss or autograd.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.TropicalCircuit.checkMaxPlusDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Discrete fwd+bwd tropical log-margin subproblem only; does not verify floating-point focal loss gradients.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Tropical (max,+) operations`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `D02-1` | `num_inputs=10, max_ops=160, semiring=max_plus, num_outputs=10` | `74` | `68` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `D02-2` | `num_inputs=12, max_ops=160, semiring=max_plus, num_outputs=12` | `114` | `97` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `D02-3` | `num_inputs=16, max_ops=186, semiring=max_plus, num_outputs=16` | `154` | `140` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`342`** | **`305`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/D02/v1/reference.sbean
python3 -m checkers.replay --input challenges/D02/v1/reference.sbean
```
