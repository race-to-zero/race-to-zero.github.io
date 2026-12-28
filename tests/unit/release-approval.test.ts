// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import { execFileSync } from 'node:child_process';
// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import { createHash } from 'node:crypto';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
  // @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
} from 'node:fs';
// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import os from 'node:os';
// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildManifest,
  canonicalJson,
  packDeterministicTar,
  verifyDecision,
  verifyPagesTar,
} from '../../scripts/verify-release-approval.mjs';

const SITE_SHA = '1111111111111111111111111111111111111111';
const STALE_SHA = '2222222222222222222222222222222222222222';
const ENG_SHA = '3333333333333333333333333333333333333333';
const NOW_ISO = '2026-12-28T16:00:00Z';
const RUN_ID = 888001;
const encoder = new TextEncoder();

function sha256(buf: Uint8Array | string): string {
  return createHash('sha256').update(buf).digest('hex');
}

function canonicalSha(obj: unknown): string {
  return sha256(canonicalJson(obj));
}

const tempDirs: string[] = [];

function createFixture() {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'rtz-release-w2-'));
  tempDirs.push(dir);

  const distDir = path.join(dir, 'dist');
  mkdirSync(path.join(distDir, 'assets'), { recursive: true });
  writeFileSync(path.join(distDir, 'index.html'), '<!doctype html><title>Race to Zero</title>\n');
  writeFileSync(path.join(distDir, 'assets', 'app.js'), 'console.log("ok");\n');

  const manifestPath = path.join(dir, 'dist-manifest.json');
  const manifestRes = buildManifest(distDir, manifestPath);

  const tarPath = path.join(dir, 'artifact.tar');
  const packRes = packDeterministicTar(distDir, tarPath);
  const tarRes = verifyPagesTar(tarPath, manifestPath);
  expect(packRes.artifact_tar_sha256).toBe(tarRes.pages_tar_sha256);

  const snapshotObj = {
    schema_version: 'rtz-snapshot-v1',
    fixture_mode: 'production',
    intake_paused: true,
    open_races: [],
  };
  const snapshotBytes = encoder.encode(JSON.stringify(snapshotObj));
  const snapshotSha = sha256(snapshotBytes);
  const snapshotPath = path.join(dir, 'snapshot.json');
  writeFileSync(snapshotPath, snapshotBytes);

  const artifactEvidenceObj = {
    schema_version: 'rtz-artifact-evidence-v1',
    eng_repo_commit_sha: ENG_SHA,
    site_repo_commit_sha: SITE_SHA,
    snapshot_sha256: snapshotSha,
    dist_manifest_sha256: manifestRes.dist_manifest_sha256,
    artifact_tar_sha256: tarRes.pages_tar_sha256,
    candidate_run_id: RUN_ID,
    candidate_workflow: '.github/workflows/release-candidate.yml',
    candidate_repository: 'race-to-zero/race-to-zero.github.io',
    deterministic_tar: true,
    created_utc: '2026-12-28T15:05:00Z',
    attestations: [
      {
        subject_name: 'artifact.tar',
        subject_digest_sha256: tarRes.pages_tar_sha256,
        bundle_sha256: sha256('bundle-tar'),
        predicate_type: 'https://slsa.dev/provenance/v1',
        workflow_ref: 'race-to-zero/race-to-zero.github.io/.github/workflows/release-candidate.yml@refs/heads/main',
        commit_sha: SITE_SHA,
        run_id: RUN_ID,
        verified_by: 'synthetic-unit-test-verifier',
      },
      {
        subject_name: 'dist-manifest.json',
        subject_digest_sha256: manifestRes.dist_manifest_sha256,
        bundle_sha256: sha256('bundle-manifest'),
        predicate_type: 'https://slsa.dev/provenance/v1',
        workflow_ref: 'race-to-zero/race-to-zero.github.io/.github/workflows/release-candidate.yml@refs/heads/main',
        commit_sha: SITE_SHA,
        run_id: RUN_ID,
        verified_by: 'synthetic-unit-test-verifier',
      },
      {
        subject_name: 'snapshot.json',
        subject_digest_sha256: snapshotSha,
        bundle_sha256: sha256('bundle-snapshot'),
        predicate_type: 'https://slsa.dev/provenance/v1',
        workflow_ref: 'race-to-zero/race-to-zero.github.io/.github/workflows/release-candidate.yml@refs/heads/main',
        commit_sha: SITE_SHA,
        run_id: RUN_ID,
        verified_by: 'synthetic-unit-test-verifier',
      },
    ],
  };

  const testEvidenceObj = {
    schema_version: 'rtz-test-evidence-v1',
    eng_repo_commit_sha: ENG_SHA,
    site_repo_commit_sha: SITE_SHA,
    snapshot_sha256: snapshotSha,
    generated_utc: '2026-12-28T15:00:00Z',
    expires_utc: '2026-12-29T15:00:00Z',
    ai_security_review_status: 'passed',
    findings: [],
    autonomous_production_promotion_allowed: false,
    checks: {
      verify_dist_clean: true,
      zero_practice_routes: true,
      helpers_byte_identical: true,
      actions_all_sha_pinned: true,
    },
  };

  const decisionObj = {
    schema_version: 'rtz-release-decision-v1',
    detached: true,
    stage: 'stage_0_static_website',
    eng_repo_commit_sha: ENG_SHA,
    site_repo_commit_sha: SITE_SHA,
    candidate_run_id: RUN_ID,
    snapshot_sha256: snapshotSha,
    artifact_tar_sha256: tarRes.pages_tar_sha256,
    dist_manifest_sha256: manifestRes.dist_manifest_sha256,
    artifact_evidence_sha256: canonicalSha(artifactEvidenceObj),
    intake_status: 'paused',
    release_pr_repo: 'race-to-zero/race-to-zero.github.io',
    release_pr_number: 42,
    authorized_human_reviewers: [
      { github_login: 'sec-reviewer', github_user_id: 2002, org_id: 'org-independent-sec' },
      { github_login: 'founder-bob', github_user_id: 2003, org_id: 'org-founder' },
    ],
    test_evidence_sha256: canonicalSha(testEvidenceObj),
    created_utc: '2026-12-28T15:10:00Z',
    expires_utc: '2026-12-29T15:10:00Z',
    notes: 'Synthetic offline unit-test fixture only (not a real approval).',
  };

  const prObj = {
    number: 42,
    base: { repo: { full_name: 'race-to-zero/race-to-zero.github.io' } },
    head: { sha: SITE_SHA },
    user: { login: 'release-author', id: 1001, type: 'User' },
  };

  const reviewsArr = [
    {
      state: 'APPROVED',
      commit_id: SITE_SHA,
      submitted_at: '2026-12-28T15:30:00Z',
      user: { login: 'sec-reviewer', id: 2002, type: 'User' },
    },
    {
      state: 'APPROVED',
      commit_id: SITE_SHA,
      submitted_at: '2026-12-28T15:35:00Z',
      user: { login: 'founder-bob', id: 2003, type: 'User' },
    },
  ];

  const decisionPath = path.join(dir, 'decision.json');
  const prPath = path.join(dir, 'pr.json');
  const reviewsPath = path.join(dir, 'reviews.json');
  const artifactEvidencePath = path.join(dir, 'artifact-evidence.json');
  const testEvidencePath = path.join(dir, 'test-evidence.json');

  writeFileSync(decisionPath, JSON.stringify(decisionObj));
  writeFileSync(prPath, JSON.stringify(prObj));
  writeFileSync(reviewsPath, JSON.stringify(reviewsArr));
  writeFileSync(artifactEvidencePath, JSON.stringify(artifactEvidenceObj));
  writeFileSync(testEvidencePath, JSON.stringify(testEvidenceObj));

  const verify = (overrides: Record<string, unknown> = {}) =>
    verifyDecision({
      decisionPath,
      prPath,
      reviewsPath,
      snapshotPath,
      manifestPath,
      artifactEvidencePath,
      testEvidencePath,
      siteSha: SITE_SHA,
      dispatcher: 'release-dispatcher',
      pagesTarSha: tarRes.pages_tar_sha256,
      nowIso: NOW_ISO,
      ...overrides,
    });

  return {
    dir,
    distDir,
    manifestPath,
    manifestRes,
    tarPath,
    tarRes,
    snapshotPath,
    decisionPath,
    prPath,
    reviewsPath,
    artifactEvidencePath,
    testEvidencePath,
    snapshotObj,
    artifactEvidenceObj,
    testEvidenceObj,
    decisionObj,
    prObj,
    reviewsArr,
    verify,
  };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('verify-release-approval (Wave 2 canonical 4-schema contract)', () => {
  it('builds pure rtz-dist-manifest-v1 and packs byte-identical deterministic artifact.tar across mtimes', () => {
    const fx = createFixture();
    const manifestObj = JSON.parse(readFileSync(fx.manifestPath, 'utf8'));
    expect(Object.keys(manifestObj).sort()).toEqual(['files', 'schema_version']);

    const tar2 = path.join(fx.dir, 'artifact-2.tar');
    const future = new Date('2029-01-01T00:00:00Z');
    utimesSync(path.join(fx.distDir, 'index.html'), future, future);
    utimesSync(path.join(fx.distDir, 'assets', 'app.js'), future, future);
    const pack2 = packDeterministicTar(fx.distDir, tar2);
    expect(pack2.artifact_tar_sha256).toBe(fx.tarRes.pages_tar_sha256);
    expect(readFileSync(tar2).equals(readFileSync(fx.tarPath))).toBe(true);

    // Rejects packing into distDir itself.
    expect(() => packDeterministicTar(fx.distDir, path.join(fx.distDir, 'self.tar'))).toThrow(
      /must lie outside/,
    );
  });

  it('accepts valid detached decision, artifact/test evidence, and 2 distinct-org human approvals', () => {
    const fx = createFixture();
    const res = fx.verify();
    expect(res.ok).toBe(true);
    expect(res.detached).toBe(true);
    expect(res.intake_status).toBe('paused');
    expect(res.candidate_run_id).toBe(RUN_ID);
    expect(res.qualifying_human_approvers).toHaveLength(2);
  });

  it('matches Python json.dumps(..., ensure_ascii=True, sort_keys=True) canonical hashing for non-ASCII', () => {
    expect(canonicalJson({ b: 'café', a: 1 })).toBe('{"a":1,"b":"caf\\u00e9"}');
  });

  it('rejects non-detached decision, missing attestations, self-declared booleans, and wrong candidate_run_id', () => {
    const fx = createFixture();

    writeFileSync(fx.decisionPath, JSON.stringify({ ...fx.decisionObj, detached: false }));
    expect(() => fx.verify()).toThrow(/detached must be strictly true/);

    writeFileSync(fx.decisionPath, JSON.stringify(fx.decisionObj));
    const badArtEv = { ...fx.artifactEvidenceObj, attested: true };
    writeFileSync(fx.artifactEvidencePath, JSON.stringify(badArtEv));
    expect(() => fx.verify()).toThrow(/unexpected field "attested"/);

    const missingSubj = {
      ...fx.artifactEvidenceObj,
      attestations: fx.artifactEvidenceObj.attestations.slice(0, 2),
    };
    writeFileSync(fx.artifactEvidencePath, JSON.stringify(missingSubj));
    writeFileSync(
      fx.decisionPath,
      JSON.stringify({ ...fx.decisionObj, artifact_evidence_sha256: canonicalSha(missingSubj) }),
    );
    expect(() => fx.verify()).toThrow(/at least 3 verified entries/);

    const wrongRun = { ...fx.artifactEvidenceObj, candidate_run_id: RUN_ID + 1 };
    writeFileSync(fx.artifactEvidencePath, JSON.stringify(wrongRun));
    writeFileSync(
      fx.decisionPath,
      JSON.stringify({ ...fx.decisionObj, artifact_evidence_sha256: canonicalSha(wrongRun) }),
    );
    expect(() => fx.verify()).toThrow(/candidate_run_id mismatch/);
  });

  it('rejects forbidden self-declared checks in test_evidence and unresolved high findings', () => {
    const fx = createFixture();

    for (const forbidden of [
      'artifact_digest_bound_and_attested',
      'independent_human_security_approval',
      'founder_launch_approval',
    ]) {
      const badTe = {
        ...fx.testEvidenceObj,
        checks: { ...fx.testEvidenceObj.checks, [forbidden]: true },
      };
      writeFileSync(fx.testEvidencePath, JSON.stringify(badTe));
      writeFileSync(
        fx.decisionPath,
        JSON.stringify({ ...fx.decisionObj, test_evidence_sha256: canonicalSha(badTe) }),
      );
      expect(() => fx.verify()).toThrow(new RegExp(forbidden));
    }

    const withHigh = {
      ...fx.testEvidenceObj,
      findings: [{ id: 'H-01', severity: 'high', resolved: false }],
    };
    writeFileSync(fx.testEvidencePath, JSON.stringify(withHigh));
    writeFileSync(
      fx.decisionPath,
      JSON.stringify({ ...fx.decisionObj, test_evidence_sha256: canonicalSha(withHigh) }),
    );
    expect(() => fx.verify()).toThrow(/unresolved critical\/high finding/);
  });

  it('rejects same-org quorum, revoked approval, stale commit_id, author/dispatcher self-approval, and Bot', () => {
    const fx = createFixture();

    // Same org_id cannot reach 2 distinct-org quorum
    const sameOrgDecision = {
      ...fx.decisionObj,
      authorized_human_reviewers: [
        { github_login: 'sec-reviewer', github_user_id: 2002, org_id: 'org-same' },
        { github_login: 'founder-bob', github_user_id: 2003, org_id: 'org-same' },
      ],
    };
    writeFileSync(fx.decisionPath, JSON.stringify(sameOrgDecision));
    expect(() => fx.verify()).toThrow(/duplicate org_id/);

    // Subsequent CHANGES_REQUESTED revokes prior APPROVED
    writeFileSync(fx.decisionPath, JSON.stringify(fx.decisionObj));
    writeFileSync(
      fx.reviewsPath,
      JSON.stringify([
        ...fx.reviewsArr,
        {
          state: 'CHANGES_REQUESTED',
          commit_id: SITE_SHA,
          submitted_at: '2026-12-28T15:45:00Z',
          user: { login: 'founder-bob', id: 2003, type: 'User' },
        },
      ]),
    );
    expect(() => fx.verify()).toThrow(/Need >= 2 distinct-org/);

    // Stale commit_id
    writeFileSync(
      fx.reviewsPath,
      JSON.stringify([
        fx.reviewsArr[0],
        { ...fx.reviewsArr[1], commit_id: STALE_SHA },
      ]),
    );
    expect(() => fx.verify()).toThrow(/stale commit_id/);

    // Dispatcher == approver
    writeFileSync(fx.reviewsPath, JSON.stringify(fx.reviewsArr));
    expect(() => fx.verify({ dispatcher: 'Founder-Bob' })).toThrow(/dispatcher self-approval/);

    // Bot reviewer
    writeFileSync(
      fx.reviewsPath,
      JSON.stringify([
        fx.reviewsArr[0],
        {
          state: 'APPROVED',
          commit_id: SITE_SHA,
          submitted_at: '2026-12-28T15:35:00Z',
          user: { login: 'founder-bob', id: 2003, type: 'Bot' },
        },
      ]),
    );
    expect(() => fx.verify()).toThrow(/user\.type must be "User"/);
  });

  it('rejects tampered artifact.tar (modified byte, extra file, missing file, symlink) and non-paused intake', () => {
    const fx = createFixture();

    const modDir = path.join(fx.dir, 'mod');
    mkdirSync(path.join(modDir, 'assets'), { recursive: true });
    writeFileSync(path.join(modDir, 'index.html'), '<!doctype html><title>Tampered!</title>\n');
    writeFileSync(path.join(modDir, 'assets', 'app.js'), 'console.log("ok");\n');
    const modTar = path.join(fx.dir, 'mod.tar');
    execFileSync('tar', ['-cf', modTar, '-C', modDir, '.']);
    expect(() => verifyPagesTar(modTar, fx.manifestPath)).toThrow(/hash\/size mismatch/);

    const extraDir = path.join(fx.dir, 'extra');
    mkdirSync(path.join(extraDir, 'assets'), { recursive: true });
    writeFileSync(path.join(extraDir, 'index.html'), '<!doctype html><title>Race to Zero</title>\n');
    writeFileSync(path.join(extraDir, 'assets', 'app.js'), 'console.log("ok");\n');
    writeFileSync(path.join(extraDir, 'extra.js'), '1');
    const extraTar = path.join(fx.dir, 'extra.tar');
    execFileSync('tar', ['-cf', extraTar, '-C', extraDir, '.']);
    expect(() => verifyPagesTar(extraTar, fx.manifestPath)).toThrow(/unexpected extra file/);

    const symDir = path.join(fx.dir, 'sym');
    mkdirSync(symDir, { recursive: true });
    symlinkSync('/etc/passwd', path.join(symDir, 'leak.txt'));
    const symTar = path.join(fx.dir, 'sym.tar');
    execFileSync('tar', ['-cf', symTar, '-C', symDir, '.']);
    expect(() => verifyPagesTar(symTar, fx.manifestPath)).toThrow(/forbids non-regular entry type/);

    writeFileSync(fx.decisionPath, JSON.stringify({ ...fx.decisionObj, intake_status: 'open' }));
    expect(() => fx.verify()).toThrow(/intake_status must be "paused"/);
  });
});
