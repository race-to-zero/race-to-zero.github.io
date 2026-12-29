# K04 (v1) — PCA covariance formation

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `optimal` / `PROVEN_OPTIMAL`
- **Executable scope:** Exact integer ArithDAG symmetric centred-product subproblem (num_inputs = 3, 4, 5; outputs = 3, 6, 10 quadratic polynomials; cost = scalar multiplications). Formally proved optimal under v1 contract via nonlinear monomial rank; does not represent full 128x16 PCA.
- **Headroom note:** All 3 cases formally proved optimal in pure core Lean 4.14.0 (upper = lower = 19). Shipped reference earns 0 pts; archived and excluded from bot search.
- **Verifier theorem:** `RaceToZero.Families.ArithmeticCircuit.checkArithDAG_sound` (pure core Lean 4.14.0, standard axioms only)
- **Lower-bound replay:** `cd checkers/lean && lake build RaceToZero.LowerBoundCerts && python3 check_axioms.py` (shipped reference earns `0` pts; archived and excluded from bot search)

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Scalar multiplications under fixed addition and storage caps`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `K04-1` | `num_inputs=3, max_ops=33, max_muls=16, max_add_subs=21, cost_metric=muls, num_outputs=3` | `12` | `3` | `3` | `PROVEN_OPTIMAL` | `no` |
| `K04-2` | `num_inputs=4, max_ops=54, max_muls=28, max_add_subs=30, cost_metric=muls, num_outputs=6` | `24` | `6` | `6` | `PROVEN_OPTIMAL` | `no` |
| `K04-3` | `num_inputs=5, max_ops=82, max_muls=44, max_add_subs=42, cost_metric=muls, num_outputs=10` | `40` | `10` | `10` | `PROVEN_OPTIMAL` | `no` |
| **Total** | | **`76`** | **`19`** | **`19`** | **`PROVEN_OPTIMAL`** | **`no`** |

## Formally Verified Lower-Bound Theorems

- `K04-1` (`>= 3`): `RaceToZero.LowerBoundCerts.k04_1_mul_lower_bound`
- `K04-2` (`>= 6`): `RaceToZero.LowerBoundCerts.k04_2_mul_lower_bound`
- `K04-3` (`>= 10`): `RaceToZero.LowerBoundCerts.k04_3_mul_lower_bound`

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/K04/v1/reference.sbean
python3 -m checkers.replay --input challenges/K04/v1/reference.sbean
```
