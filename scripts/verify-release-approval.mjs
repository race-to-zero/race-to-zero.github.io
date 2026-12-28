#!/usr/bin/env node
// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Fail-closed release approval, deterministic archive packing, SLSA v1
 * attestation verification, and deployable artifact parity verifier.
 * Pure Node 22 stdlib (zero external dependencies).
 *
 * Modes:
 *   --build-manifest <distDir> --out <manifestPath>
 *   --pack-deterministic-tar <distDir> --out <tarPath>
 *   --verify-pages-tar <artifactTar> --manifest <manifestPath>
 *   --verify-attestation-output <jsonFile> --repo <owner/repo>
 *     --workflow-path <path> --commit-sha <sha> --run-id <id> --digest <sha256>
 *   --verify-decision --decision <file> --pr <file> --reviews <file>
 *     --snapshot <file> --manifest <file> --artifact-evidence <file>
 *     --test-evidence <file> --site-sha <sha> --dispatcher <login>
 *     [--reviewer-registry <file>] [--pages-tar-sha <sha>] [--now <iso-utc>]
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  closeSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const TRUSTED_CANDIDATE_WORKFLOW = '.github/workflows/release-candidate.yml';
export const SLSA_PROVENANCE_V1_TYPE = 'https://slsa.dev/provenance/v1';
export const STAGE_0_REQUIRED_TEST_CHECKS = Object.freeze([
  'verify_dist_clean',
  'zero_practice_routes',
  'helpers_byte_identical',
  'actions_all_sha_pinned',
  'contract_drift_zero',
  'sbean_conformance_13_of_13',
]);

const SHA40_RE = /^[0-9a-f]{40}$/;
const SHA64_RE = /^[0-9a-f]{64}$/;
const REPO_SLUG_RE = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;
const HANDLE_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const DIST_PATH_RE = /^(?!\/)(?!.*\\)(?!.*(?:^|\/)\.\.(?:\/|$))(?!.*\/\/).+$/;
const AI_OR_BOT_TOKEN_RE =
  /(?:^|[-_])(bot|ai|agent|llm|claude|chatgpt|gpt|gemini|codex|antigravity)(?:$|[-_])/;
const UTC_ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const DIST_MANIFEST_ALLOWED_KEYS = new Set(['schema_version', 'files']);
const DIST_FILE_ALLOWED_KEYS = new Set(['path', 'sha256', 'bytes']);

const DECISION_REQUIRED_KEYS = [
  'schema_version',
  'detached',
  'stage',
  'eng_repo_commit_sha',
  'site_repo_commit_sha',
  'candidate_run_id',
  'snapshot_sha256',
  'artifact_tar_sha256',
  'dist_manifest_sha256',
  'artifact_evidence_sha256',
  'intake_status',
  'release_pr_repo',
  'release_pr_number',
  'authorized_human_reviewers',
  'test_evidence_sha256',
  'created_utc',
  'expires_utc',
];
const DECISION_ALLOWED_KEYS = new Set([...DECISION_REQUIRED_KEYS, 'notes']);
const REVIEWER_REQUIRED_KEYS = ['github_login', 'github_user_id', 'org_id'];
const REVIEWER_ALLOWED_KEYS = new Set(REVIEWER_REQUIRED_KEYS);

const ARTIFACT_EVIDENCE_REQUIRED_KEYS = [
  'schema_version',
  'eng_repo_commit_sha',
  'site_repo_commit_sha',
  'snapshot_sha256',
  'dist_manifest_sha256',
  'artifact_tar_sha256',
  'candidate_run_id',
  'candidate_workflow',
  'candidate_repository',
  'deterministic_tar',
  'created_utc',
  'attestations',
];
const ARTIFACT_EVIDENCE_ALLOWED_KEYS = new Set(ARTIFACT_EVIDENCE_REQUIRED_KEYS);
const ATTESTATION_REQUIRED_KEYS = [
  'subject_name',
  'subject_digest_sha256',
  'bundle_sha256',
  'predicate_type',
  'workflow_ref',
  'commit_sha',
  'run_id',
  'verified_by',
];
const ATTESTATION_ALLOWED_KEYS = new Set(ATTESTATION_REQUIRED_KEYS);
const REQUIRED_ATTESTATION_SUBJECTS = new Set(['artifact.tar', 'dist-manifest.json', 'snapshot.json']);

const TEST_EVIDENCE_REQUIRED_KEYS = [
  'schema_version',
  'eng_repo_commit_sha',
  'site_repo_commit_sha',
  'snapshot_sha256',
  'generated_utc',
  'expires_utc',
  'ai_security_review_status',
  'findings',
  'autonomous_production_promotion_allowed',
  'checks',
];
const TEST_EVIDENCE_ALLOWED_KEYS = new Set(TEST_EVIDENCE_REQUIRED_KEYS);
const FINDING_REQUIRED_KEYS = ['id', 'severity', 'resolved'];
const FINDING_ALLOWED_KEYS = new Set([...FINDING_REQUIRED_KEYS, 'summary', 'stage']);
const FINDING_SEVERITIES = new Set(['critical', 'high', 'medium', 'low', 'info']);
const FORBIDDEN_TEST_CHECK_KEYS = new Set([
  'artifact_digest_bound_and_attested',
  'independent_human_security_approval',
  'founder_launch_approval',
]);

const MAX_DECISION_BYTES = 2 * 1024 * 1024;
const MAX_API_JSON_BYTES = 16 * 1024 * 1024;
const MAX_TAR_ENTRIES = 20_000;
const MAX_TAR_TOTAL_BYTES = 512 * 1024 * 1024; // 512 MiB

function fail(message) {
  throw new Error(message);
}

