# S01 (v1) — Inclusive prefix sum

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact integer LinearDAG inclusive prefix-sum circuit (num_inputs = 6, 8, 10; outputs = 6, 8, 10; cost = binary additions), without an explicit parallel-depth cap.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkLinearDAG_sound` (pure core Lean 4.14.0, standard axioms only)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Additions`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `S01-1` | `num_inputs=6, max_ops=32, max_l1=10, num_outputs=6` | `15` | `7` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `S01-2` | `num_inputs=8, max_ops=36, max_l1=12, num_outputs=8` | `28` | `10` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `S01-3` | `num_inputs=10, max_ops=53, max_l1=14, num_outputs=10` | `45` | `13` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`88`** | **`30`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/S01/v1/reference.sbean
python3 -m checkers.replay --input challenges/S01/v1/reference.sbean
```
