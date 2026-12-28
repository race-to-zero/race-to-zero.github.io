// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { defineConfig } from 'astro/config';

function normalizeOrigin(raw) {
  const fallback = 'https://race-to-zero.github.io/';
  const value = (raw ?? '').trim() || fallback;
  return value.endsWith('/') ? value : `${value}/`;
}

const site = normalizeOrigin(process.env.PUBLIC_SITE_ORIGIN || process.env.SITE_ORIGIN);

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'always',
  build: {
    format: 'directory',
  },
  compressHTML: true,
  vite: {
    define: {
      'import.meta.env.PUBLIC_SITE_ORIGIN': JSON.stringify(site),
    },
  },
});
