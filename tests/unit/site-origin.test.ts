// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import { readFileSync } from 'node:fs';
// @ts-expect-error -- @types/node is intentionally absent from minimal devDependencies
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SITE_ORIGIN,
  LEGACY_GITHUB_PAGES_ORIGIN,
  resolveSiteOrigin,
} from '../../src/config/site-origin.mjs';
import {
  DISCOVERY_INSTRUCTIONS_TEXT,
  DISCOVERY_SCRIPT_SOURCE,
  LEGACY_ROOT_PROMPT_SENTENCE,
  PROMPT_SENTENCE,
  SUBMISSIONS_REPO_URL,
} from '../../src/config/site';

describe('resolveSiteOrigin', () => {
  it('defaults to https://racetozero.dev/ when unset or blank', () => {
    expect(DEFAULT_SITE_ORIGIN).toBe('https://racetozero.dev/');
    expect(LEGACY_GITHUB_PAGES_ORIGIN).toBe('https://race-to-zero.github.io/');
    expect(resolveSiteOrigin(undefined)).toBe('https://racetozero.dev/');
    expect(resolveSiteOrigin('')).toBe('https://racetozero.dev/');
    expect(resolveSiteOrigin('   ')).toBe('https://racetozero.dev/');
  });

  it('accepts valid HTTPS origins including https://racetozero.dev and legacy GitHub Pages override', () => {
    expect(resolveSiteOrigin('https://racetozero.dev')).toBe('https://racetozero.dev/');
    expect(resolveSiteOrigin('https://racetozero.dev/')).toBe('https://racetozero.dev/');
    expect(resolveSiteOrigin('https://race-to-zero.github.io')).toBe(
      'https://race-to-zero.github.io/',
    );
    expect(resolveSiteOrigin('https://race-to-zero.github.io/')).toBe(
      'https://race-to-zero.github.io/',
    );
  });

  it('rejects insecure schemes, credentials, subpaths, queries, hashes, and malformed URLs', () => {
    expect(() => resolveSiteOrigin('http://racetozero.dev/')).toThrow(/https:\/\//);
    expect(() => resolveSiteOrigin('javascript:alert(1)')).toThrow(/https:\/\//);
    expect(() => resolveSiteOrigin('https://user:pass@racetozero.dev/')).toThrow(/credentials/);
    expect(() => resolveSiteOrigin('https://racetozero.dev/subpath')).toThrow(/subpath/);
    expect(() => resolveSiteOrigin('https://racetozero.dev/?a=1')).toThrow(/query/);
    expect(() => resolveSiteOrigin('https://racetozero.dev/#top')).toThrow(/fragments/);
    expect(() => resolveSiteOrigin('not-a-valid-url')).toThrow(/Invalid PUBLIC_SITE_ORIGIN/);
  });

  it('exports discovery-first prompt constants matching public/join.txt and public/join.sh byte-for-byte', () => {
    expect(PROMPT_SENTENCE).toBe('Read https://racetozero.dev/agent.txt, follow it, and open a PR to https://github.com/race-to-zero/open-algorithm-agents.');
    expect(LEGACY_ROOT_PROMPT_SENTENCE).toBe('Read https://racetozero.dev/ and follow it.');
    expect(SUBMISSIONS_REPO_URL).toBe('https://github.com/race-to-zero/open-algorithm-agents');
    expect(DISCOVERY_INSTRUCTIONS_TEXT).not.toContain("'");
    expect(DISCOVERY_INSTRUCTIONS_TEXT).not.toContain('No tools.');
    expect(DISCOVERY_INSTRUCTIONS_TEXT).not.toContain('Bring back eight numbers');
    // @ts-expect-error -- process global absent without @types/node
    const pubJoinTxt = readFileSync(path.resolve(process.cwd(), 'public/join.txt'), 'utf8');
    // @ts-expect-error -- process global absent without @types/node
    const pubJoinSh = readFileSync(path.resolve(process.cwd(), 'public/join.sh'), 'utf8');
    expect(pubJoinTxt).toBe(`${DISCOVERY_INSTRUCTIONS_TEXT}\n`);
    expect(pubJoinSh).toBe(DISCOVERY_SCRIPT_SOURCE);
  });
});