function sha256Hex(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function sha256File(filePath) {
  const hash = createHash('sha256');
  const fd = openSync(filePath, 'r');
  try {
    const chunk = Buffer.allocUnsafe(65536);
    while (true) {
      const read = readSync(fd, chunk, 0, chunk.length, null);
      if (read === 0) break;
      hash.update(chunk.subarray(0, read));
    }
  } finally {
    closeSync(fd);
  }
  return hash.digest('hex');
}

function compareCodeUnits(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Escapes non-ASCII code units (>= 0x80) as lowercase \uXXXX to match Python
 * json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=True).
 */
function jsonStringAscii(str) {
  return JSON.stringify(str).replace(/[\u0080-\uffff]/g, (ch) =>
    `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );
}

export function canonicalJson(value) {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) fail('Canonical JSON rejects non-finite number.');
    return JSON.stringify(value);
  }
  if (typeof value === 'string') return jsonStringAscii(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const keys = Object.keys(value).sort(compareCodeUnits);
    const parts = [];
    for (const key of keys) {
      if (value[key] === undefined) fail(`Canonical JSON rejects undefined value at key "${key}".`);
      parts.push(`${jsonStringAscii(key)}:${canonicalJson(value[key])}`);
    }
    return `{${parts.join(',')}}`;
  }
  fail(`Canonical JSON rejects unsupported type: ${typeof value}`);
}

function canonicalSha256(value) {
  return sha256Hex(Buffer.from(canonicalJson(value), 'utf8'));
}

function assertObjectShape(obj, requiredKeys, allowedKeys, label) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    fail(`${label} must be a JSON object.`);
  }
  for (const key of Object.keys(obj)) {
    if (!allowedKeys.has(key)) {
      fail(`${label} contains unexpected field "${key}" (additionalProperties: false).`);
    }
  }
  for (const reqKey of requiredKeys) {
    if (!(reqKey in obj)) {
      fail(`${label} missing required field "${reqKey}".`);
    }
  }
}

/**
 * Strict RFC 8259 JSON parser rejecting duplicate object keys (including unicode
 * escapes), prototype-pollution keys, trailing data, oversized inputs, and deep nesting.
 */
function parseJsonStrict(rawBytes, label, maxBytes = MAX_DECISION_BYTES, maxDepth = 48) {
  if (rawBytes.length > maxBytes) {
    fail(`${label}: JSON exceeds max size (${rawBytes.length} > ${maxBytes} bytes).`);
  }
  const text = rawBytes.toString('utf8');
  let i = 0;

  function skipWs() {
    while (i < text.length) {
      const ch = text.charCodeAt(i);
      if (ch === 0x20 || ch === 0x0a || ch === 0x0d || ch === 0x09) {
        i += 1;
      } else {
        break;
      }
    }
  }

  function parseString() {
    if (text[i] !== '"') fail(`${label}: expected string at offset ${i}.`);
    const start = i;
    i += 1;
    while (i < text.length) {
      const ch = text[i];
      if (ch === '\\') {
        i += 1;
        if (i >= text.length) fail(`${label}: unterminated escape at offset ${i}.`);
        const esc = text[i];
        if (esc === 'u') {
          const hex = text.slice(i + 1, i + 5);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
            fail(`${label}: invalid unicode escape at offset ${i}.`);
          }
          i += 5;
        } else {
          if (!'"\\/bfnrt'.includes(esc)) {
            fail(`${label}: invalid escape "\\${esc}" at offset ${i}.`);
          }
          i += 1;
        }
      } else if (ch === '"') {
        i += 1;
        return JSON.parse(text.slice(start, i));
      } else {
        if (text.charCodeAt(i) < 0x20) {
          fail(`${label}: unescaped control character at offset ${i}.`);
        }
        i += 1;
      }
    }
    fail(`${label}: unterminated string starting at offset ${start}.`);
  }

  function parseNumber() {
    const match = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/.exec(text.slice(i));
    if (!match) fail(`${label}: invalid number at offset ${i}.`);
    const num = Number(match[0]);
    if (!Number.isFinite(num)) fail(`${label}: non-finite number at offset ${i}.`);
    i += match[0].length;
    return num;
  }

  function parseValue(depth) {
    if (depth > maxDepth) fail(`${label}: JSON nesting depth exceeds ${maxDepth}.`);
    skipWs();
    if (i >= text.length) fail(`${label}: unexpected end of JSON input.`);
    const ch = text[i];
    if (ch === '{') {
      i += 1;
      const obj = Object.create(null);
      const seen = new Set();
      skipWs();
      if (text[i] === '}') {
        i += 1;
        return obj;
      }
      while (true) {
        skipWs();
        const key = parseString();
        if (FORBIDDEN_KEYS.has(key)) fail(`${label}: forbidden JSON key "${key}".`);
        if (seen.has(key)) fail(`${label}: duplicate JSON key "${key}".`);
        seen.add(key);
        skipWs();
        if (text[i] !== ':') fail(`${label}: expected ":" after key "${key}" at offset ${i}.`);
        i += 1;
        obj[key] = parseValue(depth + 1);
        skipWs();
        if (text[i] === '}') {
          i += 1;
          return obj;
        }
        if (text[i] !== ',') fail(`${label}: expected "," or "}" at offset ${i}.`);
        i += 1;
      }
    }
    if (ch === '[') {
      i += 1;
      const arr = [];
      skipWs();
      if (text[i] === ']') {
        i += 1;
        return arr;
      }
      while (true) {
        arr.push(parseValue(depth + 1));
        skipWs();
        if (text[i] === ']') {
          i += 1;
          return arr;
        }
        if (text[i] !== ',') fail(`${label}: expected "," or "]" at offset ${i}.`);
        i += 1;
      }
    }
    if (ch === '"') return parseString();
    if (ch === 't' && text.startsWith('true', i)) {
      i += 4;
      return true;
    }
    if (ch === 'f' && text.startsWith('false', i)) {
      i += 5;
      return false;
    }
    if (ch === 'n' && text.startsWith('null', i)) {
      i += 4;
      return null;
    }
    if (ch === '-' || (ch >= '0' && ch <= '9')) return parseNumber();
    fail(`${label}: unexpected token "${ch}" at offset ${i}.`);
  }

  const result = parseValue(0);
  skipWs();
  if (i !== text.length) fail(`${label}: unexpected trailing data at offset ${i}.`);
  return result;
}

function assertRegularFile(filePath, label) {
  if (!existsSync(filePath)) fail(`${label} does not exist: ${filePath}`);
  const st = lstatSync(filePath);
  if (st.isSymbolicLink()) fail(`${label} must not be a symlink: ${filePath}`);
  if (!st.isFile()) fail(`${label} must be a regular file: ${filePath}`);
  return st;
}

function assertRegularDirectory(dirPath, label) {
  if (!existsSync(dirPath)) fail(`${label} does not exist: ${dirPath}`);
  const st = lstatSync(dirPath);
  if (st.isSymbolicLink()) fail(`${label} must not be a symlink: ${dirPath}`);
  if (!st.isDirectory()) fail(`${label} must be a directory: ${dirPath}`);
}

function assertOutOutsideDir(dirPath, outPath, label) {
  const realDir = realpathSync(dirPath);
  const absOut = path.resolve(outPath);
  if (absOut === realDir || absOut.startsWith(realDir + path.sep)) {
    fail(`${label} output path must lie outside ${dirPath}: ${outPath}`);
  }
}

function normalizeRelativePosixPath(rawPath, label) {
  if (typeof rawPath !== 'string' || rawPath.length === 0) {
    fail(`${label}: empty path.`);
  }
  if (rawPath.includes('\0')) fail(`${label}: NUL byte in path.`);
  if (rawPath.includes('\\')) fail(`${label}: backslash forbidden in path "${rawPath}".`);
  if (rawPath.startsWith('/')) fail(`${label}: absolute path forbidden "${rawPath}".`);
  let p = rawPath;
  while (p.startsWith('./')) p = p.slice(2);
  if (p === '' || p === '.') return '.';
  const trimmed = p.endsWith('/') ? p.slice(0, -1) : p;
  if (trimmed.length > 512 || !DIST_PATH_RE.test(trimmed)) {
    fail(`${label}: invalid relative POSIX path "${rawPath}".`);
  }
  const parts = trimmed.split('/');
  for (const part of parts) {
    if (part === '' || part === '.' || part === '..') {
      fail(`${label}: unsafe path segment "${part}" in "${rawPath}".`);
    }
  }
  return trimmed;
}

function walkRegularFiles(rootDir, relPrefix = '', out = []) {
  const entries = readdirSync(rootDir, { withFileTypes: true }).sort((a, b) =>
    compareCodeUnits(a.name, b.name),
  );
  for (const entry of entries) {
    const fullPath = path.join(rootDir, entry.name);
    const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    const st = lstatSync(fullPath);
    if (st.isSymbolicLink()) {
      fail(`Symlink forbidden inside release directory: ${relPath}`);
    }
    if (st.isDirectory()) {
      walkRegularFiles(fullPath, relPath, out);
    } else if (st.isFile()) {
      out.push({
        path: normalizeRelativePosixPath(relPath, 'dist file'),
        sha256: sha256File(fullPath),
        bytes: st.size,
      });
    } else {
      fail(`Unsupported special file inside release directory: ${relPath}`);
    }
  }
  return out;
}

function parseManifestObject(obj, label) {
  assertObjectShape(obj, ['schema_version', 'files'], DIST_MANIFEST_ALLOWED_KEYS, label);
  if (obj.schema_version !== 'rtz-dist-manifest-v1') {
    fail(`${label}: invalid schema_version "${obj.schema_version}".`);
  }
  if (!Array.isArray(obj.files) || obj.files.length < 1) {
    fail(`${label}: files must be a non-empty array.`);
  }
  const map = new Map();
  for (let idx = 0; idx < obj.files.length; idx += 1) {
    const entry = obj.files[idx];
    assertObjectShape(entry, ['path', 'sha256', 'bytes'], DIST_FILE_ALLOWED_KEYS, `${label}.files[${idx}]`);
    const norm = normalizeRelativePosixPath(entry.path, `${label}: files[${idx}].path`);
    if (norm === '.') fail(`${label}: files[${idx}].path must name a file, not ".".`);
    if (map.has(norm)) fail(`${label}: duplicate manifest path "${norm}".`);
    if (typeof entry.sha256 !== 'string' || !SHA64_RE.test(entry.sha256)) {
      fail(`${label}: invalid sha256 for "${norm}".`);
    }
    if (!Number.isSafeInteger(entry.bytes) || entry.bytes < 0) {
      fail(`${label}: invalid byte count for "${norm}".`);
    }
    map.set(norm, { path: norm, sha256: entry.sha256, bytes: entry.bytes });
  }
  return map;
}

function parseUtcIso(raw, label) {
  if (typeof raw !== 'string' || raw.length < 20 || raw.length > 32 || !UTC_ISO_RE.test(raw)) {
    fail(`${label}: must be strict UTC ISO-8601 timestamp ending in Z (20..32 chars, got ${JSON.stringify(raw)}).`);
  }
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) fail(`${label}: unparseable UTC timestamp "${raw}".`);
  const roundTrip = new Date(ms).toISOString();
  if (roundTrip.slice(0, 19) !== raw.slice(0, 19)) {
    fail(`${label}: invalid calendar date "${raw}".`);
  }
  return ms;
}

function isLikelyAiOrBotLogin(login) {
  const lower = login.toLowerCase();
  if (
    lower.includes('[bot]') ||
    lower.includes('copilot') ||
    lower.includes('dependabot') ||
    lower.includes('renovate') ||
    lower.includes('github-actions')
  ) {
    return true;
  }
  return AI_OR_BOT_TOKEN_RE.test(lower);
}

function isValidHumanLogin(login) {
  return typeof login === 'string' && HANDLE_RE.test(login) && !isLikelyAiOrBotLogin(login);
}

/**
 * Structured SLSA v1 provenance verifier (replaces substring checks for M-08).
 *
 * @param {Record<string, any>} stmt
 * @param {{
 *   expectedRepo: string,
 *   expectedWorkflowPath: string,
 *   expectedCommitSha: string,
 *   expectedRunId: number,
 *   expectedDigest: string,
 * }} expected
 */
export function verifyAttestationStatement(
  stmt,
  { expectedRepo, expectedWorkflowPath, expectedCommitSha, expectedRunId, expectedDigest },
) {
  if (!stmt || typeof stmt !== 'object' || Array.isArray(stmt)) {
    fail('SLSA statement must be a JSON object.');
  }
  if (stmt.predicateType !== SLSA_PROVENANCE_V1_TYPE) {
    fail(`Unsupported attestation predicateType "${stmt.predicateType}" (expected ${SLSA_PROVENANCE_V1_TYPE}).`);
  }
  if (
    !Array.isArray(stmt.subject) ||
    !stmt.subject.some((s) => s?.digest?.sha256 === expectedDigest)
  ) {
    fail(`Attestation statement subject digest does not match ${expectedDigest}.`);
  }

  const wf = stmt.predicate?.buildDefinition?.externalParameters?.workflow;
  if (!wf || typeof wf !== 'object') {
    fail('Attestation statement missing predicate.buildDefinition.externalParameters.workflow.');
  }
  if (
    typeof wf.repository !== 'string' ||
    wf.repository.toLowerCase().replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, '') !==
      expectedRepo.toLowerCase()
  ) {
    fail(`Attestation workflow repository "${wf.repository}" does not match "${expectedRepo}".`);
  }
  if (wf.path !== expectedWorkflowPath) {
    fail(`Attestation workflow path "${wf.path}" does not match "${expectedWorkflowPath}".`);
  }

  const deps = stmt.predicate?.buildDefinition?.resolvedDependencies;
  const commitMatched =
    Array.isArray(deps) &&
    deps.some((d) => d?.digest?.gitCommit === expectedCommitSha);
  if (!commitMatched) {
    fail(`Attestation resolvedDependencies missing gitCommit ${expectedCommitSha}.`);
  }

  const invocationId = stmt.predicate?.runDetails?.metadata?.invocationId;
  const runIdRe = new RegExp(`/actions/runs/${expectedRunId}(?:/|$)`);
  if (typeof invocationId !== 'string' || !runIdRe.test(invocationId)) {
    fail(`Attestation invocationId "${invocationId}" does not match /actions/runs/${expectedRunId}.`);
  }

  return {
    ok: true,
    predicate_type: stmt.predicateType,
    workflow_repository: wf.repository,
    workflow_path: wf.path,
    commit_sha: expectedCommitSha,
    run_id: expectedRunId,
    subject_digest_sha256: expectedDigest,
  };
}

/**
 * Verifies the JSON array emitted by `gh attestation verify --format json`.
 *
 * @param {string} jsonFile
 * @param {{
 *   expectedRepo: string,
 *   expectedWorkflowPath: string,
 *   expectedCommitSha: string,
 *   expectedRunId: number,
 *   expectedDigest: string,
 * }} expected
 */
export function verifyGhAttestationOutput(jsonFile, expected) {
  assertRegularFile(jsonFile, 'attestationOutput');
  const parsed = parseJsonStrict(readFileSync(jsonFile), 'attestationOutput', MAX_API_JSON_BYTES, 64);
  const items = Array.isArray(parsed) ? parsed : [parsed];
  if (items.length === 0) fail('gh attestation verify produced zero entries.');

  const errors = [];
  for (let idx = 0; idx < items.length; idx += 1) {
    const entry = items[idx];
    let stmt = entry?.verificationResult?.statement ?? entry?.statement ?? null;
    if (!stmt) {
      const payloadB64 =
        entry?.bundle?.dsseEnvelope?.payload ??
        entry?.verificationResult?.bundle?.dsseEnvelope?.payload ??
        null;
      if (typeof payloadB64 === 'string') {
        try {
          stmt = JSON.parse(Buffer.from(payloadB64, 'base64').toString('utf8'));
        } catch (err) {
          errors.push(`entry[${idx}]: invalid DSSE payload (${err.message})`);
          continue;
        }
      }
    }
    try {
      return verifyAttestationStatement(stmt, expected);
    } catch (err) {
      errors.push(`entry[${idx}]: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  fail(`No verified SLSA v1 attestation matched requirements. Details: ${errors.join(' | ')}`);
}

/**
 * @param {string} distDir
 * @param {string} outPath
 */
export function buildManifest(distDir, outPath) {
  assertRegularDirectory(distDir, 'distDir');
  assertOutOutsideDir(distDir, outPath, 'manifest');
  const files = walkRegularFiles(distDir).sort((a, b) => compareCodeUnits(a.path, b.path));
  if (files.length < 1) {
    fail(`distDir contains no files: ${distDir}`);
  }
  const manifestObj = {
    schema_version: 'rtz-dist-manifest-v1',
    files,
  };
  const jsonBytes = Buffer.from(canonicalJson(manifestObj), 'utf8');
  const distManifestSha256 = sha256Hex(jsonBytes);
  mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  writeFileSync(outPath, jsonBytes);
  return {
    ok: true,
    manifest_path: outPath,
    dist_manifest_sha256: distManifestSha256,
    file_count: files.length,
  };
}

/**
 * @param {string} distDir
 * @param {string} outPath
 */
export function packDeterministicTar(distDir, outPath) {
  assertRegularDirectory(distDir, 'distDir');
  assertOutOutsideDir(distDir, outPath, 'tar');
  const files = walkRegularFiles(distDir);
  if (files.length < 1) {
    fail(`distDir contains no files: ${distDir}`);
  }
  const resolvedOut = path.resolve(outPath);
  mkdirSync(path.dirname(resolvedOut), { recursive: true });
  execFileSync(
    'tar',
    [
      '--sort=name',
      '--mtime=UTC 1970-01-01',
      '--owner=0',
      '--group=0',
      '--numeric-owner',
      '-cf',
      resolvedOut,
      '-C',
      distDir,
      '.',
    ],
    {
      env: { ...process.env, LC_ALL: 'C', TZ: 'UTC' },
      maxBuffer: 16 * 1024 * 1024,
    },
  );
  const artifactTarSha256 = sha256File(resolvedOut);
  return {
    ok: true,
    tar_path: outPath,
    artifact_tar_sha256: artifactTarSha256,
    file_count: files.length,
  };
}

/**
 * @param {string} artifactTar
 * @param {string} manifestPath
 */
export function verifyPagesTar(artifactTar, manifestPath) {
  assertRegularFile(artifactTar, 'artifactTar');
  assertRegularFile(manifestPath, 'manifestPath');

  const manifestRaw = readFileSync(manifestPath);
  const manifestObj = parseJsonStrict(manifestRaw, 'manifest', MAX_API_JSON_BYTES, 16);
  const expectedMap = parseManifestObject(manifestObj, 'manifest');
  const pagesTarSha256 = sha256File(artifactTar);

  // Inspect entry types and paths BEFORE extraction using GNU tar safe listing.
  const listingBuf = execFileSync('tar', ['--quoting-style=c-maybe', '-tvf', artifactTar], {
    maxBuffer: 32 * 1024 * 1024,
  });
  const listingLines = listingBuf
    .toString('utf8')
    .split('\n')
    .filter((line) => line.length > 0);
  if (listingLines.length > MAX_TAR_ENTRIES) {
    fail(`artifactTar contains too many entries (${listingLines.length} > ${MAX_TAR_ENTRIES}).`);
  }

  const namesBuf = execFileSync('tar', ['--quoting-style=c-maybe', '-tf', artifactTar], {
    maxBuffer: 32 * 1024 * 1024,
  });
  const rawNames = namesBuf
    .toString('utf8')
    .split('\n')
    .filter((line) => line.length > 0);
  if (rawNames.length !== listingLines.length) {
    fail('artifactTar entry count mismatch between -tvf and -tf.');
  }

  const seenFiles = new Set();
  let totalBytes = 0;

  for (let idx = 0; idx < listingLines.length; idx += 1) {
    const line = listingLines[idx];
    const rawName = rawNames[idx];
    if (rawName.startsWith('"') || rawName.endsWith('"')) {
      fail(`artifactTar forbids control characters or quoted entry name: ${rawName}`);
    }
    const typeChar = line[0];
    if (typeChar !== '-' && typeChar !== 'd') {
      fail(`artifactTar forbids non-regular entry type "${typeChar}" for "${rawName}".`);
    }
    const norm = normalizeRelativePosixPath(rawName, 'artifactTar entry');
    if (typeChar === '-') {
      if (norm === '.') fail('artifactTar contains invalid regular file named ".".');
      if (seenFiles.has(norm)) fail(`artifactTar contains duplicate file entry "${norm}".`);
      seenFiles.add(norm);
      const sizeMatch = /^\S+\s+\S+\s+(\d+)\s+/.exec(line);
      if (!sizeMatch) fail(`artifactTar unable to parse byte size from listing line: ${line}`);
      totalBytes += Number(sizeMatch[1]);
      if (totalBytes > MAX_TAR_TOTAL_BYTES) {
        fail(`artifactTar uncompressed size exceeds ${MAX_TAR_TOTAL_BYTES} bytes.`);
      }
    }
  }

  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'rtz-pages-verify-'));
  try {
    execFileSync(
      'tar',
      ['-xf', artifactTar, '-C', tmpDir, '--no-same-owner', '--no-same-permissions'],
      { maxBuffer: 4 * 1024 * 1024 },
    );

    const extracted = walkRegularFiles(tmpDir).sort((a, b) => compareCodeUnits(a.path, b.path));
    if (extracted.length !== seenFiles.size) {
      fail(`artifactTar extracted file count (${extracted.length}) mismatches listed count (${seenFiles.size}).`);
    }
    const actualMap = new Map(extracted.map((f) => [f.path, f]));

    for (const [expectedPath, expectedMeta] of expectedMap.entries()) {
      const actual = actualMap.get(expectedPath);
      if (!actual) fail(`artifactTar missing expected file "${expectedPath}".`);
      if (actual.bytes !== expectedMeta.bytes || actual.sha256 !== expectedMeta.sha256) {
        fail(
          `artifactTar hash/size mismatch for "${expectedPath}" ` +
            `(expected ${expectedMeta.sha256}/${expectedMeta.bytes}B, got ${actual.sha256}/${actual.bytes}B).`,
        );
      }
    }

    for (const actualPath of actualMap.keys()) {
      if (!expectedMap.has(actualPath)) {
        fail(`artifactTar contains unexpected extra file "${actualPath}".`);
      }
    }

    return {
      ok: true,
      pages_tar_sha256: pagesTarSha256,
      file_count: expectedMap.size,
    };
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

function validateReviewerRegistry(registryObj) {
  if (!registryObj || typeof registryObj !== 'object' || Array.isArray(registryObj)) {
    fail('reviewer_registry must be a JSON object.');
  }
  if (registryObj.schema_version !== 'rtz-reviewer-registry-v1') {
    fail(`reviewer_registry.schema_version must be "rtz-reviewer-registry-v1" (got ${JSON.stringify(registryObj.schema_version)}).`);
  }
  if (!Array.isArray(registryObj.reviewers)) {
    fail('reviewer_registry.reviewers must be an array.');
  }
  const byTuple = new Map();
  for (let idx = 0; idx < registryObj.reviewers.length; idx += 1) {
    const entry = registryObj.reviewers[idx];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      fail(`reviewer_registry.reviewers[${idx}] must be an object.`);
    }
    if (typeof entry.github_login !== 'string' || !entry.github_login.trim()) {
      fail(`reviewer_registry.reviewers[${idx}].github_login invalid.`);
    }
    if (!Number.isSafeInteger(entry.github_user_id) || entry.github_user_id < 1) {
      fail(`reviewer_registry.reviewers[${idx}].github_user_id invalid.`);
    }
    if (typeof entry.org_id !== 'string' || !entry.org_id.trim()) {
      fail(`reviewer_registry.reviewers[${idx}].org_id invalid.`);
    }
    if (typeof entry.status !== 'string' || !entry.status.trim()) {
      fail(`reviewer_registry.reviewers[${idx}].status invalid.`);
    }
    const key = `${entry.github_login.toLowerCase()}:${entry.github_user_id}:${entry.org_id.trim().toLowerCase()}`;
    byTuple.set(key, entry);
  }
  return byTuple;
}

/**
 * @param {{
 *   decisionPath: string,
 *   prPath: string,
 *   reviewsPath: string,
 *   snapshotPath: string,
 *   manifestPath: string,
 *   artifactEvidencePath: string,
 *   testEvidencePath: string,
 *   siteSha: string,
 *   dispatcher: string,
 *   reviewerRegistryPath?: string | null,
 *   pagesTarSha?: string | null,
 *   nowIso?: string | null,
 * }} opts
 */
export function verifyDecision({
  decisionPath,
  prPath,
  reviewsPath,
  snapshotPath,
  manifestPath,
  artifactEvidencePath,
  testEvidencePath,
  siteSha,
  dispatcher,
  reviewerRegistryPath = null,
  pagesTarSha = null,
  nowIso = null,
}) {
  if (typeof siteSha !== 'string' || !SHA40_RE.test(siteSha)) {
    fail(`Invalid --site-sha (expected 40-char lowercase hex): ${JSON.stringify(siteSha)}`);
  }
  if (typeof dispatcher !== 'string' || !HANDLE_RE.test(dispatcher)) {
    fail(`Invalid --dispatcher GitHub handle: ${JSON.stringify(dispatcher)}`);
  }
  if (pagesTarSha !== null && (typeof pagesTarSha !== 'string' || !SHA64_RE.test(pagesTarSha))) {
    fail(`Invalid --pages-tar-sha (expected 64-char lowercase hex): ${JSON.stringify(pagesTarSha)}`);
  }
  const nowMs = nowIso === null ? Date.now() : parseUtcIso(nowIso, '--now');

  assertRegularFile(decisionPath, 'decision');
  assertRegularFile(prPath, 'pr');
  assertRegularFile(reviewsPath, 'reviews');
  assertRegularFile(snapshotPath, 'snapshot');
  assertRegularFile(manifestPath, 'manifest');
  assertRegularFile(artifactEvidencePath, 'artifactEvidence');
  assertRegularFile(testEvidencePath, 'testEvidence');

  let registryByTuple = null;
  if (reviewerRegistryPath !== null) {
    assertRegularFile(reviewerRegistryPath, 'reviewerRegistry');
    const registryObj = parseJsonStrict(
      readFileSync(reviewerRegistryPath),
      'reviewer_registry',
      MAX_DECISION_BYTES,
      16,
    );
    registryByTuple = validateReviewerRegistry(registryObj);
  }

  const decision = parseJsonStrict(readFileSync(decisionPath), 'decision', MAX_DECISION_BYTES, 32);
  const pr = parseJsonStrict(readFileSync(prPath), 'pr', MAX_API_JSON_BYTES, 64);
  const reviews = parseJsonStrict(readFileSync(reviewsPath), 'reviews', MAX_API_JSON_BYTES, 64);
  const snapshotBytes = readFileSync(snapshotPath);
  const snapshot = parseJsonStrict(snapshotBytes, 'snapshot', MAX_API_JSON_BYTES, 48);
  const manifestObj = parseJsonStrict(readFileSync(manifestPath), 'manifest', MAX_API_JSON_BYTES, 16);
  parseManifestObject(manifestObj, 'manifest');
  const artifactEvidence = parseJsonStrict(
    readFileSync(artifactEvidencePath),
    'artifact_evidence',
    MAX_DECISION_BYTES,
    32,
  );
  const testEvidence = parseJsonStrict(
    readFileSync(testEvidencePath),
    'test_evidence',
    MAX_DECISION_BYTES,
    32,
  );

  // 1. Validate detached rtz-release-decision-v1 (strict schema parity).
  assertObjectShape(decision, DECISION_REQUIRED_KEYS, DECISION_ALLOWED_KEYS, 'decision');
  if (decision.notes !== undefined && (typeof decision.notes !== 'string' || decision.notes.length > 500)) {
    fail('decision.notes must be a string of at most 500 characters.');
  }
  if (decision.schema_version !== 'rtz-release-decision-v1') {
    fail(`decision.schema_version must be "rtz-release-decision-v1" (got ${JSON.stringify(decision.schema_version)}).`);
  }
  if (decision.detached !== true) {
    fail('decision_must_be_detached: decision.detached must be strictly true.');
  }
  if (decision.stage !== 'stage_0_static_website') {
    fail(`decision.stage must be "stage_0_static_website" (got ${JSON.stringify(decision.stage)}).`);
  }
  if (decision.intake_status !== 'paused') {
    fail(`stage_0_requires_paused_intake: decision.intake_status must be "paused" (got ${JSON.stringify(decision.intake_status)}).`);
  }
  if (typeof decision.site_repo_commit_sha !== 'string' || !SHA40_RE.test(decision.site_repo_commit_sha)) {
    fail('decision.site_repo_commit_sha must be a 40-char lowercase hex SHA.');
  }
  if (decision.site_repo_commit_sha !== siteSha) {
    fail(`decision.site_repo_commit_sha (${decision.site_repo_commit_sha}) does not match --site-sha (${siteSha}).`);
  }
  if (typeof decision.eng_repo_commit_sha !== 'string' || !SHA40_RE.test(decision.eng_repo_commit_sha)) {
    fail('decision.eng_repo_commit_sha must be a 40-char lowercase hex SHA.');
  }
  if (!Number.isSafeInteger(decision.candidate_run_id) || decision.candidate_run_id < 1) {
    fail('decision.candidate_run_id must be a positive integer.');
  }
  if (
    typeof decision.release_pr_repo !== 'string' ||
    decision.release_pr_repo.length < 3 ||
    decision.release_pr_repo.length > 160 ||
    !REPO_SLUG_RE.test(decision.release_pr_repo)
  ) {
    fail('decision.release_pr_repo must match owner/repo (3-160 chars).');
  }
  if (!Number.isSafeInteger(decision.release_pr_number) || decision.release_pr_number < 1) {
    fail('decision.release_pr_number must be a positive integer.');
  }
  for (const digestField of [
    'snapshot_sha256',
    'artifact_tar_sha256',
    'dist_manifest_sha256',
    'artifact_evidence_sha256',
    'test_evidence_sha256',
  ]) {
    if (typeof decision[digestField] !== 'string' || !SHA64_RE.test(decision[digestField])) {
      fail(`decision.${digestField} must be a 64-char lowercase hex SHA-256.`);
    }
  }

  const createdMs = parseUtcIso(decision.created_utc, 'decision.created_utc');
  const expiresMs = parseUtcIso(decision.expires_utc, 'decision.expires_utc');
  if (createdMs > expiresMs) fail('decision.created_utc must be <= decision.expires_utc.');
  if (nowMs < createdMs) fail(`decision is not yet valid (now < created_utc ${decision.created_utc}).`);
  if (nowMs > expiresMs) fail(`decision expired at ${decision.expires_utc}.`);

  // 2. Validate snapshot.json state and raw-byte SHA-256 binding.
  const snapshotSha256 = sha256Hex(snapshotBytes);
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) {
    fail('snapshot must be a JSON object.');
  }
  if (snapshot.schema_version !== 'rtz-snapshot-v1') {
    fail(`snapshot.schema_version must be "rtz-snapshot-v1" (got ${JSON.stringify(snapshot.schema_version)}).`);
  }
  if (snapshot.fixture_mode !== 'production') {
    fail(`snapshot.fixture_mode must be "production" (got ${JSON.stringify(snapshot.fixture_mode)}).`);
  }
  if (snapshot.intake_paused !== true) {
    fail('stage_0_requires_paused_intake: snapshot.intake_paused must be true.');
  }
  if (!Array.isArray(snapshot.open_races) || snapshot.open_races.length !== 0) {
    fail('snapshot.open_races must be empty under stage_0_static_website.');
  }
  if (snapshotSha256 !== decision.snapshot_sha256) {
    fail(`snapshot SHA-256 mismatch (actual ${snapshotSha256} != decision ${decision.snapshot_sha256}).`);
  }

  // 3. Validate pure rtz-dist-manifest-v1 canonical SHA-256 binding.
  const distManifestSha256 = canonicalSha256(manifestObj);
  if (distManifestSha256 !== decision.dist_manifest_sha256) {
    fail(
      `dist_manifest SHA-256 mismatch (actual ${distManifestSha256} != decision ${decision.dist_manifest_sha256}).`,
    );
  }

  // 4. Validate artifact.tar SHA-256 binding when passed.
  if (pagesTarSha !== null && pagesTarSha !== decision.artifact_tar_sha256) {
    fail(
      `artifact_tar_sha256_mismatch (actual ${pagesTarSha} != decision ${decision.artifact_tar_sha256}).`,
    );
  }

  // 5. Validate rtz-artifact-evidence-v1 (trusted workflow pinned, zero self-declared booleans).
  assertObjectShape(
    artifactEvidence,
    ARTIFACT_EVIDENCE_REQUIRED_KEYS,
    ARTIFACT_EVIDENCE_ALLOWED_KEYS,
    'artifact_evidence',
  );
  if (artifactEvidence.schema_version !== 'rtz-artifact-evidence-v1') {
    fail('artifact_evidence.schema_version must be "rtz-artifact-evidence-v1".');
  }
  if (artifactEvidence.eng_repo_commit_sha !== decision.eng_repo_commit_sha) {
    fail('artifact_evidence.eng_repo_commit_sha mismatch with decision.');
  }
  if (artifactEvidence.site_repo_commit_sha !== siteSha) {
    fail('artifact_evidence.site_repo_commit_sha mismatch with --site-sha.');
  }
  if (artifactEvidence.snapshot_sha256 !== snapshotSha256) {
    fail('artifact_evidence.snapshot_sha256 mismatch with actual snapshot.');
  }
  if (artifactEvidence.dist_manifest_sha256 !== distManifestSha256) {
    fail('artifact_evidence.dist_manifest_sha256 mismatch with actual dist-manifest.');
  }
  if (artifactEvidence.artifact_tar_sha256 !== decision.artifact_tar_sha256) {
    fail('artifact_evidence.artifact_tar_sha256 mismatch with decision.');
  }
  if (artifactEvidence.candidate_run_id !== decision.candidate_run_id) {
    fail('candidate_run_id_mismatch: artifact_evidence.candidate_run_id mismatch with decision.');
  }
  if (artifactEvidence.candidate_workflow !== TRUSTED_CANDIDATE_WORKFLOW) {
    fail(
      `untrusted_candidate_workflow: expected "${TRUSTED_CANDIDATE_WORKFLOW}", got ${JSON.stringify(artifactEvidence.candidate_workflow)}.`,
    );
  }
  if (
    typeof artifactEvidence.candidate_repository !== 'string' ||
    artifactEvidence.candidate_repository.toLowerCase() !== decision.release_pr_repo.toLowerCase()
  ) {
    fail(
      `untrusted_candidate_repository: "${artifactEvidence.candidate_repository}" != "${decision.release_pr_repo}".`,
    );
  }
  if (artifactEvidence.deterministic_tar !== true) {
    fail('artifact_evidence.deterministic_tar must be true.');
  }
  parseUtcIso(artifactEvidence.created_utc, 'artifact_evidence.created_utc');

  if (!Array.isArray(artifactEvidence.attestations) || artifactEvidence.attestations.length < 3) {
    fail('artifact_evidence.attestations must contain at least 3 verified entries.');
  }
  const expectedSubjectDigests = new Map([
    ['artifact.tar', decision.artifact_tar_sha256],
    ['dist-manifest.json', distManifestSha256],
    ['snapshot.json', snapshotSha256],
  ]);
  const expectedWfRefPrefix = `${decision.release_pr_repo.toLowerCase()}/${TRUSTED_CANDIDATE_WORKFLOW}@`;
  const coveredSubjects = new Set();
  for (let idx = 0; idx < artifactEvidence.attestations.length; idx += 1) {
    const att = artifactEvidence.attestations[idx];
    assertObjectShape(
      att,
      ATTESTATION_REQUIRED_KEYS,
      ATTESTATION_ALLOWED_KEYS,
      `artifact_evidence.attestations[${idx}]`,
    );
    if (!REQUIRED_ATTESTATION_SUBJECTS.has(att.subject_name)) {
      fail(`artifact_evidence.attestations[${idx}].subject_name invalid: ${JSON.stringify(att.subject_name)}.`);
    }
    if (typeof att.subject_digest_sha256 !== 'string' || !SHA64_RE.test(att.subject_digest_sha256)) {
      fail(`artifact_evidence.attestations[${idx}].subject_digest_sha256 must be 64-hex.`);
    }
    if (typeof att.bundle_sha256 !== 'string' || !SHA64_RE.test(att.bundle_sha256)) {
      fail(`artifact_evidence.attestations[${idx}].bundle_sha256 must be 64-hex.`);
    }
    if (typeof att.predicate_type !== 'string' || att.predicate_type !== SLSA_PROVENANCE_V1_TYPE) {
      fail(`artifact_evidence.attestations[${idx}].predicate_type must be "${SLSA_PROVENANCE_V1_TYPE}".`);
    }
    if (
      typeof att.workflow_ref !== 'string' ||
      !att.workflow_ref.toLowerCase().startsWith(expectedWfRefPrefix)
    ) {
      fail(
        `untrusted_candidate_workflow: attestation[${idx}].workflow_ref "${att.workflow_ref}" must start with "${expectedWfRefPrefix}".`,
      );
    }
    if (att.commit_sha !== siteSha) {
      fail(`artifact_evidence.attestations[${idx}].commit_sha mismatch with --site-sha.`);
    }
    if (att.run_id !== decision.candidate_run_id) {
      fail(`candidate_run_id_mismatch: artifact_evidence.attestations[${idx}].run_id mismatch.`);
    }
    if (typeof att.verified_by !== 'string' || att.verified_by.trim().length < 1 || att.verified_by.length > 200) {
      fail(`artifact_evidence.attestations[${idx}].verified_by must be a non-empty string (<=200 chars).`);
    }
    const expectedDigest = expectedSubjectDigests.get(att.subject_name);
    if (att.subject_digest_sha256 !== expectedDigest) {
      fail(
        `artifact_evidence.attestations[${idx}] digest mismatch for ${att.subject_name} ` +
          `(${att.subject_digest_sha256} != ${expectedDigest}).`,
      );
    }
    coveredSubjects.add(att.subject_name);
  }
  for (const subj of REQUIRED_ATTESTATION_SUBJECTS) {
    if (!coveredSubjects.has(subj)) {
      fail(`artifact_evidence.attestations missing required subject "${subj}".`);
    }
  }
  const artifactEvidenceSha256 = canonicalSha256(artifactEvidence);
  if (artifactEvidenceSha256 !== decision.artifact_evidence_sha256) {
    fail(
      `artifact_evidence SHA-256 mismatch (actual ${artifactEvidenceSha256} != decision ${decision.artifact_evidence_sha256}).`,
    );
  }

  // 6. Validate rtz-test-evidence-v1 (forbids self-declared checks; requires all 6 Stage 0 checks).
  assertObjectShape(
    testEvidence,
    TEST_EVIDENCE_REQUIRED_KEYS,
    TEST_EVIDENCE_ALLOWED_KEYS,
    'test_evidence',
  );
  if (testEvidence.schema_version !== 'rtz-test-evidence-v1') {
    fail('test_evidence.schema_version must be "rtz-test-evidence-v1".');
  }
  if (testEvidence.eng_repo_commit_sha !== decision.eng_repo_commit_sha) {
    fail('test_evidence.eng_repo_commit_sha mismatch with decision.');
  }
  if (testEvidence.site_repo_commit_sha !== siteSha) {
    fail('test_evidence.site_repo_commit_sha mismatch with --site-sha.');
  }
  if (testEvidence.snapshot_sha256 !== snapshotSha256) {
    fail('test_evidence.snapshot_sha256 mismatch with actual snapshot.');
  }
  const teGenMs = parseUtcIso(testEvidence.generated_utc, 'test_evidence.generated_utc');
  const teExpMs = parseUtcIso(testEvidence.expires_utc, 'test_evidence.expires_utc');
  if (teExpMs <= teGenMs) fail('test_evidence.expires_utc must be > test_evidence.generated_utc.');
  if (nowMs >= teExpMs || teGenMs > nowMs + 60_000) fail('test_evidence is stale or future-dated.');
  if (
    typeof testEvidence.ai_security_review_status !== 'string' ||
    testEvidence.ai_security_review_status.length < 1 ||
    testEvidence.ai_security_review_status.length > 128
  ) {
    fail('test_evidence.ai_security_review_status must be a non-empty string (<=128 chars).');
  }
  if (testEvidence.autonomous_production_promotion_allowed !== false) {
    fail('test_evidence.autonomous_production_promotion_allowed must be strictly false.');
  }
  if (!Array.isArray(testEvidence.findings)) {
    fail('test_evidence.findings must be an array.');
  }
  for (let idx = 0; idx < testEvidence.findings.length; idx += 1) {
    const f = testEvidence.findings[idx];
    assertObjectShape(f, FINDING_REQUIRED_KEYS, FINDING_ALLOWED_KEYS, `test_evidence.findings[${idx}]`);
    if (typeof f.id !== 'string' || f.id.length < 1 || f.id.length > 64) {
      fail(`test_evidence.findings[${idx}].id invalid.`);
    }
    if (typeof f.severity !== 'string' || !FINDING_SEVERITIES.has(f.severity)) {
      fail(`test_evidence.findings[${idx}].severity invalid: ${JSON.stringify(f.severity)}.`);
    }
    if (typeof f.resolved !== 'boolean') {
      fail(`test_evidence.findings[${idx}].resolved must be boolean.`);
    }
    if (f.summary !== undefined && (typeof f.summary !== 'string' || f.summary.length > 500)) {
      fail(`test_evidence.findings[${idx}].summary exceeds 500 chars.`);
    }
    if (f.stage !== undefined && (typeof f.stage !== 'string' || f.stage.length > 64)) {
      fail(`test_evidence.findings[${idx}].stage exceeds 64 chars.`);
    }
    if ((f.severity === 'critical' || f.severity === 'high') && f.resolved !== true) {
      fail(`unresolved_critical_or_high_finding:${f.id}`);
    }
  }
  if (!testEvidence.checks || typeof testEvidence.checks !== 'object' || Array.isArray(testEvidence.checks)) {
    fail('test_evidence.checks must be a JSON object.');
  }
  for (const [checkKey, checkVal] of Object.entries(testEvidence.checks)) {
    if (FORBIDDEN_TEST_CHECK_KEYS.has(checkKey)) {
      fail(`test_evidence.checks forbids self-declared key "${checkKey}".`);
    }
    if (typeof checkVal !== 'boolean') {
      fail(`test_evidence.checks["${checkKey}"] must be boolean.`);
    }
  }
  for (const reqCheck of STAGE_0_REQUIRED_TEST_CHECKS) {
    if (testEvidence.checks[reqCheck] !== true) {
      fail(`mandatory_stage0_test_check_failed_or_missing:${reqCheck}`);
    }
  }
  const testEvidenceSha256 = canonicalSha256(testEvidence);
  if (testEvidenceSha256 !== decision.test_evidence_sha256) {
    fail(
      `test_evidence SHA-256 mismatch (actual ${testEvidenceSha256} != decision ${decision.test_evidence_sha256}).`,
    );
  }

  // 7. Validate GitHub PR binding.
  if (!pr || typeof pr !== 'object' || Array.isArray(pr)) fail('pr must be a JSON object.');
  if (pr.number !== decision.release_pr_number) {
    fail(`pr.number (${pr.number}) does not match decision.release_pr_number (${decision.release_pr_number}).`);
  }
  const prBaseRepoFullName = pr.base?.repo?.full_name;
  if (prBaseRepoFullName !== undefined) {
    if (
      typeof prBaseRepoFullName !== 'string' ||
      prBaseRepoFullName.toLowerCase() !== decision.release_pr_repo.toLowerCase()
    ) {
      fail(
        `pr.base.repo.full_name (${prBaseRepoFullName}) does not match decision.release_pr_repo (${decision.release_pr_repo}).`,
      );
    }
  }
  const prHeadSha = pr.head?.sha;
  if (typeof prHeadSha !== 'string' || prHeadSha !== siteSha) {
    fail(`pr.head.sha (${prHeadSha}) does not match --site-sha (${siteSha}).`);
  }
  const prAuthorId = pr.user?.id;
  if (!Number.isSafeInteger(prAuthorId) || prAuthorId < 1) {
    fail('pr.user.id must be a positive integer.');
  }

  // 8. Validate authorized human reviewers allowlist + optional governed reviewer registry.
  if (
    !Array.isArray(decision.authorized_human_reviewers) ||
    decision.authorized_human_reviewers.length < 2
  ) {
    fail('decision.authorized_human_reviewers must contain at least 2 distinct human reviewers.');
  }
  const authorizedByLoginId = new Map();
  const seenReviewerTuples = new Set();
  for (let idx = 0; idx < decision.authorized_human_reviewers.length; idx += 1) {
    const rev = decision.authorized_human_reviewers[idx];
    assertObjectShape(
      rev,
      REVIEWER_REQUIRED_KEYS,
      REVIEWER_ALLOWED_KEYS,
      `decision.authorized_human_reviewers[${idx}]`,
    );
    if (!isValidHumanLogin(rev.github_login)) {
      fail(
        `decision.authorized_human_reviewers[${idx}].github_login must be a valid non-bot human GitHub handle.`,
      );
    }
    if (!Number.isSafeInteger(rev.github_user_id) || rev.github_user_id < 1) {
      fail(`decision.authorized_human_reviewers[${idx}].github_user_id must be a positive integer.`);
    }
    if (typeof rev.org_id !== 'string' || rev.org_id.trim().length < 1 || rev.org_id.length > 128) {
      fail(`decision.authorized_human_reviewers[${idx}].org_id must be a non-empty string (<=128 chars).`);
    }
    const orgTrim = rev.org_id.trim();
    const tupleKey = `${rev.github_login.toLowerCase()}:${rev.github_user_id}:${orgTrim.toLowerCase()}`;
    if (seenReviewerTuples.has(tupleKey)) {
      fail(`decision.authorized_human_reviewers contains duplicate entry at index ${idx}.`);
    }
    if (registryByTuple !== null) {
      const regEntry = registryByTuple.get(tupleKey);
      if (!regEntry) {
        fail(`unregistered_reviewer_in_registry:${rev.github_login}`);
      }
      if (regEntry.status === 'revoked') {
        fail(`reviewer_revoked_in_registry:${rev.github_login}`);
      }
      if (regEntry.status !== 'active') {
        fail(`reviewer_not_active_in_registry:${rev.github_login}`);
      }
    }
    seenReviewerTuples.add(tupleKey);
    authorizedByLoginId.set(`${rev.github_login.toLowerCase()}:${rev.github_user_id}`, orgTrim);
  }

  // 9. Evaluate authenticated GitHub PR reviews (latest substantive state per user on siteSha;
  //    requires >= 2 qualifying human approvers from DISTINCT org_ids).
  if (!Array.isArray(reviews)) fail('reviews must be a JSON array.');
  const latestByUserOnCommit = new Map();
  const rejectionReasons = [];

  for (let idx = 0; idx < reviews.length; idx += 1) {
    const r = reviews[idx];
    if (!r || typeof r !== 'object' || Array.isArray(r)) continue;
    const state = typeof r.state === 'string' ? r.state.toUpperCase() : '';
    if (state === 'COMMENTED' || state === 'PENDING') continue;

    if (r.commit_id !== siteSha) {
      if (state === 'APPROVED') {
        rejectionReasons.push(`review[${idx}]: stale_commit_id ${r.commit_id}`);
      }
      continue;
    }

    const user = r.user;
    if (!user || typeof user !== 'object' || !Number.isSafeInteger(user.id) || user.id < 1) {
      if (state === 'APPROVED') rejectionReasons.push(`review[${idx}]: missing valid user object`);
      continue;
    }

    const submittedMs =
      typeof r.submitted_at === 'string' && UTC_ISO_RE.test(r.submitted_at)
        ? Date.parse(r.submitted_at)
        : idx;

    const prev = latestByUserOnCommit.get(user.id);
    if (!prev || submittedMs >= prev.submittedMs) {
      latestByUserOnCommit.set(user.id, { review: r, state, submittedMs, idx });
    }
  }

  const qualifying = [];
  const distinctOrgs = new Set();
  const dispatcherLower = dispatcher.toLowerCase();
  for (const entry of latestByUserOnCommit.values()) {
    const { review, state, idx } = entry;
    if (state !== 'APPROVED') continue;
    const user = review.user;
    if (user.type !== 'User') {
      rejectionReasons.push(`review[${idx}]: user.type must be "User" (got ${JSON.stringify(user.type)})`);
      continue;
    }
    if (!isValidHumanLogin(user.login)) {
      rejectionReasons.push(`review[${idx}]: rejected bot/AI/invalid login "${user.login}"`);
      continue;
    }
    if (user.id === prAuthorId) {
      rejectionReasons.push(`review[${idx}]: author self-approval forbidden (user.id=${user.id})`);
      continue;
    }
    if (user.login.toLowerCase() === dispatcherLower) {
      rejectionReasons.push(`review[${idx}]: dispatcher self-approval forbidden (${user.login})`);
      continue;
    }
    const key = `${user.login.toLowerCase()}:${user.id}`;
    const orgId = authorizedByLoginId.get(key);
    if (!orgId) {
      rejectionReasons.push(`review[${idx}]: reviewer (${user.login}, id=${user.id}) not in authorized_human_reviewers`);
      continue;
    }
    const orgNorm = orgId.toLowerCase();
    if (distinctOrgs.has(orgNorm)) {
      rejectionReasons.push(`review[${idx}]: duplicate org_id "${orgId}" does not add independent quorum`);
      continue;
    }
    distinctOrgs.add(orgNorm);
    qualifying.push({
      github_login: user.login,
      github_user_id: user.id,
      org_id: orgId,
      commit_id: review.commit_id,
    });
  }

  if (qualifying.length < 2) {
    const suffix = rejectionReasons.length > 0 ? ` Rejections: ${rejectionReasons.join('; ')}` : '';
    fail(
      `founder_launch_approval_required: need >= 2 distinct-org independent human APPROVED GitHub PR reviews for commit ${siteSha} ` +
        `(found ${qualifying.length}).${suffix}`,
    );
  }

  return {
    ok: true,
    detached: true,
    stage: decision.stage,
    intake_status: decision.intake_status,
    candidate_run_id: decision.candidate_run_id,
    release_pr_repo: decision.release_pr_repo,
    release_pr_number: decision.release_pr_number,
    site_repo_commit_sha: decision.site_repo_commit_sha,
    eng_repo_commit_sha: decision.eng_repo_commit_sha,
    snapshot_sha256: snapshotSha256,
    dist_manifest_sha256: distManifestSha256,
    artifact_evidence_sha256: artifactEvidenceSha256,
    test_evidence_sha256: testEvidenceSha256,
    pages_tar_sha256: pagesTarSha,
    reviewer_registry_checked: registryByTuple !== null,
    qualifying_human_approvers: qualifying,
  };
}

