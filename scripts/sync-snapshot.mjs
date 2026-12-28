#!/usr/bin/env node
// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Syncs and verifies rtz-snapshot-v1 JSON snapshots, expansion-catalogue.json,
 * contracts/races.json, security/reviewers.json (test fixture only),
 * the .sbean conformance corpus (tests/fixtures/sbean-corpus/),
 * the 18-case release conformance corpus (tests/fixtures/release-corpus/),
 * and reviewed public M03 v1 .sbean downloads (public/challenges/M03/v1/).
 *
 * Usage:
 *   node scripts/sync-snapshot.mjs
 *   node scripts/sync-snapshot.mjs --with-dev
 *
 * Environment:
 *   RTZ_SNAPSHOT_DIR  Path to snapshots root (default: ../open-algorithm-agents/snapshots)
 */

import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SITE_ROOT = path.resolve(__dirname, '..');

const args = new Set(process.argv.slice(2));
const withDev = args.has('--with-dev');

for (const arg of args) {
  if (arg !== '--with-dev') {
    console.error(`Unknown argument: ${arg}`);
    console.error('Usage: node scripts/sync-snapshot.mjs [--with-dev]');
    process.exit(1);
  }
}

const snapshotRoot = process.env.RTZ_SNAPSHOT_DIR
  ? path.resolve(process.env.RTZ_SNAPSHOT_DIR)
  : path.resolve(SITE_ROOT, '../open-algorithm-agents/snapshots');

const engRepoRoot = path.resolve(snapshotRoot, '..');
const dataDir = path.join(SITE_ROOT, 'src', 'data');

const REQUIRED_TOP_KEYS = [
  'schema_version',
  'fixture_mode',
  'generated_at',
  'intake_paused',
  'intake_status_message',
  'counts',
  'tutorials',
  'families',
  'references',
  'open_races',
  'entries',
  'gpu_timings',
  'corrections',
  'log',
  'contributors',
  'handoffs',
];

function parseManifest(manifestText, expectedFileName) {
  const lines = manifestText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));

  if (lines.length === 0) {
    throw new Error('manifest.sha256 is empty');
  }

  for (const line of lines) {
    const matchWithName = /^([0-9a-fA-F]{64})\s+\*?(.+)$/.exec(line);
    if (matchWithName) {
      const digest = matchWithName[1].toLowerCase();
      const fileName = path.basename(matchWithName[2].trim());
      if (fileName === expectedFileName) {
        return digest;
      }
      continue;
    }

    const matchDigestOnly = /^([0-9a-fA-F]{64})$/.exec(line);
    if (matchDigestOnly && lines.length === 1) {
      return matchDigestOnly[1].toLowerCase();
    }
  }

  throw new Error(`No valid SHA-256 entry for ${expectedFileName} found in manifest.sha256`);
}

