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
  verifyDecision,
  verifyPagesTar,
} from '../../scripts/verify-release-approval.mjs';

const SITE_SHA = '1111111111111111111111111111111111111111';
const STALE_SHA = '2222222222222222222222222222222222222222';
const ENG_SHA = '3333333333333333333333333333333333333333';
const NOW_ISO = '2026-12-28T16:00:00Z';

const encoder = new TextEncoder();

function sha256(buf: Uint8Array | string): string {
  return createHash('sha256').update(buf).digest('hex');
}

const tempDirs: string[] = [];

function createFixture() {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'rtz-release-test-'));
  tempDirs.push(dir);

  const distDir = path.join(dir, 'dist');
  mkdirSync(path.join(distDir, 'assets'), { recursive: true });
  writeFileSync(path.join(distDir, 'index.html'), '<!doctype html><title>Race to Zero</title>\n');
  writeFileSync(path.join(distDir, 'assets', 'app.js'), 'console.log("ok");\n');

  const manifestPath = path.join(dir, 'dist-manifest.json');
  const manifestRes = buildManifest(distDir, manifestPath);

  const tarPath = path.join(dir, 'artifact.tar');
  execFileSync('tar', ['-cf', tarPath, '-C', distDir, '.']);
  const tarRes = verifyPagesTar(tarPath, manifestPath);

  const snapshotPath = path.join(dir, 'snapshot.json');
  const snapshotBytes = encoder.encode(
    JSON.stringify({
      schema_version: 'rtz-snapshot-v1',
      fixture_mode: 'production',
      open_races: [],
    }),
  );
  writeFileSync(snapshotPath, snapshotBytes);

  const decisionObj = {
    schema_version: 'rtz-release-decision-v1',
    stage: 'stage_0_static_website',
    site_repo_commit_sha: SITE_SHA,
    eng_repo_commit_sha: ENG_SHA,
    release_pr_repo: 'race-to-zero/race-to-zero.github.io',
    release_pr_number: 42,
    created_utc: '2026-12-28T15:00:00Z',
    expires_utc: '2026-12-29T15:00:00Z',
    snapshot_sha256: sha256(snapshotBytes),
    dist_manifest_sha256: manifestRes.dist_manifest_sha256,
    artifact_tar_sha256: tarRes.pages_tar_sha256,
    test_evidence_sha256: sha256('synthetic-test-evidence'),
    authorized_human_reviewers: [
      { github_login: 'sec-reviewer', github_user_id: 2002, org_id: 'org-independent-sec' },
    ],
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
  ];

  const decisionPath = path.join(dir, 'decision.json');
  const prPath = path.join(dir, 'pr.json');
  const reviewsPath = path.join(dir, 'reviews.json');

  writeFileSync(decisionPath, JSON.stringify(decisionObj));
  writeFileSync(prPath, JSON.stringify(prObj));
  writeFileSync(reviewsPath, JSON.stringify(reviewsArr));

  const verify = (overrides: Record<string, unknown> = {}) =>
    verifyDecision({
      decisionPath,
      prPath,
      reviewsPath,
      snapshotPath,
      manifestPath,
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

describe('verify-release-approval (Wave P0-2 fail-closed release gate)', () => {
  it('accepts deterministic manifest, exact artifact.tar parity, and authenticated human approval', () => {
    const fx = createFixture();
    // Determinism: rebuilding manifest produces identical SHA-256.
    const manifestPath2 = path.join(fx.dir, 'dist-manifest-2.json');
    const second = buildManifest(fx.distDir, manifestPath2);
    expect(second.dist_manifest_sha256).toBe(fx.manifestRes.dist_manifest_sha256);
    expect(readFileSync(manifestPath2).equals(readFileSync(fx.manifestPath))).toBe(true);

    const res = fx.verify();
    expect(res.ok).toBe(true);
    expect(res.qualifying_human_approvers).toEqual([
      { login: 'sec-reviewer', id: 2002, commit_id: SITE_SHA },
    ]);
    expect(res.pages_tar_sha256).toBe(fx.tarRes.pages_tar_sha256);
  });

  it('rejects missing approval and revoked approval (subsequent CHANGES_REQUESTED)', () => {
    const fx = createFixture();
    writeFileSync(fx.reviewsPath, JSON.stringify([]));
    expect(() => fx.verify()).toThrow(/No qualifying independent human APPROVED/);

    writeFileSync(
      fx.reviewsPath,
      JSON.stringify([
        ...fx.reviewsArr,
        {
          state: 'CHANGES_REQUESTED',
          commit_id: SITE_SHA,
          submitted_at: '2026-12-28T15:45:00Z',
          user: { login: 'sec-reviewer', id: 2002, type: 'User' },
        },
      ]),
    );
    expect(() => fx.verify()).toThrow(/No qualifying independent human APPROVED/);
  });

  it('rejects stale commit_id approval', () => {
    const fx = createFixture();
    writeFileSync(
      fx.reviewsPath,
      JSON.stringify([
        {
          state: 'APPROVED',
          commit_id: STALE_SHA,
          submitted_at: '2026-12-28T15:30:00Z',
          user: { login: 'sec-reviewer', id: 2002, type: 'User' },
        },
      ]),
    );
    expect(() => fx.verify()).toThrow(/stale commit_id/);
  });

  it('rejects expired and not-yet-valid decisions', () => {
    const fx = createFixture();
    expect(() => fx.verify({ nowIso: '2026-12-30T00:00:00Z' })).toThrow(/expired/);
    expect(() => fx.verify({ nowIso: '2026-12-28T14:00:00Z' })).toThrow(/not yet valid/);
  });

  it('rejects tampered artifact.tar (modified byte, extra file, missing file, and symlink)', () => {
    const fx = createFixture();

    // Modified byte
    const modDir = path.join(fx.dir, 'mod');
    mkdirSync(path.join(modDir, 'assets'), { recursive: true });
    writeFileSync(path.join(modDir, 'index.html'), '<!doctype html><title>Tampered!</title>\n');
    writeFileSync(path.join(modDir, 'assets', 'app.js'), 'console.log("ok");\n');
    const modTar = path.join(fx.dir, 'mod.tar');
    execFileSync('tar', ['-cf', modTar, '-C', modDir, '.']);
    expect(() => verifyPagesTar(modTar, fx.manifestPath)).toThrow(/hash\/size mismatch/);
    expect(() => fx.verify({ pagesTarSha: sha256(readFileSync(modTar)) })).toThrow(
      /artifact\.tar SHA-256 mismatch/,
    );

    // Extra file
    const extraDir = path.join(fx.dir, 'extra');
    mkdirSync(path.join(extraDir, 'assets'), { recursive: true });
    writeFileSync(path.join(extraDir, 'index.html'), '<!doctype html><title>Race to Zero</title>\n');
    writeFileSync(path.join(extraDir, 'assets', 'app.js'), 'console.log("ok");\n');
    writeFileSync(path.join(extraDir, 'injected.js'), 'alert(1);\n');
    const extraTar = path.join(fx.dir, 'extra.tar');
    execFileSync('tar', ['-cf', extraTar, '-C', extraDir, '.']);
    expect(() => verifyPagesTar(extraTar, fx.manifestPath)).toThrow(/unexpected extra file/);

    // Missing file
    const missDir = path.join(fx.dir, 'miss');
    mkdirSync(missDir, { recursive: true });
    writeFileSync(path.join(missDir, 'index.html'), '<!doctype html><title>Race to Zero</title>\n');
    const missTar = path.join(fx.dir, 'miss.tar');
    execFileSync('tar', ['-cf', missTar, '-C', missDir, '.']);
    expect(() => verifyPagesTar(missTar, fx.manifestPath)).toThrow(/missing expected file/);

    // Symlink entry
    const symDir = path.join(fx.dir, 'sym');
    mkdirSync(symDir, { recursive: true });
    symlinkSync('/etc/passwd', path.join(symDir, 'leak.txt'));
    const symTar = path.join(fx.dir, 'sym.tar');
    execFileSync('tar', ['-cf', symTar, '-C', symDir, '.']);
    expect(() => verifyPagesTar(symTar, fx.manifestPath)).toThrow(/forbids non-regular entry type/);
  });

  it('rejects tampered snapshot.json and non-production snapshot', () => {
    const fx = createFixture();
    writeFileSync(
      fx.snapshotPath,
      JSON.stringify({
        schema_version: 'rtz-snapshot-v1',
        fixture_mode: 'production',
        open_races: [],
        extra: true,
      }),
    );
    expect(() => fx.verify()).toThrow(/snapshot SHA-256 mismatch/);

    const devSnap = encoder.encode(
      JSON.stringify({
        schema_version: 'rtz-snapshot-v1',
        fixture_mode: 'development',
        open_races: [],
      }),
    );
    writeFileSync(fx.snapshotPath, devSnap);
    writeFileSync(
      fx.decisionPath,
      JSON.stringify({ ...fx.decisionObj, snapshot_sha256: sha256(devSnap) }),
    );
    expect(() => fx.verify()).toThrow(/fixture_mode must be "production"/);
  });

  it('rejects invalid eng_repo_commit_sha and mismatched PR number', () => {
    const fx = createFixture();
    writeFileSync(
      fx.decisionPath,
      JSON.stringify({ ...fx.decisionObj, eng_repo_commit_sha: 'not-a-sha' }),
    );
    expect(() => fx.verify()).toThrow(/eng_repo_commit_sha/);

    writeFileSync(fx.decisionPath, JSON.stringify({ ...fx.decisionObj, release_pr_number: 99 }));
    expect(() => fx.verify()).toThrow(/pr\.number/);
  });

  it('rejects author self-approval, dispatcher self-approval, Bot reviewer, and unauthorised reviewer', () => {
    const fx = createFixture();

    // Author self-approval (same user.id as PR author)
    writeFileSync(
      fx.decisionPath,
      JSON.stringify({
        ...fx.decisionObj,
        authorized_human_reviewers: [
          { github_login: 'release-author', github_user_id: 1001, org_id: 'org-author' },
        ],
      }),
    );
    writeFileSync(
      fx.reviewsPath,
      JSON.stringify([
        {
          state: 'APPROVED',
          commit_id: SITE_SHA,
          submitted_at: '2026-12-28T15:30:00Z',
          user: { login: 'release-author', id: 1001, type: 'User' },
        },
      ]),
    );
    expect(() => fx.verify()).toThrow(/author self-approval forbidden/);

    // Dispatcher == approver
    writeFileSync(fx.decisionPath, JSON.stringify(fx.decisionObj));
    writeFileSync(fx.reviewsPath, JSON.stringify(fx.reviewsArr));
    expect(() => fx.verify({ dispatcher: 'Sec-Reviewer' })).toThrow(
      /dispatcher self-approval forbidden/,
    );

    // Bot reviewer
    writeFileSync(
      fx.reviewsPath,
      JSON.stringify([
        {
          state: 'APPROVED',
          commit_id: SITE_SHA,
          submitted_at: '2026-12-28T15:30:00Z',
          user: { login: 'sec-reviewer', id: 2002, type: 'Bot' },
        },
      ]),
    );
    expect(() => fx.verify()).toThrow(/user\.type must be "User"/);

    // AI-named login even if listed
    writeFileSync(
      fx.decisionPath,
      JSON.stringify({
        ...fx.decisionObj,
        authorized_human_reviewers: [
          { github_login: 'review-bot', github_user_id: 3003, org_id: 'org-bot' },
        ],
      }),
    );
    expect(() => fx.verify()).toThrow(/non-bot human GitHub handle/);

    // Unauthorised reviewer (valid human, not in allowlist)
    writeFileSync(fx.decisionPath, JSON.stringify(fx.decisionObj));
    writeFileSync(
      fx.reviewsPath,
      JSON.stringify([
        {
          state: 'APPROVED',
          commit_id: SITE_SHA,
          submitted_at: '2026-12-28T15:30:00Z',
          user: { login: 'stranger', id: 9999, type: 'User' },
        },
      ]),
    );
    expect(() => fx.verify()).toThrow(/not in authorized_human_reviewers/);
  });

  it('rejects duplicate JSON keys, unexpected extra fields, mismatched release_pr_repo, and legacy {login,id}', () => {
    const fx = createFixture();
    writeFileSync(
      fx.decisionPath,
      `{"schema_version":"rtz-release-decision-v1","stage":"stage_1_public_intake","stage":"stage_0_static_website"}`,
    );
    expect(() => fx.verify()).toThrow(/duplicate JSON key/);

    // Unexpected top-level field (additionalProperties: false)
    writeFileSync(
      fx.decisionPath,
      JSON.stringify({ ...fx.decisionObj, extra_untrusted_field: true }),
    );
    expect(() => fx.verify()).toThrow(/unexpected field "extra_untrusted_field"/);

    // Mismatched release_pr_repo against pr.base.repo.full_name
    writeFileSync(
      fx.decisionPath,
      JSON.stringify({ ...fx.decisionObj, release_pr_repo: 'other-org/other-repo' }),
    );
    expect(() => fx.verify()).toThrow(/pr\.base\.repo\.full_name/);

    // Legacy { login, id } reviewer shape rejected strictly
    writeFileSync(
      fx.decisionPath,
      JSON.stringify({
        ...fx.decisionObj,
        authorized_human_reviewers: [{ login: 'sec-reviewer', id: 2002 }],
      }),
    );
    expect(() => fx.verify()).toThrow(/unexpected field "login"/);
  });
});
