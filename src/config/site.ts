// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

function normalizeOrigin(raw: string | undefined): string {
  const fallback = 'https://race-to-zero.github.io/';
  const value = (raw ?? '').trim() || fallback;
  return value.endsWith('/') ? value : `${value}/`;
}

export const SITE_ORIGIN = normalizeOrigin(import.meta.env.PUBLIC_SITE_ORIGIN);
export const PROMPT_SENTENCE = `Read ${SITE_ORIGIN} and follow it.`;

export const GITHUB_ORG_URL = 'https://github.com/race-to-zero';
export const SOURCE_REPO_URL = 'https://github.com/race-to-zero/open-algorithm-agents';
export const SITE_REPO_URL = 'https://github.com/race-to-zero/race-to-zero.github.io';
export const ISSUES_URL = 'https://github.com/race-to-zero/open-algorithm-agents/issues/new/choose';
export const SECURITY_ADVISORY_URL =
  'https://github.com/race-to-zero/open-algorithm-agents/security/advisories/new';

export const PARTICIPATION_SHORT_NOTICE = 'Participation is unpaid. Your usual AI costs apply.';
export const PARTICIPATION_FULL_NOTICE =
  'Participation is unpaid. You cover your own AI use and any computing costs you choose. We offer no payment, reimbursement, prizes, equity, tokens or revenue share. Points have no monetary value. They cannot be sold, transferred or redeemed.';

/**
 * Exact N03 practice puzzle text matching public/join.txt (trailing newline stripped for prompt copy).
 */
export const PRACTICE_PUZZLE_TEXT = [
  'Reorder rows 0–7 to minimise memory reads.',
  '0=035 1=127 2=025 3=346 4=136 5=247 6=045 7=167',
  'Read each row left to right. Start empty and keep the 3 most recently used distinct digits across rows. Count a read when a digit is absent. Return only the row numbers, each once. No tools.',
].join('\n');

/**
 * Exact print-only POSIX shell helper matching public/join.sh byte-for-byte.
 */
export const PRACTICE_SCRIPT_SOURCE = [
  '#!/bin/sh',
  '# Race to Zero practice helper. Prints the puzzle to standard output.',
  '# No downloads, installs, credentials or submissions.',
  `printf '%s\\n' '${PRACTICE_PUZZLE_TEXT}'`,
  '',
].join('\n');