function syncOne({ label, subDir, destFileName, expectedFixtureMode }) {
  const srcDir = path.join(snapshotRoot, subDir);
  const srcJson = path.join(srcDir, 'snapshot.json');
  const srcManifest = path.join(srcDir, 'manifest.sha256');
  const destJson = path.join(dataDir, destFileName);

  if (!existsSync(srcJson)) {
    throw new Error(
      `Missing ${label} snapshot at ${srcJson}. Export snapshots in open-algorithm-agents or set RTZ_SNAPSHOT_DIR.`
    );
  }
  if (!existsSync(srcManifest)) {
    throw new Error(`Missing ${label} SHA-256 manifest at ${srcManifest}.`);
  }

  const rawBytes = readFileSync(srcJson);
  const manifestText = readFileSync(srcManifest, 'utf8');
  const expectedDigest = parseManifest(manifestText, 'snapshot.json');
  const actualDigest = createHash('sha256').update(rawBytes).digest('hex');

  if (actualDigest !== expectedDigest) {
    throw new Error(
      `${label} snapshot SHA-256 mismatch for ${srcJson}: expected ${expectedDigest}, got ${actualDigest}`
    );
  }

  let parsed;
  try {
    parsed = JSON.parse(rawBytes.toString('utf8'));
  } catch (err) {
    throw new Error(`${label} snapshot is not valid JSON: ${err.message}`);
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`${label} snapshot root must be a JSON object`);
  }

  for (const key of REQUIRED_TOP_KEYS) {
    if (!(key in parsed)) {
      throw new Error(`${label} snapshot missing required field: ${key}`);
    }
  }

  if (parsed.schema_version !== 'rtz-snapshot-v1') {
    throw new Error(
      `${label} snapshot schema_version mismatch: expected "rtz-snapshot-v1", got ${JSON.stringify(parsed.schema_version)}`
    );
  }

  if (parsed.fixture_mode !== expectedFixtureMode) {
    throw new Error(
      `${label} snapshot fixture_mode mismatch: expected "${expectedFixtureMode}", got ${JSON.stringify(parsed.fixture_mode)}`
    );
  }

  for (const optKey of [
    'transparency',
    'agents',
    'task_index',
    'optimiser_discovery',
    'performance_evidence',
    'coverage_summary',
    'expansion_summary',
    'family_aliases',
    'classical_backlog',
  ]) {
    if (optKey in parsed && parsed[optKey] !== undefined && parsed[optKey] !== null) {
      if (typeof parsed[optKey] !== 'object' || Array.isArray(parsed[optKey])) {
        throw new Error(`${label} snapshot optional field "${optKey}" must be a JSON object`);
      }
    }
  }

  mkdirSync(dataDir, { recursive: true });
  writeFileSync(destJson, rawBytes);

  console.log(
    `[sync-snapshot] Verified ${label}: ${destJson} (${rawBytes.length} bytes, sha256=${actualDigest.slice(0, 12)}..., fixture_mode=${parsed.fixture_mode})`
  );
  return parsed;
}

function syncExpansionCatalogue(prodSnapshot) {
  const summary = prodSnapshot.expansion_summary;
  const srcFile = path.join(snapshotRoot, 'public', 'expansion-catalogue.json');
  const destFile = path.join(dataDir, 'expansion-catalogue.json');
  if (!existsSync(srcFile)) {
    if (summary?.catalogue_sha256) {
      throw new Error(`Missing expansion-catalogue.json referenced by snapshot.expansion_summary at ${srcFile}`);
    }
    console.warn(`[sync-snapshot] Skipping expansion catalogue (not found at ${srcFile})`);
    return;
  }
  const rawBytes = readFileSync(srcFile);
  const actualSha = createHash('sha256').update(rawBytes).digest('hex');
  if (summary?.catalogue_sha256 && actualSha !== summary.catalogue_sha256) {
    throw new Error(
      `expansion-catalogue.json SHA-256 mismatch: expected ${summary.catalogue_sha256}, got ${actualSha}`
    );
  }
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(destFile, rawBytes);
  console.log(
    `[sync-snapshot] Verified expansion catalogue: ${destFile} (${rawBytes.length} bytes, sha256=${actualSha.slice(0, 12)}...)`
  );
}

function syncContractsRaces() {
  const srcFile = path.join(engRepoRoot, 'challenges', 'contracts', 'races.json');
  const destFile = path.join(dataDir, 'contracts', 'races.json');
  if (!existsSync(srcFile)) {
    console.warn(`[sync-snapshot] Skipping contracts/races.json (not found at ${srcFile})`);
    return;
  }
  mkdirSync(path.dirname(destFile), { recursive: true });
  copyFileSync(srcFile, destFile);
  const parsed = JSON.parse(readFileSync(destFile, 'utf8'));
  console.log(
    `[sync-snapshot] Synced contracts/races.json: families=${parsed.family_count ?? '?'}, backward=${parsed.training_backward_count ?? '?'}`
  );
}

function syncReviewerRegistryFixture() {
  const srcFile = path.join(engRepoRoot, 'security', 'reviewers.json');
  const destFile = path.join(SITE_ROOT, 'tests', 'fixtures', 'reviewer-registry.json');
  if (!existsSync(srcFile)) {
    console.warn(`[sync-snapshot] Skipping reviewer registry fixture (not found at ${srcFile})`);
    return;
  }
  mkdirSync(path.dirname(destFile), { recursive: true });
  copyFileSync(srcFile, destFile);
  console.log(`[sync-snapshot] Synced reviewer registry fixture -> ${destFile}`);
}

