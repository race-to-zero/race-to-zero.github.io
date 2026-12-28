// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import { createHash } from 'node:crypto';
// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import { readFileSync } from 'node:fs';
// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import manifestRaw from '../fixtures/release-corpus/manifest.json';
import { verifyDecision, verifyPagesTar } from '../../scripts/verify-release-approval.mjs';

interface CorpusCaseFiles {
  decision: string;
  pr: string;
  reviews: string;
  test_evidence: string;
  dist_manifest: string;
  artifact_evidence: string | null;
  reviewer_registry: string | null;
  current_governance_registry?: string | null;
  snapshot: string;
  artifact_tar: string;
}

interface CorpusCase {
  case_id: string;
  stage: string;
  dispatcher: string;
  dispatcher_user_id?: number;
  expected_artifact_tar_sha256?: string;
  now_utc: string;
  expected_decision: 'PASS' | 'BLOCKED';
  expected_reason_substring: string;
  files: CorpusCaseFiles;
}

// @ts-expect-error -- process global type absent without @types/node
const CORPUS_DIR = path.resolve(process.cwd(), 'tests', 'fixtures', 'release-corpus');
const manifest = manifestRaw as unknown as {
  schema_version: string;
  case_count: number;
  cases: CorpusCase[];
};

function sha256File(filePath: string): string {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

describe('cross-repo release conformance corpus (30 deterministic two-commit A/B cases)', () => {
  it('contains all 30 canonical rtz-release-corpus-v1 cases', () => {
    expect(manifest.schema_version).toBe('rtz-release-corpus-v1');
    expect(manifest.case_count).toBe(30);
    expect(manifest.cases).toHaveLength(30);
  });

  for (const tc of manifest.cases) {
    it(`${tc.case_id}: expects ${tc.expected_decision}`, () => {
      const decisionPath = path.join(CORPUS_DIR, tc.files.decision);
      const prPath = path.join(CORPUS_DIR, tc.files.pr);
      const reviewsPath = path.join(CORPUS_DIR, tc.files.reviews);
      const testEvidencePath = path.join(CORPUS_DIR, tc.files.test_evidence);
      const manifestPath = path.join(CORPUS_DIR, tc.files.dist_manifest);
      const snapshotPath = path.join(CORPUS_DIR, tc.files.snapshot);
      const tarPath = path.join(CORPUS_DIR, tc.files.artifact_tar);
      const artifactEvidencePath = tc.files.artifact_evidence
        ? path.join(CORPUS_DIR, tc.files.artifact_evidence)
        : path.join(CORPUS_DIR, 'missing-artifact-evidence.json');
      const reviewerRegistryPath = tc.files.reviewer_registry
        ? path.join(CORPUS_DIR, tc.files.reviewer_registry)
        : path.join(CORPUS_DIR, 'missing-reviewer-registry.json');

      const currentGovernanceRegistryPath = tc.files.current_governance_registry
        ? path.join(CORPUS_DIR, tc.files.current_governance_registry)
        : null;

      const decision = JSON.parse(readFileSync(decisionPath, 'utf8')) as {
        site_repo_commit_sha: string;
      };

      const runCase = () => {
        const pagesTarSha = sha256File(tarPath);
        verifyPagesTar(tarPath, manifestPath);
        return verifyDecision({
          decisionPath,
          prPath,
          reviewsPath,
          snapshotPath,
          manifestPath,
          artifactEvidencePath,
          testEvidencePath,
          reviewerRegistryPath,
          reviewerRegistrySource: 'trusted_eng_repo',
          currentGovernanceRegistryPath,
          approvalPolicyPath: null,
          siteSha: decision.site_repo_commit_sha,
          dispatcher: tc.dispatcher,
          dispatcherUserId: tc.dispatcher_user_id ?? null,
          expectedArtifactTarSha256: tc.expected_artifact_tar_sha256 ?? null,
          pagesTarSha,
          nowIso: tc.now_utc,
        });
      };

      if (tc.expected_decision === 'PASS') {
        const res = runCase();
        expect(res.ok).toBe(true);
        expect(res.candidate_commit_a).not.toBe(res.approval_pr_head_b);
        expect(res.founder_authorization_verified).toBe(true);
        expect(res.automated_verification_passed).toBe(true);
        if (res.policy_mode === 'bootstrap_founder_only') {
          expect(res.independent_human_security_approval_verified).toBe(false);
          expect(res.independent_human_security_approvals).toBe(0);
          expect(res.multi_maintainer_quorum_verified).toBe(false);
          expect(res.qualifying_human_approvers.length).toBeGreaterThanOrEqual(1);
          expect(
            res.qualifying_human_approvers.some((r: { roles: string[] }) => r.roles.includes('founder')),
          ).toBe(true);
        } else {
          expect(res.independent_human_security_approval_verified).toBe(true);
          expect(res.independent_human_security_approvals).toBeGreaterThanOrEqual(1);
          expect(res.qualifying_human_approvers.length).toBeGreaterThanOrEqual(2);
        }
        if (tc.case_id === '29_sole_founder_author_and_dispatcher_valid') {
          expect(res.authorization_mode).toBe('sole_founder_dispatch_and_commit');
        }
      } else {
        if (tc.case_id === '28_bootstrap_founder_only_missing_founder') {
          expect(() => runCase()).toThrow(/missing_required_role:founder/);
        } else if (tc.case_id === '30_sole_founder_mismatched_artifact_intent') {
          expect(() => runCase()).toThrow(/expected_artifact_tar_sha256_mismatch/);
        } else {
          expect(() => runCase()).toThrow(Error);
        }
      }
    });
  }
});
