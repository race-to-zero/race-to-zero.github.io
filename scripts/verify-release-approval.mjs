#!/usr/bin/env node
// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Fail-closed two-commit (A vs B) release approval, deterministic archive packing,
 * SLSA v1 attestation verification, independent reviewer trust-root, and explicit
 * role-quorum verifier (exact parity with race-to-zero-engine/security/release_gates.py).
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
 *     --test-evidence <file> --reviewer-registry <file>
 *     [--reviewer-registry-source trusted_eng_repo|governed_registry]
 *     [--current-governance-registry <file>] [--approval-policy <file>]
 *     [--licence-provenance <file>]
 *     --site-sha <sha> --dispatcher <login>
 *     [--dispatcher-user-id <int>] [--expected-artifact-tar-sha256 <sha64>]
 *     [--pages-tar-sha <sha>] [--now <iso-utc>]
 *   --check-open-races-licence --snapshot <file> --licence-provenance <file>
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
export const TRUSTED_ENG_REPO = 'race-to-zero/race-to-zero-engine';
export const TRUSTED_ENG_REPO_ID = 1515109377;
export const FORBIDDEN_ENG_REPOS = new Set(['race-to-zero/open-algorithm-agents']);
export const FORBIDDEN_ENG_REPO_IDS = new Set([1515721584]);
export const SLSA_PROVENANCE_V1_TYPE = 'https://slsa.dev/provenance/v1';
export const STAGE_0_REQUIRED_TEST_CHECKS = Object.freeze([
  'verify_dist_clean',
  'zero_practice_routes',
  'helpers_byte_identical',
  'actions_all_sha_pinned',
  'contract_drift_zero',
  'sbean_conformance_13_of_13',
]);
const ALLOWED_REGISTRY_SOURCES = new Set(['trusted_eng_repo', 'governed_registry']);
const ALLOWED_POLICY_MODES = new Set([
  'bootstrap_founder_only',
  'bootstrap_founder_plus_security',
  'multi_maintainer_quorum',
]);
const ALLOWED_GOVERNANCE_MODES = new Set([
  'bootstrap_founder_governed',
  'established_decentralised',
]);
const ALLOWED_REVIEWER_ROLES = new Set(['founder', 'security_reviewer', 'release_maintainer']);
const ALLOWED_REVIEWER_STATUSES = new Set(['active', 'revoked']);

const SHA40_RE = /^[0-9a-f]{40}$/;
const SHA64_RE = /^[0-9a-f]{64}$/;
const REPO_SLUG_RE = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;
const HANDLE_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const ID_TOKEN_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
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
  'reviewer_registry_sha256',
  'policy_mode',
  'intake_status',
  'release_pr_repo',
  'release_pr_number',
  'authorized_human_reviewers',
  'test_evidence_sha256',
  'created_utc',
  'expires_utc',
];
const DECISION_ALLOWED_KEYS = new Set([
  ...DECISION_REQUIRED_KEYS,
  'governance_mode',
  'authorization_mode',
  'notes',
]);
const ALLOWED_AUTH_MODES = new Set(['pr_review_approval', 'sole_founder_dispatch_and_commit']);
const POLICY_STRICTNESS_RANK = new Map([
  ['bootstrap_founder_only', 1],
  ['bootstrap_founder_plus_security', 2],
  ['multi_maintainer_quorum', 3],
]);
const PROTECTED_HUMAN_OPS = [
  'changes_to_verification_logic',
  'changes_to_sandbox_isolation',
  'changes_to_deployment_permissions',
  'changes_to_governance_or_trust_roots',
  'scoring_rule_changes',
  'new_competitive_race_activation',
  'production_optimiser_promotion_policy',
];
const REVIEWER_REQUIRED_KEYS = ['github_login', 'github_user_id', 'org_id'];
const REVIEWER_ALLOWED_KEYS = new Set(REVIEWER_REQUIRED_KEYS);

const REGISTRY_REQUIRED_KEYS = [
  'schema_version',
  'registry_version',
  'updated_utc',
  'expires_utc',
  'governance_source_repo',
  'governance_commit_sha',
  'governance_policy',
  'reviewers',
];
const REGISTRY_ALLOWED_KEYS = new Set([
  ...REGISTRY_REQUIRED_KEYS,
  'governance_source_repo_id',
  'governance_mode',
  'target_governance_mode',
  'notes',
]);
const REGISTRY_POLICY_REQUIRED_KEYS = [
  'stage_0_policy_mode',
  'min_distinct_orgs',
  'ai_or_bot_allowed',
  'self_approval_allowed',
  'require_reviewed_pr',
  'allow_self_appointment',
];
const REGISTRY_POLICY_ALLOWED_KEYS = new Set(REGISTRY_POLICY_REQUIRED_KEYS);
const REGISTRY_ENTRY_REQUIRED_KEYS = [
  'github_login',
  'github_user_id',
  'org_id',
  'operator_id',
  'roles',
  'status',
  'added_by_pr',
  'appointed_by',
  'revoked_utc',
  'expires_utc',
];
const REGISTRY_ENTRY_ALLOWED_KEYS = new Set(REGISTRY_ENTRY_REQUIRED_KEYS);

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
  'cross_repo_provenance',
  'attestations',
];
const ARTIFACT_EVIDENCE_ALLOWED_KEYS = new Set(ARTIFACT_EVIDENCE_REQUIRED_KEYS);
const CROSS_REPO_PROV_REQUIRED_KEYS = [
  'eng_repo',
  'eng_repo_commit_sha',
  'snapshot_manifest_sha256',
  'expansion_catalogue_sha256',
  'contracts_sha256',
  'reviewer_registry_sha256',
];
const CROSS_REPO_PROV_ALLOWED_KEYS = new Set([
  ...CROSS_REPO_PROV_REQUIRED_KEYS,
  'eng_repo_id',
]);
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
  if (files.length < 1) fail(`distDir contains no files: ${distDir}`);
  const manifestObj = { schema_version: 'rtz-dist-manifest-v1', files };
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
  if (files.length < 1) fail(`distDir contains no files: ${distDir}`);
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