function syncApprovalPolicyFixture() {
  const srcFile = path.join(engRepoRoot, 'security', 'approval_policy.json');
  const destFile = path.join(SITE_ROOT, 'tests', 'fixtures', 'approval-policy.json');
  if (!existsSync(srcFile)) {
    console.warn(`[sync-snapshot] Skipping approval policy fixture (not found at ${srcFile})`);
    return;
  }
  mkdirSync(path.dirname(destFile), { recursive: true });
  copyFileSync(srcFile, destFile);
  console.log(`[sync-snapshot] Synced approval policy fixture -> ${destFile}`);
}

function syncSbeanCorpus() {
  const srcDir = path.join(engRepoRoot, 'challenges', 'corpus', 'sbean');
  const destDir = path.join(SITE_ROOT, 'tests', 'fixtures', 'sbean-corpus');
  if (!existsSync(srcDir)) {
    console.warn(`[sync-snapshot] Skipping sbean corpus (not found at ${srcDir})`);
    return;
  }
  mkdirSync(destDir, { recursive: true });
  let count = 0;
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    if (!entry.name.endsWith('.sbean') && entry.name !== 'manifest.json') continue;
    copyFileSync(path.join(srcDir, entry.name), path.join(destDir, entry.name));
    count += 1;
  }
  console.log(`[sync-snapshot] Synced sbean conformance corpus: ${count} file(s) -> ${destDir}`);
}

function copyCorpusTree(src, dest) {
  let count = 0;
  mkdirSync(dest, { recursive: true });
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      count += copyCorpusTree(srcPath, destPath);
    } else if (entry.isFile()) {
      if (!entry.name.endsWith('.json') && !entry.name.endsWith('.tar')) continue;
      copyFileSync(srcPath, destPath);
      count += 1;
    }
  }
  return count;
}

function syncReleaseCorpus() {
  const srcDir = path.join(engRepoRoot, 'challenges', 'corpus', 'release');
  const destDir = path.join(SITE_ROOT, 'tests', 'fixtures', 'release-corpus');
  if (!existsSync(srcDir)) {
    console.warn(`[sync-snapshot] Skipping release corpus (not found at ${srcDir})`);
    return;
  }
  rmSync(destDir, { recursive: true, force: true });
  const count = copyCorpusTree(srcDir, destDir);
  console.log(`[sync-snapshot] Synced release conformance corpus: ${count} file(s) -> ${destDir}`);
}

function syncPublicM03Package() {
  const srcBase = path.join(engRepoRoot, 'challenges', 'M03', 'v1');
  const files = [
    ['reference.sbean', 'reference.sbean'],
    ['baseline.sbean', 'baseline.sbean'],
    ['examples/candidate_48ops.sbean', 'examples/candidate_48ops.sbean'],
  ];
  if (!existsSync(srcBase)) {
    console.warn(`[sync-snapshot] Skipping public M03 .sbean downloads (not found at ${srcBase})`);
    return;
  }
  let count = 0;
  for (const [srcRel, destRel] of files) {
    const srcFile = path.join(srcBase, srcRel);
    if (!existsSync(srcFile)) {
      throw new Error(`Missing reviewed public M03 file: ${srcFile}`);
    }
    const destFile = path.join(SITE_ROOT, 'public', 'challenges', 'M03', 'v1', destRel);
    mkdirSync(path.dirname(destFile), { recursive: true });
    copyFileSync(srcFile, destFile);
    count += 1;
  }
  console.log(`[sync-snapshot] Synced public M03 v1 downloads: ${count} .sbean file(s) -> public/challenges/M03/v1/`);
}

try {
  const prodSnapshot = syncOne({
    label: 'production',
    subDir: 'public',
    destFileName: 'snapshot.json',
    expectedFixtureMode: 'production',
  });

  if (withDev) {
    syncOne({
      label: 'development_only',
      subDir: 'dev-fixtures',
      destFileName: 'dev-fixtures.json',
      expectedFixtureMode: 'development_only',
    });
  }

  syncExpansionCatalogue(prodSnapshot);
  syncContractsRaces();
  syncReviewerRegistryFixture();
  syncApprovalPolicyFixture();
  syncSbeanCorpus();
  syncReleaseCorpus();
  syncPublicM03Package();
} catch (err) {
  console.error(`[sync-snapshot] ERROR: ${err.message}`);
  process.exit(1);
}
