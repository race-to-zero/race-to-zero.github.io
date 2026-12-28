// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import { execFileSync } from 'node:child_process';
// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import { createHash } from 'node:crypto';
import {
  mkdirSync,
  mkdtempSync,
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
  TRUSTED_ENG_REPO,
  buildManifest,
  canonicalJson,
  packDeterministicTar,
  verifyAttestationStatement,
  verifyDecision,
  verifyPagesTar,
} from '../../scripts/verify-release-approval.mjs';

const CANDIDATE_A = '2222222222222222222222222222222222222222';
const APPROVAL_B = '3333333333333333333333333333333333333333';
const STALE_B = '4444444444444444444444444444444444444444';
const ENG_SHA = '1111111111111111111111111111111111111111';
const REPO = 'race-to-zero/race-to-zero.github.io';
const NOW_ISO = '2026-12-28T16:00:00Z';
const RUN_ID = 888001;
const encoder = new TextEncoder();

function sha256(buf: Uint8Array | string): string {
  return createHash('sha256').update(buf).digest('hex');
}

const tempDirs: string[] = [];

function createFixture() {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'rtz-release-c1b-'));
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

  const snapshotBytes = encoder.encode(
    JSON.stringify({
      schema_version: 'rtz-snapshot-v1',
      fixture_mode: 'production',
      intake_paused: true,
      open_races: [],
    }),
  );
  const snapshotSha = sha256(snapshotBytes);
  const snapshotPath = path.join(dir, 'snapshot.json');
  writeFileSync(snapshotPath, snapshotBytes);

  const registryObj = {
    schema_version: 'rtz-reviewer-registry-v1',
    registry_version: 1,
    updated_utc: '2026-12-28T15:00:00Z',
    expires_utc: '2027-03-28T15:00:00Z',
    governance_source_repo: TRUSTED_ENG_REPO,
    governance_commit_sha: ENG_SHA,
    governance_policy: {
      stage_0_policy_mode: 'bootstrap_founder_plus_security',
      min_distinct_orgs: 2,
      ai_or_bot_allowed: false,
      self_approval_allowed: false,
      require_reviewed_pr: true,
      allow_self_appointment: false,
    },
    reviewers: [
      {
        github_login: 'sec-reviewer',
        github_user_id: 2002,
        org_id: 'org-independent-sec',
        operator_id: 'op-sec',
        roles: ['security_reviewer'],
        status: 'active',
        added_by_pr: 1,
        appointed_by: 2003,
        revoked_utc: null,
        expires_utc: null,
      },
      {
        github_login: 'founder-bob',
        github_user_id: 2003,
        org_id: 'org-founder',
        operator_id: 'op-founder',
        roles: ['founder'],
        status: 'active',
        added_by_pr: null,
        appointed_by: null,
        revoked_utc: null,
        expires_utc: null,
      },
    ],
  };
  const registryBytes = encoder.encode(JSON.stringify(registryObj));
  const registrySha = sha256(registryBytes);
  const reviewerRegistryPath = path.join(dir, 'reviewer-registry.json');
  writeFileSync(reviewerRegistryPath, registryBytes);

  const workflowRef = `${REPO}/${TRUSTED_CANDIDATE_WORKFLOW}@refs/heads/main`;
  const artifactEvidenceObj = {
    schema_version: 'rtz-artifact-evidence-v1',
    eng_repo_commit_sha: ENG_SHA,
    site_repo_commit_sha: CANDIDATE_A,
    snapshot_sha256: snapshotSha,
    dist_manifest_sha256: manifestRes.dist_manifest_sha256,
    artifact_tar_sha256: tarRes.pages_tar_sha256,
    candidate_run_id: RUN_ID,
    candidate_workflow: TRUSTED_CANDIDATE_WORKFLOW,
    candidate_repository: REPO,
    deterministic_tar: true,
    created_utc: '2026-12-28T15:05:00Z',
    cross_repo_provenance: {
      eng_repo: TRUSTED_ENG_REPO,
      eng_repo_commit_sha: ENG_SHA,
      snapshot_manifest_sha256: sha256('snap-manifest'),
      expansion_catalogue_sha256: sha256('exp-cat'),
      contracts_sha256: sha256('contracts'),
      reviewer_registry_sha256: registrySha,
    },
    attestations: [
      {
        subject_name: 'artifact.tar',
        subject_digest_sha256: tarRes.pages_tar_sha256,
        bundle_sha256: sha256('bundle-tar'),
        predicate_type: SLSA_PROVENANCE_V1_TYPE,
        workflow_ref: workflowRef,
        commit_sha: CANDIDATE_A,
        run_id: RUN_ID,
        verified_by: 'synthetic-unit-test-verifier',
      },
      {
        subject_name: 'dist-manifest.json',
        subject_digest_sha256: manifestRes.dist_manifest_sha256,
        bundle_sha256: sha256('bundle-manifest'),
        predicate_type: SLSA_PROVENANCE_V1_TYPE,
        workflow_ref: workflowRef,
        commit_sha: CANDIDATE_A,
        run_id: RUN_ID,
        verified_by: 'synthetic-unit-test-verifier',
      },
      {
        subject_name: 'snapshot.json',
        subject_digest_sha256: snapshotSha,
        bundle_sha256: sha256('bundle-snapshot'),
        predicate_type: SLSA_PROVENANCE_V1_TYPE,
        workflow_ref: workflowRef,
        commit_sha: CANDIDATE_A,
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
    site_repo_commit_sha: CANDIDATE_A,
    snapshot_sha256: snapshotSha,
    generated_utc: '2026-12-28T15:00:00Z',
    expires_utc: '2026-12-29T15:00:00Z',
    ai_security_review_status: 'passed',
    findings: [],
    autonomous_production_promotion_allowed: false,
    checks: fullChecks,
  };

  const artifactEvidenceJson = JSON.stringify(artifactEvidenceObj);
  const testEvidenceJson = JSON.stringify(testEvidenceObj);

  const decisionObj = {
    schema_version: 'rtz-release-decision-v1',
    detached: true,
    stage: 'stage_0_static_website',
    eng_repo_commit_sha: ENG_SHA,
    site_repo_commit_sha: CANDIDATE_A,
    candidate_run_id: RUN_ID,
    snapshot_sha256: snapshotSha,
    artifact_tar_sha256: tarRes.pages_tar_sha256,
    dist_manifest_sha256: manifestRes.dist_manifest_sha256,
    artifact_evidence_sha256: sha256(artifactEvidenceJson),
    reviewer_registry_sha256: registrySha,
    policy_mode: 'bootstrap_founder_plus_security',
    intake_status: 'paused',
    release_pr_repo: REPO,
    release_pr_number: 42,
    authorized_human_reviewers: [
      { github_login: 'sec-reviewer', github_user_id: 2002, org_id: 'org-independent-sec' },
      { github_login: 'founder-bob', github_user_id: 2003, org_id: 'org-founder' },
    ],
    test_evidence_sha256: sha256(testEvidenceJson),
    created_utc: '2026-12-28T15:10:00Z',
    expires_utc: '2026-12-29T15:10:00Z',
  };

  const prObj = {
    number: 42,
    base: { repo: { full_name: REPO } },
    head: { sha: APPROVAL_B },
    user: { login: 'release-author', id: 1001, type: 'User' },
  };

  const reviewsArr = [
    {
      state: 'APPROVED',
      commit_id: APPROVAL_B,
      submitted_at: '2026-12-28T15:30:00Z',
      user: { login: 'sec-reviewer', id: 2002, type: 'User' },
    },
    {
      state: 'APPROVED',
      commit_id: APPROVAL_B,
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
  writeFileSync(artifactEvidencePath, artifactEvidenceJson);
  writeFileSync(testEvidencePath, testEvidenceJson);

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
      reviewerRegistrySource: 'trusted_eng_repo',
      siteSha: CANDIDATE_A,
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
    decisionPath,
    prPath,
    reviewsPath,
    artifactEvidencePath,
    testEvidencePath,
    reviewerRegistryPath,
    artifactEvidenceObj,
    registryObj,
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

describe('verify-release-approval (Wave C1b: two-commit A/B, trust root, roles, SLSA v1)', () => {
  it('accepts valid detached two-commit A/B release with independent trust root & role pair', () => {
    const fx = createFixture();
    const res = fx.verify();
    expect(res.ok).toBe(true);
    expect(res.candidate_commit_a).toBe(CANDIDATE_A);
    expect(res.approval_pr_head_b).toBe(APPROVAL_B);
    expect(res.policy_mode).toBe('bootstrap_founder_plus_security');
    expect(res.qualifying_human_approvers).toHaveLength(2);
  });

  it('rejects circular PR HEAD B === A, reviews on A or stale B, and evidence_pr registry source', () => {
    const fx = createFixture();
    expect(() => fx.verify({ reviewerRegistrySource: 'evidence_pr' })).toThrow(
      /evidence_pr_untrusted_source/,
    );

    writeFileSync(fx.prPath, JSON.stringify({ ...fx.prObj, head: { sha: CANDIDATE_A } }));
    expect(() => fx.verify()).toThrow(/circular_pr_head_equals_candidate_a/);

    writeFileSync(fx.prPath, JSON.stringify(fx.prObj));
    writeFileSync(
      fx.reviewsPath,
      JSON.stringify([fx.reviewsArr[0], { ...fx.reviewsArr[1], commit_id: STALE_B }]),
    );
    expect(() => fx.verify()).toThrow(/stale_commit_id/);
  });

  it('enforces explicit roles under bootstrap_founder_plus_security and rejects self-appointment', () => {
    const fx = createFixture();

    const selfAppReg = structuredClone(fx.registryObj);
    selfAppReg.reviewers[0]!.appointed_by = 2002;
    writeFileSync(fx.reviewerRegistryPath, JSON.stringify(selfAppReg));
    expect(() => fx.verify()).toThrow(/self_appointed_reviewer/);

    // Two founders (missing security_reviewer role)
    const twoFounders = structuredClone(fx.registryObj);
    twoFounders.reviewers[0]!.roles = ['founder'];
    const tfBytes = encoder.encode(JSON.stringify(twoFounders));
    const tfSha = sha256(tfBytes);
    writeFileSync(fx.reviewerRegistryPath, tfBytes);
    const artEv = structuredClone(fx.artifactEvidenceObj);
    artEv.cross_repo_provenance.reviewer_registry_sha256 = tfSha;
    const artEvJson = JSON.stringify(artEv);
    writeFileSync(fx.artifactEvidencePath, artEvJson);
    writeFileSync(
      fx.decisionPath,
      JSON.stringify({
        ...fx.decisionObj,
        reviewer_registry_sha256: tfSha,
        artifact_evidence_sha256: sha256(artEvJson),
      }),
    );
    expect(() => fx.verify()).toThrow(/missing_required_role:security_reviewer/);
  });

  it('packs byte-identical deterministic tar across mtimes and verifies SLSA v1 strictly', () => {
    const fx = createFixture();
    const tar2 = path.join(fx.dir, 'artifact-2.tar');
    const future = new Date('2029-01-01T00:00:00Z');
    utimesSync(path.join(fx.distDir, 'index.html'), future, future);
    const pack2 = packDeterministicTar(fx.distDir, tar2);
    expect(pack2.artifact_tar_sha256).toBe(fx.tarRes.pages_tar_sha256);

    const symDir = path.join(fx.dir, 'sym');
    mkdirSync(symDir, { recursive: true });
    symlinkSync('/etc/passwd', path.join(symDir, 'leak.txt'));
    const symTar = path.join(fx.dir, 'sym.tar');
    execFileSync('tar', ['-cf', symTar, '-C', symDir, '.']);
    expect(() => verifyPagesTar(symTar, fx.manifestPath)).toThrow(/forbids non-regular entry type/);

    const digest = sha256('subject-bytes');
    const stmt = {
      predicateType: SLSA_PROVENANCE_V1_TYPE,
      subject: [{ name: 'artifact.tar', digest: { sha256: digest } }],
      predicate: {
        buildDefinition: {
          externalParameters: { workflow: { repository: REPO, path: TRUSTED_CANDIDATE_WORKFLOW } },
          resolvedDependencies: [{ digest: { gitCommit: CANDIDATE_A } }],
        },
        runDetails: {
          metadata: { invocationId: `https://github.com/${REPO}/actions/runs/${RUN_ID}/attempts/1` },
        },
      },
    };
    expect(
      verifyAttestationStatement(stmt, {
        expectedRepo: REPO,
        expectedWorkflowPath: TRUSTED_CANDIDATE_WORKFLOW,
        expectedCommitSha: CANDIDATE_A,
        expectedRunId: RUN_ID,
        expectedDigest: digest,
      }).ok,
    ).toBe(true);
  });

  it('matches Python ASCII canonical JSON sorting', () => {
    expect(canonicalJson({ b: 'café', a: 1 })).toBe('{"a":1,"b":"caf\\u00e9"}');
  });
});