function validateReviewerRegistryStrict(registryObj, nowMs) {
  assertObjectShape(registryObj, REGISTRY_REQUIRED_KEYS, REGISTRY_ALLOWED_KEYS, 'reviewer_registry');
  if (registryObj.schema_version !== 'rtz-reviewer-registry-v1') {
    fail(`reviewer_registry.schema_version must be "rtz-reviewer-registry-v1".`);
  }
  if (!Number.isSafeInteger(registryObj.registry_version) || registryObj.registry_version < 1) {
    fail('reviewer_registry.registry_version must be a positive integer.');
  }
  if (
    registryObj.governance_mode !== undefined &&
    (typeof registryObj.governance_mode !== 'string' ||
      !ALLOWED_GOVERNANCE_MODES.has(registryObj.governance_mode))
  ) {
    fail(`reviewer_registry.governance_mode invalid: ${JSON.stringify(registryObj.governance_mode)}.`);
  }
  if (
    registryObj.target_governance_mode !== undefined &&
    registryObj.target_governance_mode !== 'established_decentralised'
  ) {
    fail(
      `reviewer_registry.target_governance_mode must be "established_decentralised", got ${JSON.stringify(registryObj.target_governance_mode)}.`,
    );
  }
  if (registryObj.notes !== undefined && (typeof registryObj.notes !== 'string' || registryObj.notes.length > 500)) {
    fail('reviewer_registry.notes exceeds 500 chars.');
  }
  const updatedMs = parseUtcIso(registryObj.updated_utc, 'reviewer_registry.updated_utc');
  const regExpiresMs = parseUtcIso(registryObj.expires_utc, 'reviewer_registry.expires_utc');
  if (regExpiresMs <= updatedMs) {
    fail('reviewer_registry.expires_utc must be > updated_utc.');
  }
  if (nowMs >= regExpiresMs) {
    fail(`reviewer_registry_expired: registry expired at ${registryObj.expires_utc}.`);
  }
  if (
    typeof registryObj.governance_source_repo === 'string' &&
    FORBIDDEN_ENG_REPOS.has(registryObj.governance_source_repo)
  ) {
    fail(`untrusted_governance_source_repo: "${registryObj.governance_source_repo}" is the public flagship/PR repo, not the trusted engine repo "${TRUSTED_ENG_REPO}".`);
  }
  if (registryObj.governance_source_repo !== TRUSTED_ENG_REPO) {
    fail(`untrusted_governance_source_repo: expected "${TRUSTED_ENG_REPO}".`);
  }
  if (registryObj.governance_source_repo_id !== undefined) {
    if (FORBIDDEN_ENG_REPO_IDS.has(registryObj.governance_source_repo_id)) {
      fail(`untrusted_governance_source_repo_id: ${registryObj.governance_source_repo_id} belongs to flagship/PR repo, not engine ${TRUSTED_ENG_REPO_ID}.`);
    }
    if (registryObj.governance_source_repo_id !== TRUSTED_ENG_REPO_ID) {
      fail(`untrusted_governance_source_repo_id: expected ${TRUSTED_ENG_REPO_ID}, got ${JSON.stringify(registryObj.governance_source_repo_id)}.`);
    }
  }
  if (
    typeof registryObj.governance_commit_sha !== 'string' ||
    !SHA40_RE.test(registryObj.governance_commit_sha)
  ) {
    fail('reviewer_registry.governance_commit_sha must be 40-char lowercase hex.');
  }

  const pol = registryObj.governance_policy;
  assertObjectShape(pol, REGISTRY_POLICY_REQUIRED_KEYS, REGISTRY_POLICY_ALLOWED_KEYS, 'reviewer_registry.governance_policy');
  if (!ALLOWED_POLICY_MODES.has(pol.stage_0_policy_mode)) {
    fail(`invalid stage_0_policy_mode: ${JSON.stringify(pol.stage_0_policy_mode)}.`);
  }
  const requiredMinOrgs = pol.stage_0_policy_mode === 'bootstrap_founder_only' ? 1 : 2;
  if (!Number.isSafeInteger(pol.min_distinct_orgs) || pol.min_distinct_orgs < requiredMinOrgs) {
    fail(`governance_policy.min_distinct_orgs must be >= ${requiredMinOrgs} for ${pol.stage_0_policy_mode}.`);
  }
  if (pol.ai_or_bot_allowed !== false) fail('governance_policy.ai_or_bot_allowed must be false.');
  if (pol.self_approval_allowed !== false) fail('governance_policy.self_approval_allowed must be false.');
  if (pol.require_reviewed_pr !== true) fail('governance_policy.require_reviewed_pr must be true.');
  if (pol.allow_self_appointment !== false) fail('governance_policy.allow_self_appointment must be false.');

  if (!Array.isArray(registryObj.reviewers)) {
    fail('reviewer_registry.reviewers must be an array.');
  }
  const byUserId = new Map();
  for (let idx = 0; idx < registryObj.reviewers.length; idx += 1) {
    const entry = registryObj.reviewers[idx];
    assertObjectShape(
      entry,
      REGISTRY_ENTRY_REQUIRED_KEYS,
      REGISTRY_ENTRY_ALLOWED_KEYS,
      `reviewer_registry.reviewers[${idx}]`,
    );
    if (!HANDLE_RE.test(entry.github_login)) {
      fail(`reviewer_registry.reviewers[${idx}].github_login invalid.`);
    }
    if (!Number.isSafeInteger(entry.github_user_id) || entry.github_user_id < 1) {
      fail(`reviewer_registry.reviewers[${idx}].github_user_id invalid.`);
    }
    if (typeof entry.org_id !== 'string' || !ID_TOKEN_RE.test(entry.org_id)) {
      fail(`reviewer_registry.reviewers[${idx}].org_id invalid.`);
    }
    if (typeof entry.operator_id !== 'string' || !ID_TOKEN_RE.test(entry.operator_id)) {
      fail(`reviewer_registry.reviewers[${idx}].operator_id invalid.`);
    }
    if (!Array.isArray(entry.roles) || entry.roles.length < 1) {
      fail(`reviewer_registry.reviewers[${idx}].roles must be non-empty array.`);
    }
    const roleSet = new Set();
    for (const r of entry.roles) {
      if (typeof r !== 'string' || !ALLOWED_REVIEWER_ROLES.has(r)) {
        fail(`reviewer_registry.reviewers[${idx}] has invalid role ${JSON.stringify(r)}.`);
      }
      if (roleSet.has(r)) {
        fail(`reviewer_registry.reviewers[${idx}] has duplicate role "${r}".`);
      }
      roleSet.add(r);
    }
    if (!ALLOWED_REVIEWER_STATUSES.has(entry.status)) {
      fail(`reviewer_registry.reviewers[${idx}].status invalid.`);
    }
    if (entry.added_by_pr !== null && (!Number.isSafeInteger(entry.added_by_pr) || entry.added_by_pr < 1)) {
      fail(`reviewer_registry.reviewers[${idx}].added_by_pr invalid.`);
    }
    if (entry.appointed_by !== null && (!Number.isSafeInteger(entry.appointed_by) || entry.appointed_by < 1)) {
      fail(`reviewer_registry.reviewers[${idx}].appointed_by invalid.`);
    }
    if (entry.appointed_by !== null && entry.appointed_by === entry.github_user_id) {
      fail(`self_appointed_reviewer:${entry.github_login}`);
    }
    if (entry.added_by_pr !== null && entry.appointed_by === null) {
      fail(`missing_appointer_for_pr_added_reviewer:${entry.github_login}`);
    }
    if (entry.revoked_utc !== null) {
      parseUtcIso(entry.revoked_utc, `reviewer_registry.reviewers[${idx}].revoked_utc`);
    }
    if (entry.expires_utc !== null) {
      parseUtcIso(entry.expires_utc, `reviewer_registry.reviewers[${idx}].expires_utc`);
    }
    if (byUserId.has(entry.github_user_id)) {
      fail(`duplicate reviewer github_user_id in registry: ${entry.github_user_id}`);
    }
    byUserId.set(entry.github_user_id, entry);
  }
  return { policy: pol, byUserId };
}

function validateApprovalPolicyConsistent(policyObj, regMode, decMode, stage, strictExactMode) {
  if (!policyObj || typeof policyObj !== 'object' || Array.isArray(policyObj)) {
    fail('approval_policy_mismatch: approval_policy must be a JSON object.');
  }
  if (policyObj.schema_version !== 'rtz-approval-policy-v1') {
    fail(`approval_policy_mismatch: invalid schema_version "${policyObj.schema_version}".`);
  }
  if (
    policyObj.governance_mode !== undefined &&
    (typeof policyObj.governance_mode !== 'string' ||
      !ALLOWED_GOVERNANCE_MODES.has(policyObj.governance_mode))
  ) {
    fail(`approval_policy_mismatch: invalid governance_mode ${JSON.stringify(policyObj.governance_mode)}.`);
  }
  if (
    policyObj.target_governance_mode !== undefined &&
    policyObj.target_governance_mode !== 'established_decentralised'
  ) {
    fail(
      `approval_policy_mismatch: invalid target_governance_mode ${JSON.stringify(policyObj.target_governance_mode)}.`,
    );
  }
  const ops = policyObj.operations;
  if (!ops || typeof ops !== 'object' || Array.isArray(ops)) {
    fail('approval_policy_mismatch: missing operations map.');
  }
  const launch = ops.static_website_launch;
  if (!launch || typeof launch !== 'object' || !ALLOWED_POLICY_MODES.has(launch.policy_mode)) {
    fail('approval_policy_mismatch: invalid operations.static_website_launch.policy_mode.');
  }
  for (const opName of PROTECTED_HUMAN_OPS) {
    const spec = ops[opName];
    if (!spec || spec.human_approval !== 'required' || spec.cannot_be_automated !== true) {
      fail(`approval_policy_mismatch: protected op "${opName}" must require human approval and cannot_be_automated=true.`);
    }
  }
  const polMode = launch.policy_mode;
  const polRank = POLICY_STRICTNESS_RANK.get(polMode) ?? 99;
  if (decMode !== regMode) {
    fail(`approval_policy_mismatch: decision (${decMode}) != registry (${regMode}).`);
  }
  if (strictExactMode) {
    if (decMode !== polMode) fail(`approval_policy_mismatch: decision (${decMode}) != policy (${polMode}).`);
    if (regMode !== polMode) fail(`approval_policy_mismatch: registry (${regMode}) != policy (${polMode}).`);
  } else {
    if ((POLICY_STRICTNESS_RANK.get(decMode) ?? 0) < polRank) {
      fail(`approval_policy_mismatch: decision (${decMode}) weaker than policy (${polMode}).`);
    }
    if ((POLICY_STRICTNESS_RANK.get(regMode) ?? 0) < polRank) {
      fail(`approval_policy_mismatch: registry (${regMode}) weaker than policy (${polMode}).`);
    }
  }
  if (stage === 'stage_2_competitive_race') {
    if (decMode !== 'bootstrap_founder_only' || regMode !== 'bootstrap_founder_only') {
      fail(`approval_policy_mismatch: stage_2_competitive_race bootstrap requires bootstrap_founder_only (got dec=${decMode}, reg=${regMode}).`);
    }
    return;
  }
  if (stage !== 'stage_0_static_website' && (decMode === 'bootstrap_founder_only' || regMode === 'bootstrap_founder_only')) {
    fail(`approval_policy_mismatch: bootstrap_founder_only_forbidden_for_stage:${stage}`);
  }
}

