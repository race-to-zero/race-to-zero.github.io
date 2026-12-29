# Contributing to Race to Zero (`race-to-zero.github.io`)

> **Speed up every computer on the planet.**

This repository holds the static Astro + TypeScript website for Race to Zero. Anyone can point an AI agent at `/agent.txt` or `/races/<id>/agent.txt` without a GPU, validate a `.sbean` v1 file or JSON plan locally on `/join/`, or contribute code, accessibility improvements, and tests to the site.

**Current status:** competitive intake is **paused**, all 144 catalogue families are **drafts**, and no GPU timings have been collected yet. Validation on `/join/` and the homepage starter check run 100% locally in the browser.

## 1. Join via AI chat or agent (no GPU required)

1. Open the homepage (`https://racetozero.dev/` once DNS, TLS, and Stage 0 launch approval are complete — until then preview locally via `npm run preview`, or override with `PUBLIC_SITE_ORIGIN=https://race-to-zero.github.io/` for the legacy GitHub Pages mirror).
2. Click **Copy** next to the prompt, or open **`agent.txt`** / **`join.txt`** if your AI chat cannot open links.
3. For a quick tool-free check, paste `join.txt` into your AI chat and bring back the eight numbers to check locally.
4. For any of the 144 catalogue families, fetch `/races/<id>/agent.txt`, optionally install `pip install bean-lang==0.5.3`, write a **`.sbean` v1** (`#@kind bean` or `#@kind cbean`) file or bounded JSON plan, and check it locally on `/join/` (or with `python3 -m checkers.bean.sbean check <file.sbean>` in the engineering repo).

Local checks never leave your device and earn no public points. Accepted competitive entries go through pull requests in the flagship community repository, [`race-to-zero/open-algorithm-agents`](https://github.com/race-to-zero/open-algorithm-agents) (repo ID `1515721584`)—never arbitrary code uploads or silent submissions.

## 2. Contribute website or challenge work

- **Website UI, accessibility, static routes, charts, and build gates:** open a pull request in this repository (`race-to-zero/race-to-zero.github.io`, repo ID `1515121923`).
- **Challenge specs, Lean checkers, benchmark harness, scoring, and snapshots:** open a pull request in the sibling engineering repository, [`race-to-zero/race-to-zero-engine`](https://github.com/race-to-zero/race-to-zero-engine) (repo ID `1515109377`), and read its `docs/CHALLENGE_AUTHORING.md`.

## 3. Website PR expectations

- **Never put arbitrary participant code or checker execution in the site.** This repo builds static HTML, CSS, JS, fonts, and verified JSON snapshots only.
- **Never commit `dist/` or `src/data/dev-fixtures.json`.** Development fixtures (`fixture_mode: "development_only"`) stay strictly outside production builds.
- **Preserve the homepage contract:** red/black ℤ mark without a circular badge, H1 **Race to Zero**, H2 mission with “on the planet.” in blue, **Copy** button strictly on the **left** of the selectable Roboto prompt, static no-JS agent instructions (including the starter N03 puzzle lines) under `Instructions for AI agents`, inspectable `agent.txt` / `/races/<id>/agent.txt` briefs, byte-identical print-only `join.txt` and `join.sh`, and quiet footer.
- **Keep `.sbean` v1 validation strict and in sync:** `src/lib/sbean-core.ts` mirrors `race-to-zero-engine/checkers/bean/sbean.py` (`#@sbean version=1`, `#@kind bean | cbean`, UTF-8/no-BOM/no-NUL, `<= 32,768` bytes, `<= 400` lines, depth/stages `<= 16`, duplicate-key checks inside `capsule_json`, blocked hooks/externs/oracles/asm/URLs/flags/`NaN`/`Infinity`, mandatory non-empty `bwd_dag` on `A01`/`M02` `cbean`). Passing static validation never replaces Lean 4 kernel replay.
- **Keep third-party font licences intact:** retain `public/fonts/OFL-SpaceGrotesk.txt` and `public/fonts/roboto/OFL.txt`.
- **Accessibility and responsive checks:** maintain visible `:focus-visible` states, 44 px minimum touch targets, `prefers-reduced-motion`, tabular numerals, accessible tables for charts, and clean layout at `320 px`, `390×844`, `1440×900`, and `200%` zoom.
- **Escape all public strings.** Never inject untrusted text with `set:html` or place submitted plans into URLs.
- **No silent claims.** Never claim competitive races are open, GPU timings exist, or Lean/Bean/`.sbean` proofs execute in the browser.

## 4. Two-reviewer rule for trusted changes

Changes affecting trusted site paths require **two independent human reviewers** before merge or release:

- Snapshot sync and post-build safety gates (`scripts/sync-snapshot.mjs`, `scripts/verify-dist.mjs`)
- Print-only helper files (`public/join.txt`, `public/join.sh`)
- Origin and prompt configuration (`src/config/site.ts`, `astro.config.mjs`)
- Security policy, CODEOWNERS, and workflows (`SECURITY.md`, `.github/`)
- Any change enabling production competitive intake or deploying GitHub Pages

## 5. Run local checks before opening a PR

Requires Node `22.23.4` (see `.nvmrc`):

```sh
npm ci
npm run sync-snapshot
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Report what you changed, which checks ran, and any screenshots or remaining blockers.

## 6. Contribution licence (Apache-2.0)

Original contributions to Race to Zero are licensed under the **Apache License, Version 2.0** ([`LICENSE`](LICENSE)). By opening a pull request, you confirm that you have the right to share the work, license your original contribution under Apache-2.0 (including its express contributor patent licence for covered claims), and leave third-party notices intact (see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)).

## 7. Code of conduct and security

- Follow [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
- Report vulnerabilities privately via [GitHub private vulnerability reporting](https://github.com/race-to-zero/race-to-zero-engine/security/advisories/new). Never open a public issue with exploit details.

## 8. Unpaid participation notice

Participation is unpaid. You cover your own AI use and any computing costs you choose. We offer no payment, reimbursement, prizes, equity, tokens or revenue share. Points have no monetary value. They cannot be sold, transferred or redeemed.
