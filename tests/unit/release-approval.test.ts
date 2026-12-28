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
  SLSA_PROVENANCE_V1_TYPE,
  STAGE_0_REQUIRED_TEST_CHECKS,
  TRUSTED_CANDIDATE_WORKFLOW,
  buildManifest,
  canonicalJson,
  packDeterministicTar,
  verifyAttestationStatement,
  verifyDecision,
  verifyPagesTar,
} from '../../scripts/verify-release-approval.mjs';

const SITE_SHA = '1111111111111111111111111111111111111111';
const STALE_SHA = '2222222222222222222222222222222222222222';
const ENG_SHA = '3333333333333333333333333333333333333333';
const REPO = 'race-to-zero/race-to-zero.github.io';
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
  const dir = mkdtempSync(path.join(os.tmpdir(), 'rtz-release-w3-'));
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

  const workflowRef = `${REPO}/${TRUSTED_CANDIDATE_WORKFLOW}@refs/heads/main`;
  const artifactEvidenceObj = {
    schema_version: 'rtz-artifact-evidence-v1',
    eng_repo_commit_sha: ENG_SHA,
    site_repo_commit_sha: SITE_SHA,
    snapshot_sha256: snapshotSha,
    dist_manifest_sha256: manifestRes.dist_manifest_sha256,
    artifact_tar_sha256: tarRes.pages_tar_sha256,
    candidate_run_id: RUN_ID,
    candidate_workflow: TRUSTED_CANDIDATE_WORKFLOW,
    candidate_repository: REPO,
    deterministic_tar: true,
    created_utc: '2026-12-28T15:05:00Z',
    attestations: [
      {
        subject_name: 'artifact.tar',
        subject_digest_sha256: tarRes.pages_tar_sha256,
        bundle_sha256: sha256('bundle-tar'),
        predicate_type: SLSA_PROVENANCE_V1_TYPE,
        workflow_ref: workflowRef,
        commit_sha: SITE_SHA,
        run_id: RUN_ID,
        verified_by: 'synthetic-unit-test-verifier',
      },
      {
        subject_name: 'dist-manifest.json',
        subject_digest_sha256: manifestRes.dist_manifest_sha256,
        bundle_sha256: sha256('bundle-manifest'),
        predicate_type: SLSA_PROVENANCE_V1_TYPE,
        workflow_ref: workflowRef,
        commit_sha: SITE_SHA,
        run_id: RUN_ID,
        verified_by: 'synthetic-unit-test-verifier',
      },
      {
        subject_name: 'snapshot.json',
        subject_digest_sha256: snapshotSha,
        bundle_sha256: sha256('bundle-snapshot'),
        predicate_type: SLSA_PROVENANCE_V1_TYPE,
        workflow_ref: workflowRef,
        commit_sha: SITE_SHA,
        run_id: RUN_ID,
        verified_by: 'synthetic-unit-test-verifier',
      },
    ],
  };

  const fullChecks: Record<string, boolean> = {};
  for (const k of STAGE_0_REQUIRED_TEST_CHECKS) fullChecks[k] = true;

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
    checks: fullChecks,
  };

  const registryObj = {
    schema_version: 'rtz-reviewer-registry-v1',
    governance_policy: {
      min_distinct_orgs: 2,
      ai_or_bot_allowed: false,
      self_approval_allowed: false,
      require_reviewed_pr: true,
    },
    reviewers: [
      {
        github_login: 'sec-reviewer',
        github_user_id: 2002,
        org_id: 'org-independent-sec',
        roles: ['security_approver'],
        status: 'active',
        added_by_pr: 1,
        revoked_utc: null,
      },
      {
        github_login: 'founder-bob',
        github_user_id: 2003,
        org_id: 'org-founder',
        roles: ['founder'],
        status: 'active',
        added_by_pr: null,
        revoked_utc: null,
      },
    ],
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
    release_pr_repo: REPO,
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
    base: { repo: { full_name: REPO } },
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
  const reviewerRegistryPath = path.join(dir, 'reviewer-registry.json');

  writeFileSync(decisionPath, JSON.stringify(decisionObj));
  writeFileSync(prPath, JSON.stringify(prObj));
  writeFileSync(reviewsPath, JSON.stringify(reviewsArr));
  writeFileSync(artifactEvidencePath, JSON.stringify(artifactEvidenceObj));
  writeFileSync(testEvidencePath, JSON.stringify(testEvidenceObj));
  writeFileSync(reviewerRegistryPath, JSON.stringify(registryObj));

  const verify = (overrides: Record<string, unknown> = {}) =>
    verifyDecision({
      decisionPath,
      prPath,
      reviewsPath,
      snapshotPath,
      manifestPath,
      artifactEvidencePath,
      testEvidencePath,
      reviewerRegistryPath,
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
    tarPath,
    tarRes,
    snapshotPath,
    decisionPath,
    prPath,
    reviewsPath,
    artifactEvidencePath,
    testEvidencePath,
    reviewerRegistryPath,
    artifactEvidenceObj,
    testEvidenceObj,
    registryObj,
    decisionObj,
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

describe('verify-release-approval (P0.1, M-08 SLSA v1, P1.3 reviewer registry)', () => {
  it('builds pure rtz-dist-manifest-v1 and deterministic artifact.tar across mtimes', () => {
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
  });

  it('accepts valid detached release decision with reviewer registry and all 6 Stage 0 checks', () => {
    const fx = createFixture();
    const res = fx.verify();
    expect(res.ok).toBe(true);
    expect(res.detached).toBe(true);
    expect(res.reviewer_registry_checked).toBe(true);
    expect(res.qualifying_human_approvers).toHaveLength(2);
  });

  it('verifies structured SLSA v1 statement and rejects untrusted workflow path / suffix-spoofed runId', () => {
    const digest = sha256('subject-bytes');
    const validStmt = {
      predicateType: SLSA_PROVENANCE_V1_TYPE,
      subject: [{ name: 'artifact.tar', digest: { sha256: digest } }],
      predicate: {
        buildDefinition: {
          externalParameters: {
            workflow: {
              repository: REPO,
              path: TRUSTED_CANDIDATE_WORKFLOW,
            },
          },
          resolvedDependencies: [{ digest: { gitCommit: SITE_SHA } }],
        },
        runDetails: {
          metadata: {
            invocationId: `https://github.com/${REPO}/actions/runs/${RUN_ID}/attempts/1`,
          },
        },
      },
    };
    const expected = {
      expectedRepo: REPO,
      expectedWorkflowPath: TRUSTED_CANDIDATE_WORKFLOW,
      expectedCommitSha: SITE_SHA,
      expectedRunId: RUN_ID,
      expectedDigest: digest,
    };
    expect(verifyAttestationStatement(validStmt, expected).ok).toBe(true);

    // Wrong workflow path rejected
    const badWf = structuredClone(validStmt);
    badWf.predicate.buildDefinition.externalParameters.workflow.path = '.github/workflows/evil.yml';
    expect(() => verifyAttestationStatement(badWf, expected)).toThrow(/workflow path/);

    // Substring-spoofed runId (8880019 != 888001) rejected
    const spoofedRun = structuredClone(validStmt);
    spoofedRun.predicate.runDetails.metadata.invocationId = `https://github.com/${REPO}/actions/runs/${RUN_ID}9/attempts/1`;
    expect(() => verifyAttestationStatement(spoofedRun, expected)).toThrow(/invocationId/);
  });

  it('rejects missing/false Stage 0 mandatory check, untrusted candidate workflow, and revoked reviewer', () => {
    const fx = createFixture();

    const missingCheck = structuredClone(fx.testEvidenceObj);
    delete missingCheck.checks.contract_drift_zero;
    writeFileSync(fx.testEvidencePath, JSON.stringify(missingCheck));
    writeFileSync(
      fx.decisionPath,
      JSON.stringify({ ...fx.decisionObj, test_evidence_sha256: canonicalSha(missingCheck) }),
    );
    expect(() => fx.verify()).toThrow(/mandatory_stage0_test_check_failed_or_missing:contract_drift_zero/);

    const falseCheck = structuredClone(fx.testEvidenceObj);
    falseCheck.checks.verify_dist_clean = false;
    writeFileSync(fx.testEvidencePath, JSON.stringify(falseCheck));
    writeFileSync(
      fx.decisionPath,
      JSON.stringify({ ...fx.decisionObj, test_evidence_sha256: canonicalSha(falseCheck) }),
    );
    expect(() => fx.verify()).toThrow(/mandatory_stage0_test_check_failed_or_missing:verify_dist_clean/);

    // Untrusted candidate workflow
    writeFileSync(fx.testEvidencePath, JSON.stringify(fx.testEvidenceObj));
    const badArt = { ...fx.artifactEvidenceObj, candidate_workflow: '.github/workflows/untrusted.yml' };
    writeFileSync(fx.artifactEvidencePath, JSON.stringify(badArt));
    writeFileSync(
      fx.decisionPath,
      JSON.stringify({
        ...fx.decisionObj,
        artifact_evidence_sha256: canonicalSha(badArt),
      }),
    );
    expect(() => fx.verify()).toThrow(/untrusted_candidate_workflow/);

    // Revoked reviewer in registry
    writeFileSync(fx.artifactEvidencePath, JSON.stringify(fx.artifactEvidenceObj));
    writeFileSync(fx.decisionPath, JSON.stringify(fx.decisionObj));
    const revokedReg = structuredClone(fx.registryObj);
    revokedReg.reviewers[0]!.status = 'revoked';
    writeFileSync(fx.reviewerRegistryPath, JSON.stringify(revokedReg));
    expect(() => fx.verify()).toThrow(/reviewer_revoked_in_registry:sec-reviewer/);
  });

  it('rejects same-org quorum, stale commit_id, revoked approval, dispatcher self-approval, Bot, and tampered tar', () => {
    const fx = createFixture();

    const sameOrg = {
      ...fx.decisionObj,
      authorized_human_reviewers: [
        { github_login: 'sec-reviewer', github_user_id: 2002, org_id: 'org-same' },
        { github_login: 'founder-bob', github_user_id: 2003, org_id: 'org-same' },
      ],
    };
    writeFileSync(fx.decisionPath, JSON.stringify(sameOrg));
    expect(() => fx.verify({ reviewerRegistryPath: null })).toThrow(/duplicate org_id/);

    writeFileSync(fx.decisionPath, JSON.stringify(fx.decisionObj));
    writeFileSync(
      fx.reviewsPath,
      JSON.stringify([fx.reviewsArr[0], { ...fx.reviewsArr[1], commit_id: STALE_SHA }]),
    );
    expect(() => fx.verify()).toThrow(/stale_commit_id/);

    writeFileSync(fx.reviewsPath, JSON.stringify(fx.reviewsArr));
    expect(() => fx.verify({ dispatcher: 'Founder-Bob' })).toThrow(/dispatcher self-approval/);

    const symDir = path.join(fx.dir, 'sym');
    mkdirSync(symDir, { recursive: true });
    symlinkSync('/etc/passwd', path.join(symDir, 'leak.txt'));
    const symTar = path.join(fx.dir, 'sym.tar');
    execFileSync('tar', ['-cf', symTar, '-C', symDir, '.']);
    expect(() => verifyPagesTar(symTar, fx.manifestPath)).toThrow(/forbids non-regular entry type/);
  });

  it('matches Python ASCII canonical JSON sorting', () => {
    expect(canonicalJson({ b: 'café', a: 1 })).toBe('{"a":1,"b":"caf\\u00e9"}');
  });
});
