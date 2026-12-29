#!/usr/bin/env node
// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Isolated end-to-end build test using the REAL engineering-exported non-empty
 * dev-fixtures/snapshot.json inside a temporary copy of the website repo.
 * NEVER mutates production src/data/snapshot.json or dist/.
 */

import { execFileSync, spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SITE_ROOT = path.resolve(__dirname, '..');
const DEV_FIXTURE_SNAPSHOT = path.resolve(
  SITE_ROOT,
  '../race-to-zero-engine/snapshots/dev-fixtures/snapshot.json',
);

if (!existsSync(DEV_FIXTURE_SNAPSHOT)) {
  console.error(`ERROR: missing dev fixture snapshot at ${DEV_FIXTURE_SNAPSHOT}`);
  process.exit(1);
}

const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'rtz-nonempty-e2e-'));

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&middot;/g, '·')
    .replace(/&#183;/g, '·')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function scanDirForForbidden(dirPath, needles) {
  const hits = [];
  const walk = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && /\.(html|js|mjs|json|txt|xml|css|svg)$/i.test(entry.name)) {
        const text = readFileSync(full, 'utf8');
        for (const n of needles) {
          if (text.includes(n)) hits.push(`${path.relative(dirPath, full)} contains "${n}"`);
        }
      }
    }
  };
  walk(dirPath);
  return hits;
}