/**
 * Verifies every open race in snapshot.open_races passes licence provenance clearance.
 * Any cited registry_references entry with excluded_pending_legal_review (or non-cleared
 * hold such as external "gm") ALWAYS fails closed even if listed in
 * clean_room_self_contained_specs. Clean-room self-contained specs are allowed only when
 * production_clearance === 'cleared_clean_room_apache2', code_imported === false,
 * test_data_imported === false, and spec_version matches.
 */
export function checkOpenRacesLicenceClearance(openRaces, licenceProvenancePath) {
  if (!Array.isArray(openRaces) || openRaces.length === 0) {
    return { ok: true, open_race_ids: [] };
  }
  const openEntries = [];
  for (const item of openRaces) {
    if (typeof item === 'string' && item.trim()) {
      openEntries.push({ id: item.trim(), spec_version: null });
    } else if (item && typeof item === 'object' && !Array.isArray(item)) {
      const rid = item.race_id || item.family_id || item.id;
      if (typeof rid !== 'string' || !rid.trim()) {
        fail('uncleared_licence_in_open_races:unparseable_open_race_entry');
      }
      const sv = Number.isSafeInteger(item.spec_version) && item.spec_version >= 1 ? item.spec_version : null;
      openEntries.push({ id: rid.trim(), spec_version: sv });
    } else {
      fail('uncleared_licence_in_open_races:unparseable_open_race_entry');
    }
  }
  const openIds = new Set(openEntries.map((e) => e.id));
  if (!licenceProvenancePath || !existsSync(licenceProvenancePath)) {
    fail(`uncleared_licence_in_open_races:${JSON.stringify([...openIds].sort())}`);
  }
  const prov = parseJsonStrict(readFileSync(licenceProvenancePath), 'licence_provenance', MAX_API_JSON_BYTES, 32);
  const refs = prov && typeof prov.registry_references === 'object' && !Array.isArray(prov.registry_references)
    ? prov.registry_references
    : {};

  const excludedFams = new Set();
  const nonClearedFams = new Set();
  const clearedByRefFams = new Set();
  for (const ref of Object.values(refs)) {
    if (!ref || typeof ref !== 'object') continue;
    const cited = Array.isArray(ref.cited_by_families) ? ref.cited_by_families : [];
    const clearance = typeof ref.production_clearance === 'string' ? ref.production_clearance : '';
    for (const fid of cited) {
      if (typeof fid !== 'string' || !openIds.has(fid)) continue;
      if (clearance === 'excluded_pending_legal_review' || clearance.includes('excluded') || clearance.includes('hold')) {
        excludedFams.add(fid);
      } else if (clearance === 'cleared') {
        clearedByRefFams.add(fid);
      } else {
        nonClearedFams.add(fid);
      }
    }
  }

  const rawCleanRoom = prov && prov.clean_room_self_contained_specs;
  const cleanRoomList = [];
  if (Array.isArray(rawCleanRoom)) {
    for (const entry of rawCleanRoom) {
      if (entry && typeof entry === 'object' && !Array.isArray(entry)) cleanRoomList.push(entry);
    }
  } else if (rawCleanRoom && typeof rawCleanRoom === 'object') {
    for (const [key, val] of Object.entries(rawCleanRoom)) {
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        cleanRoomList.push({ race_id: val.race_id ?? key, ...val });
      }
    }
  }

  const badIds = new Set();
  for (const oe of openEntries) {
    if (excludedFams.has(oe.id)) {
      badIds.add(oe.id);
      continue;
    }
    const allRefsCleared = clearedByRefFams.has(oe.id) && !nonClearedFams.has(oe.id);
    if (allRefsCleared) continue;
    const matchedCleanRoom = cleanRoomList.some((cr) => {
      const crId = cr.race_id || cr.family_id || cr.id;
      if (crId !== oe.id) return false;
      if (cr.production_clearance !== 'cleared_clean_room_apache2') return false;
      if (cr.licence !== undefined && cr.licence !== 'Apache-2.0') return false;
      if (cr.gm_reciprocity_hold === true) return false;
      if (cr.code_imported !== false || cr.test_data_imported !== false) return false;
      if (
        !Number.isSafeInteger(oe.spec_version) ||
        !Number.isSafeInteger(cr.spec_version) ||
        cr.spec_version !== oe.spec_version
      ) {
        return false;
      }
      return true;
    });
    if (!matchedCleanRoom) badIds.add(oe.id);
  }
  if (badIds.size > 0) {
    fail(`uncleared_licence_in_open_races:${JSON.stringify([...badIds].sort())}`);
  }
  return { ok: true, open_race_ids: [...openIds].sort() };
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
 *   reviewerRegistryPath: string,
 *   reviewerRegistrySource?: string,
 *   currentGovernanceRegistryPath?: string | null,
 *   approvalPolicyPath?: string | null,
 *   licenceProvenancePath?: string | null,
 *   siteSha: string,
 *   dispatcher: string,
 *   dispatcherUserId?: number | null,
 *   expectedArtifactTarSha256?: string | null,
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
  reviewerRegistryPath,
  reviewerRegistrySource = 'trusted_eng_repo',
  currentGovernanceRegistryPath = null,
  approvalPolicyPath = null,
  licenceProvenancePath = null,
  siteSha,
  dispatcher,
  dispatcherUserId = null,
  expectedArtifactTarSha256 = null,
  pagesTarSha = null,
  nowIso = null,
}) {
  if (reviewerRegistrySource === 'evidence_pr') {
    fail('evidence_pr_untrusted_source: reviewer registry must not come from the evidence/approval PR.');
  }
  if (!ALLOWED_REGISTRY_SOURCES.has(reviewerRegistrySource)) {
    fail(`Invalid --reviewer-registry-source: ${JSON.stringify(reviewerRegistrySource)}`);
  }
  if (typeof reviewerRegistryPath !== 'string' || reviewerRegistryPath.length === 0) {
    fail('missing_reviewer_registry: --reviewer-registry is mandatory.');
  }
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
  assertRegularFile(reviewerRegistryPath, 'reviewerRegistry');

  const registryBytes = readFileSync(reviewerRegistryPath);
  const actualRegistrySha = sha256Hex(registryBytes);
  const registryObj = parseJsonStrict(registryBytes, 'reviewer_registry', MAX_DECISION_BYTES, 24);
  const { policy: regPolicy, byUserId: regByUserId } = validateReviewerRegistryStrict(registryObj, nowMs);

  let currentGovObj = null;
  if (currentGovernanceRegistryPath !== null) {
    assertRegularFile(currentGovernanceRegistryPath, 'currentGovernanceRegistry');
    currentGovObj = parseJsonStrict(
      readFileSync(currentGovernanceRegistryPath),
      'current_governance_registry',
      MAX_DECISION_BYTES,
      24,
    );
  }

  let approvalPolicyObj = null;
  let strictExactPolicy = false;
  if (approvalPolicyPath !== null) {
    assertRegularFile(approvalPolicyPath, 'approvalPolicy');
    approvalPolicyObj = parseJsonStrict(
      readFileSync(approvalPolicyPath),
      'approval_policy',
      MAX_DECISION_BYTES,
      24,
    );
    strictExactPolicy = true;
  } else {
    const scriptDir = path.dirname(fileURLToPath(import.meta.url));
    const defaultPolicy = path.resolve(scriptDir, '..', '..', 'race-to-zero-engine', 'security', 'approval_policy.json');
    if (existsSync(defaultPolicy)) {
      approvalPolicyObj = parseJsonStrict(readFileSync(defaultPolicy), 'approval_policy', MAX_DECISION_BYTES, 24);
    }
  }

  const decision = parseJsonStrict(readFileSync(decisionPath), 'decision', MAX_DECISION_BYTES, 32);
  const pr = parseJsonStrict(readFileSync(prPath), 'pr', MAX_API_JSON_BYTES, 64);
  const reviews = parseJsonStrict(readFileSync(reviewsPath), 'reviews', MAX_API_JSON_BYTES, 64);
  const snapshotBytes = readFileSync(snapshotPath);
  const snapshot = parseJsonStrict(snapshotBytes, 'snapshot', MAX_API_JSON_BYTES, 48);
  const manifestBytes = readFileSync(manifestPath);
  const manifestObj = parseJsonStrict(manifestBytes, 'manifest', MAX_API_JSON_BYTES, 16);
  parseManifestObject(manifestObj, 'manifest');
  const artifactEvidenceBytes = readFileSync(artifactEvidencePath);
  const artifactEvidence = parseJsonStrict(
    artifactEvidenceBytes,
    'artifact_evidence',
    MAX_DECISION_BYTES,
    32,
  );
  const testEvidenceBytes = readFileSync(testEvidencePath);
  const testEvidence = parseJsonStrict(
    testEvidenceBytes,
    'test_evidence',
    MAX_DECISION_BYTES,
    32,
  );

  // 1. Validate detached rtz-release-decision-v1 (strict schema parity, candidate commit A).
  assertObjectShape(decision, DECISION_REQUIRED_KEYS, DECISION_ALLOWED_KEYS, 'decision');
  if (decision.notes !== undefined && (typeof decision.notes !== 'string' || decision.notes.length > 500)) {
    fail('decision.notes must be a string of at most 500 characters.');
  }
  if (decision.schema_version !== 'rtz-release-decision-v1') {
    fail(`decision.schema_version must be "rtz-release-decision-v1".`);
  }
  if (decision.detached !== true) {
    fail('decision_must_be_detached: decision.detached must be strictly true.');
  }
  if (!ALLOWED_POLICY_MODES.has(decision.policy_mode)) {
    fail(`invalid decision.policy_mode: ${JSON.stringify(decision.policy_mode)}.`);
  }
  if (
    decision.governance_mode !== undefined &&
    (typeof decision.governance_mode !== 'string' ||
      !ALLOWED_GOVERNANCE_MODES.has(decision.governance_mode))
  ) {
    fail(`invalid decision.governance_mode: ${JSON.stringify(decision.governance_mode)}.`);
  }
  const effectiveGovernanceMode =
    registryObj.governance_mode ??
    (approvalPolicyObj && typeof approvalPolicyObj.governance_mode === 'string'
      ? approvalPolicyObj.governance_mode
      : null);
  if (
    decision.governance_mode !== undefined &&
    effectiveGovernanceMode !== null &&
    decision.governance_mode !== effectiveGovernanceMode
  ) {
    fail(
      `governance_mode_mismatch: decision (${decision.governance_mode}) != registry (${effectiveGovernanceMode}).`,
    );
  }
  if (
    registryObj.governance_mode !== undefined &&
    approvalPolicyObj &&
    approvalPolicyObj.governance_mode !== undefined &&
    registryObj.governance_mode !== approvalPolicyObj.governance_mode
  ) {
    fail(
      `governance_mode_mismatch: registry (${registryObj.governance_mode}) != policy (${approvalPolicyObj.governance_mode}).`,
    );
  }
  const authMode = decision.authorization_mode ?? 'pr_review_approval';
  if (typeof authMode !== 'string' || !ALLOWED_AUTH_MODES.has(authMode)) {
    fail(`invalid_authorization_mode:${JSON.stringify(authMode)}`);
  }
  if (authMode === 'sole_founder_dispatch_and_commit' && decision.policy_mode !== 'bootstrap_founder_only') {
    fail('sole_founder_mode_only_allowed_in_bootstrap_founder_only');
  }
  const isStage2Bootstrap =
    decision.stage === 'stage_2_competitive_race' &&
    effectiveGovernanceMode === 'bootstrap_founder_governed' &&
    decision.policy_mode === 'bootstrap_founder_only' &&
    authMode === 'sole_founder_dispatch_and_commit';
  if (decision.policy_mode === 'bootstrap_founder_only' && decision.stage !== 'stage_0_static_website' && !isStage2Bootstrap) {
    fail(`bootstrap_founder_only_forbidden_for_stage:${decision.stage}`);
  }
  if (decision.stage !== 'stage_0_static_website' && !isStage2Bootstrap) {
    fail(`decision.stage must be "stage_0_static_website" (got ${JSON.stringify(decision.stage)}).`);
  }
  if (decision.policy_mode !== regPolicy.stage_0_policy_mode) {
    fail(
      `policy_mode_mismatch: decision (${decision.policy_mode}) != registry (${regPolicy.stage_0_policy_mode}).`,
    );
  }
  if (approvalPolicyObj !== null) {
    validateApprovalPolicyConsistent(
      approvalPolicyObj,
      regPolicy.stage_0_policy_mode,
      decision.policy_mode,
      decision.stage,
      strictExactPolicy,
    );
  }
  if (isStage2Bootstrap) {
    if (decision.intake_status !== 'open') {
      fail(`stage_2_requires_open_intake: decision.intake_status must be "open" (got ${JSON.stringify(decision.intake_status)}).`);
    }
  } else {
    if (decision.policy_mode === 'bootstrap_founder_only' && decision.intake_status !== 'paused') {
      fail('bootstrap_founder_only_requires_paused_intake');
    }
    if (decision.intake_status !== 'paused') {
      fail(`stage_0_requires_paused_intake: decision.intake_status must be "paused" (got ${JSON.stringify(decision.intake_status)}).`);
    }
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
    'reviewer_registry_sha256',
    'test_evidence_sha256',
  ]) {
    if (typeof decision[digestField] !== 'string' || !SHA64_RE.test(decision[digestField])) {
      fail(`decision.${digestField} must be a 64-char lowercase hex SHA-256.`);
    }
  }
  if (actualRegistrySha !== decision.reviewer_registry_sha256) {
    fail(
      `reviewer_registry_sha256_mismatch (actual ${actualRegistrySha} != decision ${decision.reviewer_registry_sha256}).`,
    );
  }

  const createdMs = parseUtcIso(decision.created_utc, 'decision.created_utc');
  const expiresMs = parseUtcIso(decision.expires_utc, 'decision.expires_utc');
  if (createdMs > expiresMs) fail('decision.created_utc must be <= decision.expires_utc.');
  if (nowMs < createdMs) fail(`decision is not yet valid (now < created_utc ${decision.created_utc}).`);
  if (nowMs > expiresMs) fail(`decision expired at ${decision.expires_utc}.`);

  if (currentGovObj !== null) {
    try {
      validateReviewerRegistryStrict(currentGovObj, nowMs);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('expired')) fail(`current_governance_registry_expired: ${msg}`);
      if (msg.includes('not yet valid')) fail(`current_governance_registry_not_yet_valid: ${msg}`);
      fail(`current_governance_${msg}`);
    }
    const statusByKey = new Map();
    for (const entry of currentGovObj.reviewers) {
      const login = String(entry.github_login ?? '');
      const key = `${login.toLowerCase()}:${entry.github_user_id}`;
      if (entry.status !== 'active' || entry.revoked_utc !== null) {
        statusByKey.set(key, 'revoked');
        continue;
      }
      if (entry.expires_utc !== null && entry.expires_utc !== undefined) {
        const expMs = parseUtcIso(entry.expires_utc, 'current_governance.expires_utc');
        if (nowMs >= expMs) {
          statusByKey.set(key, 'expired');
          continue;
        }
      }
      statusByKey.set(key, 'active');
    }
    const targets = [];
    if (Array.isArray(decision.authorized_human_reviewers)) {
      for (const auth of decision.authorized_human_reviewers) {
        if (auth && Number.isSafeInteger(auth.github_user_id)) {
          targets.push([String(auth.github_login ?? ''), auth.github_user_id]);
        }
      }
    }
    if (Array.isArray(reviews)) {
      for (const rev of reviews) {
        if (!rev || String(rev.state ?? '').toUpperCase() !== 'APPROVED') continue;
        const user = rev.user && typeof rev.user === 'object' ? rev.user : {};
        if (Number.isSafeInteger(user.id)) {
          targets.push([String(user.login ?? ''), user.id]);
        }
      }
    }
    if (authMode === 'sole_founder_dispatch_and_commit' && pr && typeof pr === 'object' && pr.user && Number.isSafeInteger(pr.user.id)) {
      targets.push([String(pr.user.login ?? ''), pr.user.id]);
    }
    const seenTargets = new Set();
    for (const [login, uid] of targets) {
      const tkey = `${login.toLowerCase()}:${uid}`;
      if (seenTargets.has(tkey)) continue;
      seenTargets.add(tkey);
      const st = statusByKey.get(tkey);
      if (!st) fail(`reviewer_missing_in_current_governance:${login}`);
      if (st === 'revoked') fail(`reviewer_revoked_in_current_governance:${login}`);
      if (st === 'expired') fail(`reviewer_expired_in_current_governance:${login}`);
    }
  }

  // 2. Validate snapshot.json state and raw-byte SHA-256 binding.
  const snapshotSha256 = sha256Hex(snapshotBytes);
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) {
    fail('snapshot must be a JSON object.');
  }
  if (snapshot.schema_version !== 'rtz-snapshot-v1') {
    fail(`snapshot.schema_version must be "rtz-snapshot-v1" (got ${JSON.stringify(snapshot.schema_version)}).`);
  }
  if (snapshot.fixture_mode !== 'production') {
    fail(`snapshot.fixture_mode must be "production".`);
  }
  if (isStage2Bootstrap) {
    if (snapshot.intake_paused !== false) {
      fail('stage_2_requires_open_intake: snapshot.intake_paused must be false.');
    }
    if (!Array.isArray(snapshot.open_races) || snapshot.open_races.length === 0) {
      fail('stage_2_requires_open_races: snapshot.open_races must be non-empty.');
    }
    const scriptDir = path.dirname(fileURLToPath(import.meta.url));
    const candidateProv =
      licenceProvenancePath ??
      path.resolve(scriptDir, '..', '..', 'race-to-zero-engine', 'challenges', 'provenance', 'licence_provenance.json');
    checkOpenRacesLicenceClearance(snapshot.open_races, candidateProv);
  } else {
    if (snapshot.intake_paused !== true) {
      fail('stage_0_requires_paused_intake: snapshot.intake_paused must be true.');
    }
    if (!Array.isArray(snapshot.open_races) || snapshot.open_races.length !== 0) {
      if (decision.policy_mode === 'bootstrap_founder_only') {
        fail('bootstrap_founder_only_requires_no_open_races');
      }
      if (Array.isArray(snapshot.open_races) && snapshot.open_races.length > 0) {
        const scriptDir = path.dirname(fileURLToPath(import.meta.url));
        const candidateProv =
          licenceProvenancePath ??
          path.resolve(scriptDir, '..', '..', 'race-to-zero-engine', 'challenges', 'provenance', 'licence_provenance.json');
        checkOpenRacesLicenceClearance(snapshot.open_races, candidateProv);
      }
      fail('snapshot.open_races must be empty under stage_0_static_website.');
    }
  }
  if (snapshotSha256 !== decision.snapshot_sha256) {
    fail(`snapshot SHA-256 mismatch (actual ${snapshotSha256} != decision ${decision.snapshot_sha256}).`);
  }

  // 3. Validate pure rtz-dist-manifest-v1 raw-byte SHA-256 binding.
  const distManifestSha256 = sha256Hex(manifestBytes);
  if (distManifestSha256 !== decision.dist_manifest_sha256) {
    fail(`dist_manifest SHA-256 mismatch (actual ${distManifestSha256} != decision ${decision.dist_manifest_sha256}).`);
  }

  // 4. Validate artifact.tar SHA-256 binding when passed.
  if (pagesTarSha !== null && pagesTarSha !== decision.artifact_tar_sha256) {
    fail(`artifact_tar_sha256_mismatch (actual ${pagesTarSha} != decision ${decision.artifact_tar_sha256}).`);
  }

  // 5. Validate rtz-artifact-evidence-v1 + cross_repo_provenance (P1 #4).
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
    fail('artifact_evidence.site_repo_commit_sha mismatch with candidate commit A.');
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
    fail(`untrusted_candidate_workflow: expected "${TRUSTED_CANDIDATE_WORKFLOW}".`);
  }
  if (
    typeof artifactEvidence.candidate_repository !== 'string' ||
    artifactEvidence.candidate_repository.toLowerCase() !== decision.release_pr_repo.toLowerCase()
  ) {
    fail(`untrusted_candidate_repository: "${artifactEvidence.candidate_repository}".`);
  }
  if (artifactEvidence.deterministic_tar !== true) {
    fail('artifact_evidence.deterministic_tar must be true.');
  }
  parseUtcIso(artifactEvidence.created_utc, 'artifact_evidence.created_utc');

  const crp = artifactEvidence.cross_repo_provenance;
  assertObjectShape(
    crp,
    CROSS_REPO_PROV_REQUIRED_KEYS,
    CROSS_REPO_PROV_ALLOWED_KEYS,
    'artifact_evidence.cross_repo_provenance',
  );
  if (typeof crp.eng_repo === 'string' && FORBIDDEN_ENG_REPOS.has(crp.eng_repo)) {
    fail(`cross_repo_provenance_eng_repo_mismatch: "${crp.eng_repo}" is the public flagship/PR repo, not trusted engine "${TRUSTED_ENG_REPO}".`);
  }
  if (crp.eng_repo !== TRUSTED_ENG_REPO) {
    fail(`cross_repo_provenance_eng_repo_mismatch: expected "${TRUSTED_ENG_REPO}".`);
  }
  if (crp.eng_repo_id !== undefined) {
    if (FORBIDDEN_ENG_REPO_IDS.has(crp.eng_repo_id)) {
      fail(`cross_repo_provenance_eng_repo_id_mismatch: ${crp.eng_repo_id} belongs to flagship/PR repo, not engine ${TRUSTED_ENG_REPO_ID}.`);
    }
    if (crp.eng_repo_id !== TRUSTED_ENG_REPO_ID) {
      fail(`cross_repo_provenance_eng_repo_id_mismatch: expected ${TRUSTED_ENG_REPO_ID}, got ${JSON.stringify(crp.eng_repo_id)}.`);
    }
  }
  if (crp.eng_repo_commit_sha !== decision.eng_repo_commit_sha) {
    fail('cross_repo_provenance_eng_sha_mismatch: does not match decision.eng_repo_commit_sha.');
  }
  for (const field of [
    'snapshot_manifest_sha256',
    'expansion_catalogue_sha256',
    'contracts_sha256',
    'reviewer_registry_sha256',
  ]) {
    if (typeof crp[field] !== 'string' || !SHA64_RE.test(crp[field])) {
      fail(`cross_repo_provenance.${field} must be 64-char lowercase hex.`);
    }
  }
  if (crp.reviewer_registry_sha256 !== actualRegistrySha) {
    fail(
      `cross_repo_provenance_reviewer_registry_sha256_mismatch (${crp.reviewer_registry_sha256} != ${actualRegistrySha}).`,
    );
  }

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
    assertObjectShape(att, ATTESTATION_REQUIRED_KEYS, ATTESTATION_ALLOWED_KEYS, `artifact_evidence.attestations[${idx}]`);
    if (!REQUIRED_ATTESTATION_SUBJECTS.has(att.subject_name)) {
      fail(`artifact_evidence.attestations[${idx}].subject_name invalid.`);
    }
    if (typeof att.subject_digest_sha256 !== 'string' || !SHA64_RE.test(att.subject_digest_sha256)) {
      fail(`artifact_evidence.attestations[${idx}].subject_digest_sha256 must be 64-hex.`);
    }
    if (typeof att.bundle_sha256 !== 'string' || !SHA64_RE.test(att.bundle_sha256)) {
      fail(`artifact_evidence.attestations[${idx}].bundle_sha256 must be 64-hex.`);
    }
    if (att.predicate_type !== SLSA_PROVENANCE_V1_TYPE) {
      fail(`artifact_evidence.attestations[${idx}].predicate_type must be "${SLSA_PROVENANCE_V1_TYPE}".`);
    }
    if (typeof att.workflow_ref !== 'string' || !att.workflow_ref.toLowerCase().startsWith(expectedWfRefPrefix)) {
      fail(`untrusted_candidate_workflow: attestation[${idx}].workflow_ref "${att.workflow_ref}".`);
    }
    if (att.commit_sha !== siteSha) {
      fail(`artifact_evidence.attestations[${idx}].commit_sha mismatch with candidate commit A.`);
    }
    if (att.run_id !== decision.candidate_run_id) {
      fail(`candidate_run_id_mismatch: artifact_evidence.attestations[${idx}].run_id mismatch.`);
    }
    if (typeof att.verified_by !== 'string' || att.verified_by.trim().length < 1 || att.verified_by.length > 200) {
      fail(`artifact_evidence.attestations[${idx}].verified_by invalid.`);
    }
    if (att.subject_digest_sha256 !== expectedSubjectDigests.get(att.subject_name)) {
      fail(`artifact_evidence.attestations[${idx}] digest mismatch for ${att.subject_name}.`);
    }
    coveredSubjects.add(att.subject_name);
  }
  for (const subj of REQUIRED_ATTESTATION_SUBJECTS) {
    if (!coveredSubjects.has(subj)) fail(`artifact_evidence.attestations missing subject "${subj}".`);
  }
  const artifactEvidenceSha256 = sha256Hex(artifactEvidenceBytes);
  if (artifactEvidenceSha256 !== decision.artifact_evidence_sha256) {
    fail(`artifact_evidence SHA-256 mismatch.`);
  }

  // 6. Validate rtz-test-evidence-v1 (forbids self-declared checks; requires all 6 Stage 0 checks).
  assertObjectShape(testEvidence, TEST_EVIDENCE_REQUIRED_KEYS, TEST_EVIDENCE_ALLOWED_KEYS, 'test_evidence');
  if (testEvidence.schema_version !== 'rtz-test-evidence-v1') {
    fail('test_evidence.schema_version must be "rtz-test-evidence-v1".');
  }
  if (testEvidence.eng_repo_commit_sha !== decision.eng_repo_commit_sha) {
    fail('test_evidence.eng_repo_commit_sha mismatch with decision.');
  }
  if (testEvidence.site_repo_commit_sha !== siteSha) {
    fail('test_evidence.site_repo_commit_sha mismatch with candidate commit A.');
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
    fail('test_evidence.ai_security_review_status invalid.');
  }
  if (testEvidence.autonomous_production_promotion_allowed !== false) {
    fail('test_evidence.autonomous_production_promotion_allowed must be strictly false.');
  }
  if (!Array.isArray(testEvidence.findings)) fail('test_evidence.findings must be an array.');
  for (let idx = 0; idx < testEvidence.findings.length; idx += 1) {
    const f = testEvidence.findings[idx];
    assertObjectShape(f, FINDING_REQUIRED_KEYS, FINDING_ALLOWED_KEYS, `test_evidence.findings[${idx}]`);
    if (typeof f.id !== 'string' || f.id.length < 1 || f.id.length > 64) fail(`findings[${idx}].id invalid.`);
    if (!FINDING_SEVERITIES.has(f.severity)) fail(`findings[${idx}].severity invalid.`);
    if (typeof f.resolved !== 'boolean') fail(`findings[${idx}].resolved must be boolean.`);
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
    if (typeof checkVal !== 'boolean') fail(`test_evidence.checks["${checkKey}"] must be boolean.`);
  }
  for (const reqCheck of STAGE_0_REQUIRED_TEST_CHECKS) {
    if (testEvidence.checks[reqCheck] !== true) {
      fail(`mandatory_stage0_test_check_failed_or_missing:${reqCheck}`);
    }
  }
  const testEvidenceSha256 = sha256Hex(testEvidenceBytes);
  if (testEvidenceSha256 !== decision.test_evidence_sha256) {
    fail(`test_evidence SHA-256 mismatch.`);
  }

  // 7. P0 #1 — Two-commit separation: candidate A vs approval PR HEAD B (B !== A).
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
      fail(`pr.base.repo.full_name (${prBaseRepoFullName}) != decision.release_pr_repo.`);
    }
  }
  const approvalShaB = pr.head?.sha;
  if (typeof approvalShaB !== 'string' || !SHA40_RE.test(approvalShaB)) {
    fail(`invalid_approval_pr_head_sha: ${JSON.stringify(approvalShaB)}`);
  }
  if (approvalShaB === siteSha) {
    fail(`circular_pr_head_equals_candidate_a: approval PR HEAD B (${approvalShaB}) must differ from candidate commit A (${siteSha}).`);
  }
  const prAuthorId = pr.user?.id;
  if (!Number.isSafeInteger(prAuthorId) || prAuthorId < 1) {
    fail('pr.user.id must be a positive integer.');
  }

  // 8. P0 #2 — Validate decision.authorized_human_reviewers strictly against trusted registry.
  const minAuthReviewers = decision.policy_mode === 'bootstrap_founder_only' ? 1 : 2;
  if (
    !Array.isArray(decision.authorized_human_reviewers) ||
    decision.authorized_human_reviewers.length < minAuthReviewers
  ) {
    fail(
      minAuthReviewers === 1
        ? 'insufficient_authorized_human_reviewers_min_1'
        : 'decision.authorized_human_reviewers must contain at least 2 distinct human reviewers.',
    );
  }
  const authorizedByUserId = new Map();
  const seenDecisionTuples = new Set();
  for (let idx = 0; idx < decision.authorized_human_reviewers.length; idx += 1) {
    const rev = decision.authorized_human_reviewers[idx];
    assertObjectShape(rev, REVIEWER_REQUIRED_KEYS, REVIEWER_ALLOWED_KEYS, `decision.authorized_human_reviewers[${idx}]`);
    if (!isValidHumanLogin(rev.github_login)) {
      fail(`decision.authorized_human_reviewers[${idx}].github_login invalid or bot/AI.`);
    }
    if (!Number.isSafeInteger(rev.github_user_id) || rev.github_user_id < 1) {
      fail(`decision.authorized_human_reviewers[${idx}].github_user_id invalid.`);
    }
    if (typeof rev.org_id !== 'string' || rev.org_id.trim().length < 1 || rev.org_id.length > 128) {
      fail(`decision.authorized_human_reviewers[${idx}].org_id invalid.`);
    }
    const tupleKey = `${rev.github_login.toLowerCase()}:${rev.github_user_id}:${rev.org_id.trim().toLowerCase()}`;
    if (seenDecisionTuples.has(tupleKey)) {
      fail(`duplicate decision.authorized_human_reviewers entry at index ${idx}.`);
    }
    seenDecisionTuples.add(tupleKey);

    const regEntry = regByUserId.get(rev.github_user_id);
    if (!regEntry) fail(`unregistered_reviewer_in_registry:${rev.github_login}`);
    if (regEntry.github_login.toLowerCase() !== rev.github_login.toLowerCase()) {
      fail(`reviewer_login_mismatch_with_registry:${rev.github_login}`);
    }
    if (regEntry.org_id.toLowerCase() !== rev.org_id.trim().toLowerCase()) {
      fail(`reviewer_org_mismatch_with_registry:${rev.github_login}`);
    }
    if (regEntry.status === 'revoked' || regEntry.revoked_utc !== null) {
      fail(`reviewer_revoked_in_registry:${rev.github_login}`);
    }
    if (regEntry.status !== 'active') {
      fail(`reviewer_not_active_in_registry:${rev.github_login}`);
    }
    if (regEntry.expires_utc !== null) {
      const revExpMs = parseUtcIso(regEntry.expires_utc, `reviewer_expires_utc:${rev.github_login}`);
      if (nowMs >= revExpMs) fail(`reviewer_expired_in_registry:${rev.github_login}`);
    }
    // Roles, org_id, and operator_id are read exclusively from the trusted registry!
    authorizedByUserId.set(regEntry.github_user_id, regEntry);
  }

  // 9. P0 #1 + P0 #3 — Evaluate latest substantive GitHub reviews strictly on approval PR HEAD B.
  if (!Array.isArray(reviews)) fail('reviews must be a JSON array.');
  const latestByUserOnB = new Map();
  const rejectionReasons = [];

  for (let idx = 0; idx < reviews.length; idx += 1) {
    const r = reviews[idx];
    if (!r || typeof r !== 'object' || Array.isArray(r)) continue;
    const state = typeof r.state === 'string' ? r.state.toUpperCase() : '';
    if (state === 'COMMENTED' || state === 'PENDING') continue;

    if (r.commit_id !== approvalShaB) {
      if (state === 'APPROVED') {
        rejectionReasons.push(`stale_commit_id:${r.commit_id}`);
      }
      continue;
    }

    const user = r.user;
    if (!user || typeof user !== 'object' || !Number.isSafeInteger(user.id) || user.id < 1) {
      if (state === 'APPROVED') rejectionReasons.push(`review[${idx}]:missing_user`);
      continue;
    }

    const submittedMs =
      typeof r.submitted_at === 'string' && UTC_ISO_RE.test(r.submitted_at)
        ? Date.parse(r.submitted_at)
        : idx;

    const prev = latestByUserOnB.get(user.id);
    if (!prev || submittedMs >= prev.submittedMs) {
      latestByUserOnB.set(user.id, { review: r, state, submittedMs, idx });
    }
  }

  const qualifying = [];
  const seenUsers = new Set();
  const seenOps = new Set();
  const seenOrgs = new Set();
  const dispatcherLower = dispatcher.toLowerCase();

  for (const entry of latestByUserOnB.values()) {
    const { review, state, idx } = entry;
    const user = review.user;
    if (state !== 'APPROVED') {
      rejectionReasons.push(`revoked_by_latest_review:${state}`);
      continue;
    }
    if (user.type !== 'User') {
      rejectionReasons.push(`non_user_reviewer_type:${user.type}`);
      continue;
    }
    if (!isValidHumanLogin(user.login)) {
      rejectionReasons.push(`bot_or_ai_login:${user.login}`);
      continue;
    }
    if (user.id === prAuthorId) {
      rejectionReasons.push(`pr_author_self_approval:${user.login}`);
      continue;
    }
    if (user.login.toLowerCase() === dispatcherLower && decision.policy_mode !== 'bootstrap_founder_only') {
      rejectionReasons.push(`dispatcher_self_approval:${user.login}`);
      continue;
    }
    const regEntry = authorizedByUserId.get(user.id);
    if (!regEntry) {
      rejectionReasons.push(`unauthorised_reviewer:${user.login}`);
      continue;
    }
    if (regEntry.github_login.toLowerCase() !== user.login.toLowerCase()) {
      rejectionReasons.push(`reviewer_login_spoof:${user.login}`);
      continue;
    }
    const opNorm = regEntry.operator_id.toLowerCase();
    const orgNorm = regEntry.org_id.toLowerCase();
    if (seenUsers.has(regEntry.github_user_id) || seenOps.has(opNorm) || seenOrgs.has(orgNorm)) {
      rejectionReasons.push(`duplicate_user_operator_or_org:${regEntry.github_login}`);
      continue;
    }
    seenUsers.add(regEntry.github_user_id);
    seenOps.add(opNorm);
    seenOrgs.add(orgNorm);
    qualifying.push({
      github_login: regEntry.github_login,
      github_user_id: regEntry.github_user_id,
      org_id: regEntry.org_id,
      operator_id: regEntry.operator_id,
      roles: [...regEntry.roles],
      commit_id: review.commit_id,
    });
  }

  // P0 #3 — Explicit role enforcement (NOT raw reviewer count!).
  // Cleanly separate all 5+1 evidence fields — founder approval NEVER sets
  // independent_human_security_approval_verified or increments independent_human_security_approvals!
  let founderAuthorizationVerified = false;
  let independentHumanSecurityApprovalVerified = false;
  let independentHumanSecurityApprovals = 0;
  let multiMaintainerQuorumVerified = false;

  if (decision.policy_mode === 'bootstrap_founder_only') {
    if (!isStage2Bootstrap) {
      if (decision.stage !== 'stage_0_static_website') {
        fail(`bootstrap_founder_only_forbidden_for_stage:${decision.stage}`);
      }
      if (decision.intake_status !== 'paused') {
        fail('bootstrap_founder_only_requires_paused_intake');
      }
      if (!Array.isArray(snapshot.open_races) || snapshot.open_races.length !== 0) {
        fail('bootstrap_founder_only_requires_no_open_races');
      }
    }
    if (authMode === 'sole_founder_dispatch_and_commit') {
      const prUserType = pr.user?.type;
      const prUserLogin = typeof pr.user?.login === 'string' ? pr.user.login : '';
      const founderEntry = authorizedByUserId.get(prAuthorId);
      if (
        prUserType !== 'User' ||
        !founderEntry ||
        founderEntry.github_login.toLowerCase() !== prUserLogin.toLowerCase() ||
        !founderEntry.roles.includes('founder')
      ) {
        fail('sole_founder_pr_author_must_be_active_founder');
      }
      if (!isValidHumanLogin(founderEntry.github_login)) {
        fail(`bot_or_ai_login:${founderEntry.github_login}`);
      }
      if (dispatcher.toLowerCase() !== founderEntry.github_login.toLowerCase()) {
        fail('sole_founder_dispatcher_login_mismatch');
      }
      if (
        !Number.isSafeInteger(dispatcherUserId) ||
        dispatcherUserId !== founderEntry.github_user_id
      ) {
        fail('sole_founder_dispatcher_user_id_mismatch');
      }
      if (
        typeof expectedArtifactTarSha256 !== 'string' ||
        !SHA64_RE.test(expectedArtifactTarSha256)
      ) {
        fail('missing_expected_artifact_tar_sha256');
      }
      if (expectedArtifactTarSha256 !== decision.artifact_tar_sha256) {
        fail('expected_artifact_tar_sha256_mismatch');
      }
      if (pagesTarSha !== null && expectedArtifactTarSha256 !== pagesTarSha) {
        fail('expected_artifact_tar_sha256_mismatch');
      }
      founderAuthorizationVerified = true;
      if (qualifying.length === 0) {
        qualifying.push({
          github_login: founderEntry.github_login,
          github_user_id: founderEntry.github_user_id,
          org_id: founderEntry.org_id,
          operator_id: founderEntry.operator_id,
          roles: [...founderEntry.roles],
          commit_id: approvalShaB,
          authorization_mode: 'sole_founder_dispatch_and_commit',
        });
      }
    } else {
      const founders = qualifying.filter((q) => q.roles.includes('founder'));
      if (founders.length < 1) {
        rejectionReasons.push('missing_required_role:founder');
        const detail = rejectionReasons.length > 0 ? ` Details: ${rejectionReasons.join('; ')}` : '';
        fail(`bootstrap_founder_only_not_satisfied.${detail}`);
      }
      founderAuthorizationVerified = true;
    }
    independentHumanSecurityApprovalVerified = false;
    independentHumanSecurityApprovals = 0;
    multiMaintainerQuorumVerified = false;
  } else if (decision.policy_mode === 'bootstrap_founder_plus_security') {
    const founders = qualifying.filter((q) => q.roles.includes('founder'));
    const secReviewers = qualifying.filter((q) => q.roles.includes('security_reviewer'));
    const hasDistinctPair = founders.some((f) =>
      secReviewers.some(
        (s) =>
          s.github_user_id !== f.github_user_id &&
          s.operator_id.toLowerCase() !== f.operator_id.toLowerCase() &&
          s.org_id.toLowerCase() !== f.org_id.toLowerCase(),
      ),
    );
    if (founders.length < 1) {
      rejectionReasons.push('missing_required_role:founder');
    }
    if (secReviewers.length < 1) {
      rejectionReasons.push('missing_required_role:security_reviewer');
    }
    if (!hasDistinctPair) {
      const detail = rejectionReasons.length > 0 ? ` Details: ${rejectionReasons.join('; ')}` : '';
      fail(`bootstrap_founder_plus_security_not_satisfied.${detail}`);
    }
    founderAuthorizationVerified = true;
    independentHumanSecurityApprovalVerified = true;
    independentHumanSecurityApprovals = secReviewers.length;
    multiMaintainerQuorumVerified = false;
  } else {
    const maintainers = qualifying.filter(
      (q) => q.roles.includes('security_reviewer') || q.roles.includes('release_maintainer'),
    );
    if (maintainers.length < regPolicy.min_distinct_orgs) {
      const detail = rejectionReasons.length > 0 ? ` Details: ${rejectionReasons.join('; ')}` : '';
      fail(
        `multi_maintainer_quorum_not_satisfied (found ${maintainers.length}/${regPolicy.min_distinct_orgs}).${detail}`,
      );
    }
    founderAuthorizationVerified = true;
    independentHumanSecurityApprovalVerified = maintainers.length >= 1;
    independentHumanSecurityApprovals = maintainers.length;
    multiMaintainerQuorumVerified = true;
  }

  return {
    ok: true,
    detached: true,
    policy_mode: decision.policy_mode,
    authorization_mode: authMode,
    stage: decision.stage,
    intake_status: decision.intake_status,
    founder_authorization_verified: founderAuthorizationVerified,
    independent_human_security_approval_verified: independentHumanSecurityApprovalVerified,
    independent_human_security_approvals: independentHumanSecurityApprovals,
    automated_verification_passed: true,
    ai_assisted_review_present: testEvidence.ai_security_review_status !== 'not_run',
    multi_maintainer_quorum_verified: multiMaintainerQuorumVerified,
    candidate_run_id: decision.candidate_run_id,
    candidate_commit_a: siteSha,
    approval_pr_head_b: approvalShaB,
    release_pr_repo: decision.release_pr_repo,
    release_pr_number: decision.release_pr_number,
    eng_repo_commit_sha: decision.eng_repo_commit_sha,
    snapshot_sha256: snapshotSha256,
    dist_manifest_sha256: distManifestSha256,
    artifact_evidence_sha256: artifactEvidenceSha256,
    reviewer_registry_sha256: actualRegistrySha,
    reviewer_registry_source: reviewerRegistrySource,
    test_evidence_sha256: testEvidenceSha256,
    pages_tar_sha256: pagesTarSha,
    qualifying_human_approvers: qualifying,
  };
}

