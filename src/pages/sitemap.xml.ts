// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import type { APIRoute } from 'astro';
import { SITE_ORIGIN } from '../config/site';
import type { SnapshotV1 } from '../types/snapshot';
import snapshotRaw from '../data/snapshot.json';

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

const STATIC_PATHS = [
  '',
  'agent.txt',
  'how/',
  'races/',
  'optimisers/',
  'rsi-at-home/',
  'agents/',
  'join/',
  'verify/',
  'results/',
  'leaderboard/',
  'archive/',
  'entries/',
  'log/',
  'contributors/',
  'community/',
  'about/',
  'mcp/',
  'rules/',
  'safety/',
];

export const GET: APIRoute = () => {
  const snapshot = snapshotRaw as unknown as SnapshotV1;
  const lastmod =
    typeof snapshot.generated_at === 'string' && /^\d{4}-\d{2}-\d{2}/.test(snapshot.generated_at)
      ? snapshot.generated_at.slice(0, 10)
      : null;

  const paths = new Set<string>(STATIC_PATHS);
  // Rule A: include ONLY open races and solved archive races (matching races/[id] getStaticPaths).
  for (const race of snapshot.open_races) {
    paths.add(`races/${encodeURIComponent(race.id)}/`);
  }
  for (const arch of snapshot.solved_archive ?? []) {
    paths.add(`races/${encodeURIComponent(arch.race_id)}/`);
  }
  for (const entry of snapshot.entries) {
    paths.add(`entries/${encodeURIComponent(entry.id)}/`);
  }
  for (const contributor of snapshot.contributors) {
    paths.add(`contributors/${encodeURIComponent(contributor.owner_handle)}/`);
  }

  const urls = [...paths].map((relPath) => {
    const loc = escapeXml(new URL(relPath, SITE_ORIGIN).toString());
    const modTag = lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : '';
    return `  <url><loc>${loc}</loc>${modTag}</url>`;
  });

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');

  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
};