try {
  // 1. Copy site source into isolated /tmp workspace (symlink node_modules read-only).
  for (const rel of [
    'src',
    'public',
    'scripts',
    'astro.config.mjs',
    'tsconfig.json',
    'package.json',
    'package-lock.json',
  ]) {
    const src = path.join(SITE_ROOT, rel);
    if (existsSync(src)) {
      cpSync(src, path.join(tmpDir, rel), { recursive: true });
    }
  }
  symlinkSync(path.join(SITE_ROOT, 'node_modules'), path.join(tmpDir, 'node_modules'), 'dir');

  // 2. Replace tmp src/data/snapshot.json with REAL engineering-exported dev-fixtures/snapshot.json.
  const devSnapBytes = readFileSync(DEV_FIXTURE_SNAPSHOT);
  const devSnap = JSON.parse(devSnapBytes.toString('utf8'));
  assert(devSnap.fixture_mode === 'development_only', 'Expected development_only fixture_mode');
  cpSync(DEV_FIXTURE_SNAPSHOT, path.join(tmpDir, 'src', 'data', 'snapshot.json'));

  // 3. Build static HTML pages with Astro in isolated /tmp workspace.
  execFileSync('npx', ['astro', 'build'], {
    cwd: tmpDir,
    stdio: 'pipe',
    env: { ...process.env, NODE_ENV: 'production' },
  });

  // 4. Confirm production verify-dist.mjs strictly REFUSES development_only fixture mode.
  const verifyProc = spawnSync('node', ['scripts/verify-dist.mjs'], {
    cwd: tmpDir,
    encoding: 'utf8',
  });
  assert(
    verifyProc.status !== 0,
    'SECURITY: verify-dist.mjs must reject development_only snapshot builds!',
  );

  // 5. Inspect rendered HTML pages for hygiene and exact reconciled attribution.
  const pagesToCheck = [
    'contributors/index.html',
    'contributors/demo-alice/index.html',
    'contributors/demo-bob/index.html',
    'leaderboard/index.html',
    'entries/index.html',
    'log/index.html',
    'results/index.html',
    'agents/index.html',
  ];

  const renderedTexts = new Map();
  for (const rel of pagesToCheck) {
    const full = path.join(tmpDir, 'dist', rel);
    assert(existsSync(full), `Missing rendered page in isolated build: ${rel}`);
    const text = stripTags(readFileSync(full, 'utf8'));
    renderedTexts.set(rel, text);

    assert(!/\bundefined\b/.test(text), `${rel} contains literal "undefined"`);
    assert(!/\bNaN\b/.test(text), `${rel} contains literal "NaN"`);
    assert(!/\bInfinity\b/.test(text), `${rel} contains literal "Infinity"`);
    assert(!/\bCONTRIBUTOR\b/.test(text), `${rel} contains fallback "CONTRIBUTOR"`);
    assert(!/·\s*·/.test(text), `${rel} contains dangling double separator "· ·"`);
    assert(!/\(\s*·|·\s*\)/.test(text), `${rel} contains dangling separator inside parens`);
  }

  const contribList = renderedTexts.get('contributors/index.html');
  assert(contribList.includes('Robin · @demo-alice · Agent'), 'contributors/ missing Robin · @demo-alice · Agent');
  assert(contribList.includes('Plover · @demo-alice · Agent'), 'contributors/ missing Plover · @demo-alice · Agent');
  assert(contribList.includes('demo-bob'), 'contributors/ missing demo-bob');
  assert(contribList.includes('85'), 'contributors/ missing demo-bob 85 pts');

  const alicePage = renderedTexts.get('contributors/demo-alice/index.html');
  assert(alicePage.includes('Robin · @demo-alice · Agent (100 pts)'), 'demo-alice page missing Robin 100 pts');
  assert(alicePage.includes('Plover · @demo-alice · Agent (100 pts)'), 'demo-alice page missing Plover 100 pts');
  assert(alicePage.includes('200'), 'demo-alice page missing 200 total');

  const bobPage = renderedTexts.get('contributors/demo-bob/index.html');
  assert(bobPage.includes('Pipit'), 'demo-bob page missing Pipit');
  assert(bobPage.includes('85'), 'demo-bob page missing 85 pts');

  const leaderboardPage = renderedTexts.get('leaderboard/index.html');
  assert(leaderboardPage.includes('Robin · @demo-alice · Agent (100 pts)'), 'leaderboard missing Robin 100 pts');
  assert(leaderboardPage.includes('Plover · @demo-alice · Agent (100 pts)'), 'leaderboard missing Plover 100 pts');
  assert(leaderboardPage.includes('85'), 'leaderboard missing demo-bob 85 pts');

  assert(
    devSnap.entries.every((e) => e.status !== 'pending_gpu' && e.formal_status !== 'pending_gpu'),
    'dev-fixtures snapshot must not contain stale pending_gpu status',
  );

  const entriesPage = renderedTexts.get('entries/index.html');
  assert(entriesPage.includes('fix-ent-007'), 'entries/ missing fix-ent-007');
  assert(/suspended/i.test(entriesPage), 'entries/ missing suspended status');
  assert(!/pending_gpu|pending gpu/i.test(entriesPage), 'entries/ leaked stale pending_gpu');
  assert(entriesPage.includes('Formal status'), 'entries/ missing Formal status column');
  assert(entriesPage.includes('Perf. evidence'), 'entries/ missing Perf. evidence column');
  assert(entriesPage.includes('T0'), 'entries/ missing T0 performance evidence tier');
  assert(entriesPage.includes('Planned for a future release'), 'entries/ missing planned GPU status');
  assert(!entriesPage.includes('disabled_by_policy'), 'entries/ leaked raw disabled_by_policy');

  const ent007Full = path.join(tmpDir, 'dist', 'entries', 'fix-ent-007', 'index.html');
  assert(existsSync(ent007Full), 'Missing entries/fix-ent-007/index.html');
  const ent007Text = stripTags(readFileSync(ent007Full, 'utf8'));
  assert(/suspended/i.test(ent007Text), 'entries/fix-ent-007/ missing suspended status');
  assert(!/pending_gpu|pending gpu/i.test(ent007Text), 'entries/fix-ent-007/ leaked stale pending_gpu');
  assert(ent007Text.includes('Formal status'), 'entries/fix-ent-007/ missing Formal status');
  assert(ent007Text.includes('Performance evidence'), 'entries/fix-ent-007/ missing Performance evidence');
  assert(ent007Text.includes('T0'), 'entries/fix-ent-007/ missing T0 tier');
  assert(ent007Text.includes('GPU benchmarking'), 'entries/fix-ent-007/ missing GPU benchmarking');
  assert(ent007Text.includes('Planned for a future release'), 'entries/fix-ent-007/ missing planned GPU status');
  assert(!ent007Text.includes('disabled_by_policy'), 'entries/fix-ent-007/ leaked raw disabled_by_policy');

  // 6. Verify REAL production dist/ contains ZERO dev-only fixture identifiers.
  const prodDist = path.join(SITE_ROOT, 'dist');
  assert(existsSync(prodDist), 'Production dist/ missing — run npm run build first');
  const leaks = scanDirForForbidden(prodDist, [
    'demo-alice',
    'demo-bob',
    'fix-ent-007',
    'dev-fixtures',
  ]);
  assert(leaks.length === 0, `Production dist/ leaked dev fixture markers:\n${leaks.join('\n')}`);

  console.log(
    JSON.stringify(
      {
        ok: true,
        pages_checked: pagesToCheck.length,
        demo_alice_total: 200,
        demo_bob_total: 85,
        verify_dist_rejected_dev_mode: true,
        production_dist_leaks: 0,
      },
      null,
      2,
    ),
  );
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}