function parseFlags(argv) {
  const flags = new Map();
  const booleans = new Set(['verify-decision', 'check-open-races-licence']);
  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i];
    if (!tok.startsWith('--')) fail(`Unexpected positional argument: ${tok}`);
    const name = tok.slice(2);
    if (booleans.has(name)) {
      flags.set(name, true);
    } else {
      const val = argv[i + 1];
      if (val === undefined || val.startsWith('--')) fail(`Missing value for flag --${name}`);
      flags.set(name, val);
      i += 1;
    }
  }
  return flags;
}

function requireFlag(flags, name) {
  const val = flags.get(name);
  if (typeof val !== 'string' || val.length === 0) fail(`Missing required flag --${name}`);
  return val;
}

function main(argv) {
  const flags = parseFlags(argv);
  const modeCount =
    (flags.has('build-manifest') ? 1 : 0) +
    (flags.has('pack-deterministic-tar') ? 1 : 0) +
    (flags.has('verify-pages-tar') ? 1 : 0) +
    (flags.has('verify-attestation-output') ? 1 : 0) +
    (flags.has('verify-decision') ? 1 : 0) +
    (flags.has('check-open-races-licence') ? 1 : 0);
  if (modeCount !== 1) {
    fail(
      'Specify exactly one mode: --build-manifest, --pack-deterministic-tar, --verify-pages-tar, --verify-attestation-output, --verify-decision, or --check-open-races-licence.',
    );
  }

  let result;
  if (flags.has('check-open-races-licence')) {
    const snapPath = requireFlag(flags, 'snapshot');
    const provPath = requireFlag(flags, 'licence-provenance');
    assertRegularFile(snapPath, 'snapshot');
    assertRegularFile(provPath, 'licenceProvenance');
    const snapObj = parseJsonStrict(readFileSync(snapPath), 'snapshot', MAX_API_JSON_BYTES, 48);
    if (!snapObj || typeof snapObj !== 'object' || Array.isArray(snapObj)) {
      fail('snapshot must be a JSON object.');
    }
    result = checkOpenRacesLicenceClearance(snapObj.open_races, provPath);
  } else if (flags.has('build-manifest')) {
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
    let dispatcherUserId = null;
    if (flags.has('dispatcher-user-id')) {
      const parsedId = Number(requireFlag(flags, 'dispatcher-user-id'));
      if (!Number.isSafeInteger(parsedId) || parsedId < 1) {
        fail('Invalid --dispatcher-user-id (expected positive integer).');
      }
      dispatcherUserId = parsedId;
    }
    result = verifyDecision({
      decisionPath: requireFlag(flags, 'decision'),
      prPath: requireFlag(flags, 'pr'),
      reviewsPath: requireFlag(flags, 'reviews'),
      snapshotPath: requireFlag(flags, 'snapshot'),
      manifestPath: requireFlag(flags, 'manifest'),
      artifactEvidencePath: requireFlag(flags, 'artifact-evidence'),
      testEvidencePath: requireFlag(flags, 'test-evidence'),
      reviewerRegistryPath: requireFlag(flags, 'reviewer-registry'),
      reviewerRegistrySource: flags.has('reviewer-registry-source')
        ? requireFlag(flags, 'reviewer-registry-source')
        : 'trusted_eng_repo',
      currentGovernanceRegistryPath: flags.has('current-governance-registry')
        ? requireFlag(flags, 'current-governance-registry')
        : null,
      approvalPolicyPath: flags.has('approval-policy')
        ? requireFlag(flags, 'approval-policy')
        : null,
      licenceProvenancePath: flags.has('licence-provenance')
        ? requireFlag(flags, 'licence-provenance')
        : null,
      siteSha: requireFlag(flags, 'site-sha'),
      dispatcher: requireFlag(flags, 'dispatcher'),
      dispatcherUserId,
      expectedArtifactTarSha256: flags.has('expected-artifact-tar-sha256')
        ? requireFlag(flags, 'expected-artifact-tar-sha256')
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