function parseFlags(argv) {
  const flags = new Map();
  const booleans = new Set(['verify-decision']);
  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i];
    if (!tok.startsWith('--')) fail(`Unexpected positional argument: ${tok}`);
    const name = tok.slice(2);
    if (booleans.has(name)) {
      flags.set(name, true);
    } else {
      const val = argv[i + 1];
      if (val === undefined || val.startsWith('--')) {
        fail(`Missing value for flag --${name}`);
      }
      flags.set(name, val);
      i += 1;
    }
  }
  return flags;
}

function requireFlag(flags, name) {
  const val = flags.get(name);
  if (typeof val !== 'string' || val.length === 0) {
    fail(`Missing required flag --${name}`);
  }
  return val;
}

function main(argv) {
  const flags = parseFlags(argv);
  const modeCount =
    (flags.has('build-manifest') ? 1 : 0) +
    (flags.has('pack-deterministic-tar') ? 1 : 0) +
    (flags.has('verify-pages-tar') ? 1 : 0) +
    (flags.has('verify-attestation-output') ? 1 : 0) +
    (flags.has('verify-decision') ? 1 : 0);
  if (modeCount !== 1) {
    fail(
      'Specify exactly one mode: --build-manifest, --pack-deterministic-tar, --verify-pages-tar, --verify-attestation-output, or --verify-decision.',
    );
  }

  let result;
  if (flags.has('build-manifest')) {
    result = buildManifest(requireFlag(flags, 'build-manifest'), requireFlag(flags, 'out'));
  } else if (flags.has('pack-deterministic-tar')) {
    result = packDeterministicTar(requireFlag(flags, 'pack-deterministic-tar'), requireFlag(flags, 'out'));
  } else if (flags.has('verify-pages-tar')) {
    result = verifyPagesTar(requireFlag(flags, 'verify-pages-tar'), requireFlag(flags, 'manifest'));
  } else if (flags.has('verify-attestation-output')) {
    const runId = Number(requireFlag(flags, 'run-id'));
    if (!Number.isSafeInteger(runId) || runId < 1) fail('Invalid --run-id.');
    result = verifyGhAttestationOutput(requireFlag(flags, 'verify-attestation-output'), {
      expectedRepo: requireFlag(flags, 'repo'),
      expectedWorkflowPath: requireFlag(flags, 'workflow-path'),
      expectedCommitSha: requireFlag(flags, 'commit-sha'),
      expectedRunId: runId,
      expectedDigest: requireFlag(flags, 'digest'),
    });
  } else {
    result = verifyDecision({
      decisionPath: requireFlag(flags, 'decision'),
      prPath: requireFlag(flags, 'pr'),
      reviewsPath: requireFlag(flags, 'reviews'),
      snapshotPath: requireFlag(flags, 'snapshot'),
      manifestPath: requireFlag(flags, 'manifest'),
      artifactEvidencePath: requireFlag(flags, 'artifact-evidence'),
      testEvidencePath: requireFlag(flags, 'test-evidence'),
      siteSha: requireFlag(flags, 'site-sha'),
      dispatcher: requireFlag(flags, 'dispatcher'),
      reviewerRegistryPath: flags.has('reviewer-registry')
        ? requireFlag(flags, 'reviewer-registry')
        : null,
      pagesTarSha: flags.has('pages-tar-sha') ? requireFlag(flags, 'pages-tar-sha') : null,
      nowIso: flags.has('now') ? requireFlag(flags, 'now') : null,
    });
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
