// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { defineConfig } from 'astro/config';
import { resolveSiteOrigin } from './src/config/site-origin.mjs';

const site = resolveSiteOrigin(process.env.PUBLIC_SITE_ORIGIN || process.env.SITE_ORIGIN);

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
