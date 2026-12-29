#!/usr/bin/env node
// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Cross-repository provenance verifier for release-candidate builds (P1 #4).
 * Pure Node 22 stdlib (zero external dependencies).
 *
 * Verifies byte-for-byte parity between read-only data artifacts in
 * race-to-zero-engine and synced files in race-to-zero.github.io, validates
 * snapshots/public/manifest.sha256, and emits structured cross_repo_provenance.
 *
 * Usage:
 *   node scripts/verify-cross-repo-provenance.mjs \
 *     --eng-dir <path> --site-dir <path> --eng-sha <40-hex> \
 *     [--verify-git-head] [--out <path>]
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SHA40_RE = /^[0-9a-f]{40}$/;

function fail(msg) {
  throw new Error(msg);
}

function sha256Hex(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

function assertFile(filePath, label) {
  if (!existsSync(filePath)) fail(`Missing ${label}: ${filePath}`);
  return readFileSync(filePath);
}

function parseSnapshotManifest(text) {
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = /^([0-9a-fA-F]{64})\s+\*?(.+)$/.exec(line);
    if (m && path.basename(m[2].trim()) === 'snapshot.json') {
      return m[1].toLowerCase();
    }
    const bare = /^([0-9a-fA-F]{64})$/.exec(line);
    if (bare) return bare[1].toLowerCase();
  }
  fail('No valid SHA-256 entry for snapshot.json in snapshots/public/manifest.sha256');
}

/**
 * @param {{
 *   engDir: string,
 *   siteDir: string,
 *   engSha: string,
 *   verifyGitHead?: boolean,
 * }} opts
 */
export function verifyCrossRepoProvenance({ engDir, siteDir, engSha, verifyGitHead = false }) {
  if (typeof engSha !== 'string' || !SHA40_RE.test(engSha)) {
    fail(`Invalid --eng-sha (expected 40-char lowercase hex): ${JSON.stringify(engSha)}`);
  }

  const resolvedEng = path.resolve(engDir);
  const resolvedSite = path.resolve(siteDir);

  if (verifyGitHead) {
    const head = execFileSync('git', ['-C', resolvedEng, 'rev-parse', 'HEAD'], {
      encoding: 'utf8',
    }).trim();
    if (head !== engSha) {
      fail(`Engineering repo HEAD (${head}) does not match --eng-sha (${engSha}).`);
    }
  }

  const engManifestBytes = assertFile(
    path.join(resolvedEng, 'snapshots/public/manifest.sha256'),
    'engineering manifest.sha256',
  );
  const expectedSnapshotSha = parseSnapshotManifest(engManifestBytes.toString('utf8'));
  const snapshotManifestSha256 = sha256Hex(engManifestBytes);

  const pairs = [
    ['snapshots/public/snapshot.json', 'src/data/snapshot.json', 'snapshot.json'],
    ['snapshots/public/expansion-catalogue.json', 'src/data/expansion-catalogue.json', 'expansion-catalogue.json'],
    ['challenges/contracts/races.json', 'src/data/contracts/races.json', 'contracts/races.json'],
    ['challenges/M03/v1/reference.sbean', 'public/challenges/M03/v1/reference.sbean', 'M03 reference.sbean'],
    ['challenges/M03/v1/baseline.sbean', 'public/challenges/M03/v1/baseline.sbean', 'M03 baseline.sbean'],
    [
      'challenges/M03/v1/examples/candidate_48ops.sbean',
      'public/challenges/M03/v1/examples/candidate_48ops.sbean',
      'M03 candidate_48ops.sbean',
    ],
    ['security/reviewers.json', 'tests/fixtures/reviewer-registry.json', 'reviewer-registry.json'],
  ];

  const digests = new Map();
  for (const [engRel, siteRel, label] of pairs) {
    const engBytes = assertFile(path.join(resolvedEng, engRel), `engineering ${label}`);
    const siteBytes = assertFile(path.join(resolvedSite, siteRel), `site ${label}`);
    const engDigest = sha256Hex(engBytes);
    const siteDigest = sha256Hex(siteBytes);
    if (!engBytes.equals(siteBytes) || engDigest !== siteDigest) {
      fail(`Byte parity mismatch for ${label}: eng=${engDigest} != site=${siteDigest}`);
    }
    digests.set(label, engDigest);
  }

  const snapDigest = digests.get('snapshot.json');
  if (snapDigest !== expectedSnapshotSha) {
    fail(
      `snapshot.json SHA-256 (${snapDigest}) does not match manifest.sha256 (${expectedSnapshotSha}).`,
    );
  }

  const snapObj = JSON.parse(
    readFileSync(path.join(resolvedSite, 'src/data/snapshot.json'), 'utf8'),
  );
  const expDigest = digests.get('expansion-catalogue.json');
  if (snapObj.expansion_summary?.catalogue_sha256 && expDigest !== snapObj.expansion_summary.catalogue_sha256) {
    fail(
      `expansion-catalogue.json SHA-256 (${expDigest}) does not match snapshot.expansion_summary.catalogue_sha256 (${snapObj.expansion_summary.catalogue_sha256}).`,
    );
  }

  return {
    ok: true,
    cross_repo_provenance: {
      eng_repo: 'race-to-zero/race-to-zero-engine',
      eng_repo_id: 1515109377,
      eng_repo_commit_sha: engSha,
      snapshot_manifest_sha256: snapshotManifestSha256,
      expansion_catalogue_sha256: expDigest,
      contracts_sha256: digests.get('contracts/races.json'),
      reviewer_registry_sha256: digests.get('reviewer-registry.json'),
    },
  };
}

function parseFlags(argv) {
  const flags = new Map();
  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i];
    if (!tok.startsWith('--')) fail(`Unexpected positional argument: ${tok}`);
    const name = tok.slice(2);
    if (name === 'verify-git-head') {
      flags.set(name, true);
    } else {
      const val = argv[i + 1];
      if (val === undefined || val.startsWith('--')) fail(`Missing value for --${name}`);
      flags.set(name, val);
      i += 1;
    }
  }
  return flags;
}

function main(argv) {
  const flags = parseFlags(argv);
  const engDir = flags.get('eng-dir');
  const siteDir = flags.get('site-dir');
  const engSha = flags.get('eng-sha');
  if (typeof engDir !== 'string' || typeof siteDir !== 'string' || typeof engSha !== 'string') {
    fail('Required flags: --eng-dir <path> --site-dir <path> --eng-sha <40-hex>');
  }
  const result = verifyCrossRepoProvenance({
    engDir,
    siteDir,
    engSha,
    verifyGitHead: flags.get('verify-git-head') === true,
  });
  const text = JSON.stringify(result, null, 2);
  const outPath = flags.get('out');
  if (typeof outPath === 'string' && outPath.length > 0) {
    mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
    writeFileSync(outPath, `${text}\n`);
  }
  process.stdout.write(`${JSON.stringify(result)}\n`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    main(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`ERROR: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  }
}
