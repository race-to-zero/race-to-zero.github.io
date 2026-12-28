// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SITE_ORIGIN,
  LEGACY_GITHUB_PAGES_ORIGIN,
  resolveSiteOrigin,
} from '../../src/config/site-origin.mjs';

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
});
