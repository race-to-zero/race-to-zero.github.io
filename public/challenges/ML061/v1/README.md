# ML061 (v1) — Muon matrix orthogonalization odd polynomial schedule

> **Discover however you want. Submit in Safe Bean. Everyone can verify.**

- **Contract classification:** `mathematical_subproblem`
- **Lifecycle / Headroom status:** `open` / `HEADROOM_DEMONSTRATED`
- **Executable scope:** Exact continuous-domain odd-polynomial composition schedules F = p_T o ... o p_1 for Muon matrix orthogonalization proving forall s in [sigma_min, 1], |F(s) - 1| <= eps_max (cases: [0.25,1] eps=0.05; [0.15,1] eps=0.08; [0.08,1] eps=0.10). Minimizes exact matmul cost sum_t (deg(p_t)+1)/2; does not verify BF16/FP16 hardware rounding.
- **Headroom note:** Concrete valid improvements strictly beating the shipped reference verified on 3/3 cases.
- **Verifier theorem:** `RaceToZero.Families.CertifiedPolyApprox.checkPolyApproxSchedule_sound` (pure core Lean 4.14.0, standard axioms only)
- **Scope disclaimer:** Exact rational continuous-domain scalar singular-value polynomial bound; does not verify BF16/FP16 rounding.

## Frozen Executable Cases

| Case | Executable Shape | Baseline (`Exact matrix multiplications (sum_t (deg(p_t)+1)/2)`) | Shipped Reference (`0` pts) | Lower Bound | Headroom Status | Bot Eligible |
|---|---|---:|---:|---:|---|---|
| `ML061-1` | `domain_scale=10000, domain_lo=2500, domain_hi=10000, eps_num=1, eps_den=20, max_steps=16, max_degree=9, max_matmuls=16, odd_only=true` | `10` | `8` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `ML061-2` | `domain_scale=10000, domain_lo=1500, domain_hi=10000, eps_num=2, eps_den=25, max_steps=16, max_degree=9, max_matmuls=18, odd_only=true` | `12` | `11` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| `ML061-3` | `domain_scale=10000, domain_lo=800, domain_hi=10000, eps_num=1, eps_den=10, max_steps=16, max_degree=9, max_matmuls=20, odd_only=true` | `14` | `12` | `Unproved` | `HEADROOM_DEMONSTRATED` | `yes` |
| **Total** | | **`36`** | **`31`** | **`Unproved`** | **`HEADROOM_DEMONSTRATED`** | **`yes`** |

## Local Check & Replay

```bash
python3 -m checkers.bean.sbean check challenges/ML061/v1/reference.sbean
python3 -m checkers.replay --input challenges/ML061/v1/reference.sbean
```
