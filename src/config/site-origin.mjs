// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

export const DEFAULT_SITE_ORIGIN = 'https://racetozero.dev/';
export const LEGACY_GITHUB_PAGES_ORIGIN = 'https://race-to-zero.github.io/';

/**
 * Strictly validates and normalizes a configured public HTTPS origin
 * (e.g. "https://racetozero.dev" -> "https://racetozero.dev/").
 * Falls back to DEFAULT_SITE_ORIGIN only when input is unset or blank;
 * throws on insecure schemes, credentials, subpaths, query strings, hashes, or malformed URLs.
 *
 * @param {string | undefined} raw
 * @returns {string}
 */
export function resolveSiteOrigin(raw) {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return DEFAULT_SITE_ORIGIN;

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid PUBLIC_SITE_ORIGIN URL: ${JSON.stringify(trimmed)}`);
  }

  if (parsed.protocol !== 'https:') {
    throw new Error(`PUBLIC_SITE_ORIGIN must use https:// (got ${JSON.stringify(parsed.protocol)})`);
  }
  if (parsed.username !== '' || parsed.password !== '') {
    throw new Error('PUBLIC_SITE_ORIGIN must not contain credentials.');
  }
  if (parsed.search !== '' || parsed.hash !== '') {
    throw new Error('PUBLIC_SITE_ORIGIN must not contain query parameters or fragments.');
  }
  if (parsed.pathname !== '/' && parsed.pathname !== '') {
    throw new Error(`PUBLIC_SITE_ORIGIN must be an origin without a subpath (got ${JSON.stringify(parsed.pathname)})`);
  }
  if (!parsed.hostname) {
    throw new Error('PUBLIC_SITE_ORIGIN must include a valid hostname.');
  }
  return `${parsed.origin}/`;
}
