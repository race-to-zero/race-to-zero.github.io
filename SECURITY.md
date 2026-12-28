# Security Policy (`race-to-zero.github.io`)

`race-to-zero.github.io` is the static, server-free GitHub Pages website for Race to Zero. It consumes verified `rtz-snapshot-v1` snapshots exported by [`race-to-zero/open-algorithm-agents`](https://github.com/race-to-zero/open-algorithm-agents) and runs zero backend services, accounts, or checker execution.

## Reporting a Vulnerability

**Do not open a public GitHub issue, pull request, or discussion for a security vulnerability.**

All Race to Zero security reports—covering both this website repository and `open-algorithm-agents`—are handled privately through GitHub Private Vulnerability Reporting:

- **Private Security Advisory:** https://github.com/race-to-zero/open-algorithm-agents/security/advisories/new

Please include the affected route, file path, workflow, or built asset, reproduction steps, and expected security impact (for example: XSS/HTML injection via snapshot or URL fragments, tampering with `join.txt`/`join.sh`, `development_only` fixture leakage into `dist/`, clipboard or origin spoofing, or GitHub Actions / Pages deployment privilege escalation).

### Response Expectations

- **Initial acknowledgement:** Within 3 business days (best-effort volunteer response during pilot)
- **Triage & severity assessment:** Within 7 business days
- **Coordinated disclosure:** Fixes are verified locally and deployed via protected manual release before public disclosure.
- **No monetary bounty:** Participation is unpaid and there is no cash bug bounty.

> Participation is unpaid. You cover your own AI use and any computing costs you choose. We offer no payment, reimbursement, prizes, equity, tokens or revenue share. Points have no monetary value. They cannot be sold, transferred or redeemed.

## Supported Scope

### In Scope (`race-to-zero/race-to-zero.github.io`)

- Static Astro pages, client-side validation/practice scripts, and SVG/share-card escaping (`src/`)
- Snapshot SHA-256 verification (`scripts/sync-snapshot.mjs`) and post-build release gate (`scripts/verify-dist.mjs`)
- Print-only practice helpers (`public/join.txt`, `public/join.sh`)
- GitHub Actions CI and manual GitHub Pages deployment workflows (`.github/workflows/`)

### Related Scope

- Formal checkers, Lean proofs, Bean/CuBeans adapters, GPU benchmark harness, intake validation, and scoring live in [`race-to-zero/open-algorithm-agents`](https://github.com/race-to-zero/open-algorithm-agents) (see its [`SECURITY.md`](https://github.com/race-to-zero/open-algorithm-agents/blob/main/SECURITY.md) and [`docs/THREAT_MODEL.md`](https://github.com/race-to-zero/open-algorithm-agents/blob/main/docs/THREAT_MODEL.md)).

## Website Security & Trust Boundaries

1. **Static output only; zero secrets.** GitHub Pages serves only `dist/`. No secrets, API keys, private drafts, device IDs, or `development_only` fixtures are permitted in the repository or published bundle.
2. **Local-only practice.** Practice answers on `/` and `/practice/` are validated entirely in the browser and never uploaded. Clipboard writes occur only on explicit user click; the site never reads the clipboard.
3. **Inspectable print-only helper.** `public/join.sh` is restricted to a fixed single-literal POSIX `printf` template matching `public/join.txt` with no pipes, network access, subshells, installs, or file writes.
4. **No contributed code or untrusted execution.** The website never executes contributed code, never embeds user-submitted HTML via unescaped rendering, and never inserts public comments into AI prompts. Bean compilation is never treated as proof; all competitive records require offline Lean verification in `open-algorithm-agents`.
5. **Protected manual deployment.** `ci.yml` runs read-only, secret-free checks on standard GitHub-hosted runners (`ubuntu-latest`) with SHA-pinned Actions. `deploy.yml` runs strictly on manual founder-approved `workflow_dispatch` with a read-only `build` job and a separate `github-pages` protected `deploy` job publishing `dist/` alone. No issue, comment, PR, or fork can trigger a deployment.
