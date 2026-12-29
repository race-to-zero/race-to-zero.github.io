// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import { createHash } from 'node:crypto';
// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import os from 'node:os';
// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import manifestRaw from '../fixtures/release-corpus/manifest.json';
import {
  checkOpenRacesLicenceClearance,
  verifyDecision,
  verifyPagesTar,
} from '../../scripts/verify-release-approval.mjs';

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

describe('raw-byte SHA-256 parity for pretty-printed release JSON artifacts', () => {
  it('accepts pretty-printed JSON bound by raw-byte SHA-256 and rejects trailing-newline drift', () => {
    const tc = manifest.cases.find((c) => c.case_id === '29_sole_founder_author_and_dispatcher_valid');
    expect(tc).toBeDefined();
    if (!tc) return;

    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'rtz-raw-sha-'));
    try {
      const readCorpusJson = (rel: string) =>
        JSON.parse(readFileSync(path.join(CORPUS_DIR, rel), 'utf8'));

      const manifestObj = readCorpusJson(tc.files.dist_manifest);
      const prettyManifest = JSON.stringify(manifestObj, null, 2);
      const manifestPath = path.join(tmpDir, 'dist-manifest.json');
      writeFileSync(manifestPath, prettyManifest, 'utf8');
      const rawManifestSha = createHash('sha256').update(prettyManifest, 'utf8').digest('hex');

      expect(tc.files.artifact_evidence).toBeTruthy();
      const artEvObj = readCorpusJson(tc.files.artifact_evidence!) as {
        dist_manifest_sha256: string;
        attestations: Array<{ subject_name: string; subject_digest_sha256: string }>;
      };
      artEvObj.dist_manifest_sha256 = rawManifestSha;
      for (const att of artEvObj.attestations) {
        if (att.subject_name === 'dist-manifest.json') {
          att.subject_digest_sha256 = rawManifestSha;
        }
      }
      const prettyArtEv = JSON.stringify(artEvObj, null, 2);
      const artifactEvidencePath = path.join(tmpDir, 'artifact-evidence.json');
      writeFileSync(artifactEvidencePath, prettyArtEv, 'utf8');
      const rawArtEvSha = createHash('sha256').update(prettyArtEv, 'utf8').digest('hex');

      const testEvObj = readCorpusJson(tc.files.test_evidence);
      const prettyTestEv = JSON.stringify(testEvObj, null, 2);
      const testEvidencePath = path.join(tmpDir, 'test-evidence.json');
      writeFileSync(testEvidencePath, prettyTestEv, 'utf8');
      const rawTestEvSha = createHash('sha256').update(prettyTestEv, 'utf8').digest('hex');

      const decisionObj = readCorpusJson(tc.files.decision) as {
        site_repo_commit_sha: string;
        dist_manifest_sha256: string;
        artifact_evidence_sha256: string;
        test_evidence_sha256: string;
      };
      decisionObj.dist_manifest_sha256 = rawManifestSha;
      decisionObj.artifact_evidence_sha256 = rawArtEvSha;
      decisionObj.test_evidence_sha256 = rawTestEvSha;
      const decisionPath = path.join(tmpDir, 'decision.json');
      writeFileSync(decisionPath, JSON.stringify(decisionObj, null, 2), 'utf8');

      const tarPath = path.join(CORPUS_DIR, tc.files.artifact_tar);
      const pagesTarSha = sha256File(tarPath);
      const runVerify = () =>
        verifyDecision({
          decisionPath,
          prPath: path.join(CORPUS_DIR, tc.files.pr),
          reviewsPath: path.join(CORPUS_DIR, tc.files.reviews),
          snapshotPath: path.join(CORPUS_DIR, tc.files.snapshot),
          manifestPath,
          artifactEvidencePath,
          testEvidencePath,
          reviewerRegistryPath: path.join(CORPUS_DIR, tc.files.reviewer_registry!),
          reviewerRegistrySource: 'trusted_eng_repo',
          currentGovernanceRegistryPath: tc.files.current_governance_registry
            ? path.join(CORPUS_DIR, tc.files.current_governance_registry)
            : null,
          approvalPolicyPath: null,
          siteSha: decisionObj.site_repo_commit_sha,
          dispatcher: tc.dispatcher,
          dispatcherUserId: tc.dispatcher_user_id ?? null,
          expectedArtifactTarSha256: tc.expected_artifact_tar_sha256 ?? null,
          pagesTarSha,
          nowIso: tc.now_utc,
        });

      const res = runVerify();
      expect(res.ok).toBe(true);
      expect(res.dist_manifest_sha256).toBe(rawManifestSha);
      expect(res.artifact_evidence_sha256).toBe(rawArtEvSha);
      expect(res.test_evidence_sha256).toBe(rawTestEvSha);

      // Appending a trailing newline changes raw bytes even though parsed JSON is identical.
      writeFileSync(artifactEvidencePath, `${prettyArtEv}\n`, 'utf8');
      expect(() => runVerify()).toThrow(/artifact_evidence SHA-256 mismatch/);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('stage_2_competitive_race bootstrap verifier parity and gm licence hold enforcement', () => {
  function buildStage2Fixtures(
    tmpDir: string,
    opts: {
      openRaces: Array<{ id: string; spec_version: number; status: string; dispatch_enabled: boolean }>;
      cleanRoomSpecs: Array<{
        race_id: string;
        spec_version: number;
        production_clearance: string;
        code_imported: boolean;
        test_data_imported: boolean;
      }>;
      stage?: string;
      governanceMode?: string;
      intakeStatus?: string;
    },
  ) {
    const tc = manifest.cases.find((c) => c.case_id === '29_sole_founder_author_and_dispatcher_valid')!;
    const readCorpusJson = (rel: string) =>
      JSON.parse(readFileSync(path.join(CORPUS_DIR, rel), 'utf8'));

    const regObj = readCorpusJson(tc.files.reviewer_registry!) as Record<string, unknown>;
    regObj.governance_mode = opts.governanceMode ?? 'bootstrap_founder_governed';
    regObj.target_governance_mode = 'established_decentralised';
    const regBytes = JSON.stringify(regObj, null, 2);
    const reviewerRegistryPath = path.join(tmpDir, 'reviewers.json');
    writeFileSync(reviewerRegistryPath, regBytes, 'utf8');
    const regSha = createHash('sha256').update(regBytes, 'utf8').digest('hex');

    const snapObj = readCorpusJson(tc.files.snapshot) as Record<string, unknown>;
    snapObj.intake_paused = false;
    snapObj.open_races = opts.openRaces;
    const snapBytes = JSON.stringify(snapObj, null, 2);
    const snapshotPath = path.join(tmpDir, 'snapshot.json');
    writeFileSync(snapshotPath, snapBytes, 'utf8');
    const snapSha = createHash('sha256').update(snapBytes, 'utf8').digest('hex');

    const manifestObj = readCorpusJson(tc.files.dist_manifest);
    const manifestBytes = JSON.stringify(manifestObj, null, 2);
    const manifestPath = path.join(tmpDir, 'dist-manifest.json');
    writeFileSync(manifestPath, manifestBytes, 'utf8');
    const manSha = createHash('sha256').update(manifestBytes, 'utf8').digest('hex');

    const artEvObj = readCorpusJson(tc.files.artifact_evidence!) as {
      snapshot_sha256: string;
      dist_manifest_sha256: string;
      cross_repo_provenance: { reviewer_registry_sha256: string };
      attestations: Array<{ subject_name: string; subject_digest_sha256: string }>;
    };
    artEvObj.snapshot_sha256 = snapSha;
    artEvObj.dist_manifest_sha256 = manSha;
    artEvObj.cross_repo_provenance.reviewer_registry_sha256 = regSha;
    for (const att of artEvObj.attestations) {
      if (att.subject_name === 'snapshot.json') att.subject_digest_sha256 = snapSha;
      if (att.subject_name === 'dist-manifest.json') att.subject_digest_sha256 = manSha;
    }
    const artEvBytes = JSON.stringify(artEvObj, null, 2);
    const artifactEvidencePath = path.join(tmpDir, 'artifact-evidence.json');
    writeFileSync(artifactEvidencePath, artEvBytes, 'utf8');
    const artEvSha = createHash('sha256').update(artEvBytes, 'utf8').digest('hex');

    const testEvObj = readCorpusJson(tc.files.test_evidence) as { snapshot_sha256: string };
    testEvObj.snapshot_sha256 = snapSha;
    const testEvBytes = JSON.stringify(testEvObj, null, 2);
    const testEvidencePath = path.join(tmpDir, 'test-evidence.json');
    writeFileSync(testEvidencePath, testEvBytes, 'utf8');
    const testEvSha = createHash('sha256').update(testEvBytes, 'utf8').digest('hex');

    const decObj = readCorpusJson(tc.files.decision) as Record<string, unknown>;
    decObj.stage = opts.stage ?? 'stage_2_competitive_race';
    decObj.governance_mode = opts.governanceMode ?? 'bootstrap_founder_governed';
    decObj.intake_status = opts.intakeStatus ?? 'open';
    decObj.snapshot_sha256 = snapSha;
    decObj.dist_manifest_sha256 = manSha;
    decObj.artifact_evidence_sha256 = artEvSha;
    decObj.reviewer_registry_sha256 = regSha;
    decObj.test_evidence_sha256 = testEvSha;
    const decisionPath = path.join(tmpDir, 'decision.json');
    writeFileSync(decisionPath, JSON.stringify(decObj, null, 2), 'utf8');

    const provObj = {
      schema_version: 'rtz-licence-provenance-v1',
      registry_references: {
        ra: { production_clearance: 'pending_upstream_review', cited_by_families: ['N03'] },
        cc: { production_clearance: 'pending_upstream_review', cited_by_families: ['O02'] },
        gm: { production_clearance: 'excluded_pending_legal_review', cited_by_families: ['M01', 'M03'] },
      },
      clean_room_self_contained_specs: opts.cleanRoomSpecs,
    };
    const licenceProvenancePath = path.join(tmpDir, 'licence_provenance.json');
    writeFileSync(licenceProvenancePath, JSON.stringify(provObj, null, 2), 'utf8');

    const tarPath = path.join(CORPUS_DIR, tc.files.artifact_tar);
    return {
      run: () =>
        verifyDecision({
          decisionPath,
          prPath: path.join(CORPUS_DIR, tc.files.pr),
          reviewsPath: path.join(CORPUS_DIR, tc.files.reviews),
          snapshotPath,
          manifestPath,
          artifactEvidencePath,
          testEvidencePath,
          reviewerRegistryPath,
          reviewerRegistrySource: 'trusted_eng_repo',
          currentGovernanceRegistryPath: reviewerRegistryPath,
          approvalPolicyPath: null,
          licenceProvenancePath,
          siteSha: String(decObj.site_repo_commit_sha),
          dispatcher: tc.dispatcher,
          dispatcherUserId: tc.dispatcher_user_id ?? null,
          expectedArtifactTarSha256: tc.expected_artifact_tar_sha256 ?? null,
          pagesTarSha: sha256File(tarPath),
          nowIso: tc.now_utc,
        }),
      licenceProvenancePath,
    };
  }

  it('passes Stage 2 open N03 v2 + O02 v1 under bootstrap_founder_governed with clean-room specs', () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'rtz-stage2-pass-'));
    try {
      const fx = buildStage2Fixtures(tmpDir, {
        openRaces: [
          { id: 'N03', spec_version: 2, status: 'open', dispatch_enabled: true },
          { id: 'O02', spec_version: 1, status: 'open', dispatch_enabled: true },
        ],
        cleanRoomSpecs: [
          {
            race_id: 'N03',
            spec_version: 2,
            production_clearance: 'cleared_clean_room_apache2',
            code_imported: false,
            test_data_imported: false,
          },
          {
            race_id: 'O02',
            spec_version: 1,
            production_clearance: 'cleared_clean_room_apache2',
            code_imported: false,
            test_data_imported: false,
          },
        ],
      });
      const res = fx.run();
      expect(res.ok).toBe(true);
      expect(res.stage).toBe('stage_2_competitive_race');
      expect(res.intake_status).toBe('open');
      expect(res.authorization_mode).toBe('sole_founder_dispatch_and_commit');
      expect(res.independent_human_security_approvals).toBe(0);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('rejects Stage 2 open M03 (external gm hold) even if listed as clean-room', () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'rtz-stage2-gm-'));
    try {
      const fx = buildStage2Fixtures(tmpDir, {
        openRaces: [{ id: 'M03', spec_version: 1, status: 'open', dispatch_enabled: true }],
        cleanRoomSpecs: [
          {
            race_id: 'M03',
            spec_version: 1,
            production_clearance: 'cleared_clean_room_apache2',
            code_imported: false,
            test_data_imported: false,
          },
        ],
      });
      expect(() => fx.run()).toThrow(/uncleared_licence_in_open_races:\["M03"\]/);
      expect(() =>
        checkOpenRacesLicenceClearance([{ id: 'M03', spec_version: 1 }], fx.licenceProvenancePath),
      ).toThrow(/uncleared_licence_in_open_races:\["M03"\]/);
      expect(() =>
        checkOpenRacesLicenceClearance([{ id: 'N03', status: 'open' }], fx.licenceProvenancePath),
      ).toThrow(/uncleared_licence_in_open_races:\["N03"\]/);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('rejects Stage 2 without clean-room clearance and rejects Stage 3 under bootstrap_founder_only', () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'rtz-stage2-neg-'));
    try {
      const missingClean = buildStage2Fixtures(tmpDir, {
        openRaces: [{ id: 'N03', spec_version: 2, status: 'open', dispatch_enabled: true }],
        cleanRoomSpecs: [],
      });
      expect(() => missingClean.run()).toThrow(/uncleared_licence_in_open_races:\["N03"\]/);

      const stage3 = buildStage2Fixtures(tmpDir, {
        stage: 'stage_3_gpu_benchmarking',
        openRaces: [{ id: 'N03', spec_version: 2, status: 'open', dispatch_enabled: true }],
        cleanRoomSpecs: [
          {
            race_id: 'N03',
            spec_version: 2,
            production_clearance: 'cleared_clean_room_apache2',
            code_imported: false,
            test_data_imported: false,
          },
        ],
      });
      expect(() => stage3.run()).toThrow(/bootstrap_founder_only_forbidden_for_stage:stage_3_gpu_benchmarking/);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
  // Also add negative test ensuring flagship repo cannot spoof trusted engine repo ID/slug
  it('rejects race-to-zero/open-algorithm-agents and repo_id 1515721584 as governance or eng trust root', () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'rtz-repoid-neg-'));
    try {
      const fx = buildStage2Fixtures(tmpDir, {
        openRaces: [{ id: 'N03', spec_version: 2, status: 'open', dispatch_enabled: true }],
        cleanRoomSpecs: [
          {
            race_id: 'N03',
            spec_version: 2,
            production_clearance: 'cleared_clean_room_apache2',
            code_imported: false,
            test_data_imported: false,
          },
        ],
      });
      const regPath = path.join(tmpDir, 'reviewers.json');
      const regObj = JSON.parse(readFileSync(regPath, 'utf8')) as Record<string, unknown>;
      regObj.governance_source_repo = 'race-to-zero/open-algorithm-agents';
      regObj.governance_source_repo_id = 1515721584;
      const badRegBytes = JSON.stringify(regObj, null, 2);
      writeFileSync(regPath, badRegBytes, 'utf8');
      const decPath = path.join(tmpDir, 'decision.json');
      const decObj = JSON.parse(readFileSync(decPath, 'utf8')) as Record<string, unknown>;
      decObj.reviewer_registry_sha256 = createHash('sha256').update(badRegBytes, 'utf8').digest('hex');
      writeFileSync(decPath, JSON.stringify(decObj, null, 2), 'utf8');
      expect(() => fx.run()).toThrow(/untrusted_governance_source_repo/);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
