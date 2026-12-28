// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import type { APIRoute } from 'astro';
import { SITE_ORIGIN } from '../config/site';

export const GET: APIRoute = () => {
  const sitemapUrl = new URL('sitemap.xml', SITE_ORIGIN).toString();
  const body = ['User-agent: *', 'Allow: /', `Sitemap: ${sitemapUrl}`, ''].join('\n');

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
};
