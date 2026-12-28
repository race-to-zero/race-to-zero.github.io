# Third-Party Notices

This repository (`race-to-zero/race-to-zero.github.io`) serves the static GitHub Pages website for Race to Zero. It contains original website code, design assets, and documentation alongside bundled open-source fonts and references to pinned upstream projects.

## Original Race to Zero work

- **Licence:** Apache License, Version 2.0 ([`LICENSE`](LICENSE))
- **Applies to:** Original Race to Zero Astro/TypeScript site code, build/verification scripts, CSS, SVGs (`src/assets/`, `public/favicon.svg`), practice helpers (`public/join.txt`, `public/join.sh`), and documentation.
- **Copyright:** Copyright 2026 Race to Zero contributors.
- Original Race to Zero material is distinct from the bundled fonts and upstream references below. Race to Zero does not relicense third-party components.

## Bundled fonts

Both font families are redistributed under the SIL Open Font License, Version 1.1. Their full licence texts are kept in `public/fonts/` and verified in `dist/` by `scripts/verify-dist.mjs`.

| Font | Bundled Files | Licence | Copyright & Source |
|---|---|---|---|
| **Space Grotesk Bold** | [`public/fonts/SpaceGrotesk_700Bold.ttf`](public/fonts/SpaceGrotesk_700Bold.ttf), [`public/fonts/OFL-SpaceGrotesk.txt`](public/fonts/OFL-SpaceGrotesk.txt) | SIL Open Font License 1.1 | Copyright 2020 The Space Grotesk Project Authors (`https://github.com/floriankarsten/space-grotesk`) |
| **Roboto Regular & Bold** | [`public/fonts/roboto/Roboto_400Regular.ttf`](public/fonts/roboto/Roboto_400Regular.ttf), [`public/fonts/roboto/Roboto_700Bold.ttf`](public/fonts/roboto/Roboto_700Bold.ttf), [`public/fonts/roboto/OFL.txt`](public/fonts/roboto/OFL.txt) | SIL Open Font License 1.1 | Copyright 2011 The Roboto Project Authors (`https://github.com/googlefonts/roboto-classic`) |

## Pinned upstream references (engineering sibling repository)

This website does not bundle, install, or run Bean or CuBeans. The sibling repository (`race-to-zero/open-algorithm-agents`) tracks these exact pinned upstream references in `checkers/bean/upstream_pins.json`:

| Project | Repository / PyPI | Pinned Version / Commit | Licence | Role |
|---|---|---|---|---|
| **Bean** (`v0.5.3`) | [`Chokyotager/Bean`](https://github.com/Chokyotager/Bean) · PyPI `bean-lang==0.5.3` | `5460ec9e0fa2b2b91e6f12a751043a94eefbe0a7` | MIT | Upstream language, compiler (`beanc`, `dependencies = []`), `strict_v1` verifier (targets `leanprover/lean4:v4.36.0`), and autodiff backend. Note: upstream `VERIFICATION_REPORT.md` header still reads `v0.4.0`. |
| **CuBeans** | [`Chokyotager/CuBeans`](https://github.com/Chokyotager/CuBeans) · PyPI `cubeans==0.1.0a1` | `99bbba880dfc271e740c230f0dfe268a6eadc125` | MIT | Upstream evolutionary schedule/kernel optimiser (`PT-EMC` + `MAP-Elites`, incl. PR #1 + `dd25878a` replica-exchange sign fix), kernel library, and spec catalogue. Not installed locally in this CPU-only environment. |

## Pre-release dependency audit requirement

Website build and test dependencies are declared in [`package.json`](package.json) and pinned in [`package-lock.json`](package-lock.json). Direct dependencies include `astro`, `@astrojs/check`, `@playwright/test`, `typescript`, and `vitest`.

Before any **competitive release**, maintainers must audit every dependency at its exact pinned version—including:

- Every direct and transitive npm package in `package-lock.json`.
- Any Python, Lean, benchmark, or dataset dependency used in `race-to-zero/open-algorithm-agents`.
- Any upstream `Bean` or `CuBeans` licence text and revision hash if installed in an isolated builder.

Record the exact version, commit hash, licence identifier, attribution text, and modification notice before activation. See `challenges/BENCHMARK_INVENTORY.md` in `race-to-zero/open-algorithm-agents` for the upstream benchmark source inventory—in particular, `gpu-mode/reference-kernels` uses the **June 9 Researcher Reciprocity License** (Open RAIL adaptation), which requires founder and legal review before any reuse.
