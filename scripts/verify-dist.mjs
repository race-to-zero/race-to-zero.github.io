#!/usr/bin/env node
// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Post-build verification gate for dist/.
 * Enforces helper integrity, licence retention, no-JS root puzzle presence,
 * configured prompt URL consistency, absence of dev fixtures or forbidden files,
 * and prints compressed (gzip) asset sizes vs the 500 KB budget.
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { resolveSiteOrigin } from '../src/config/site-origin.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SITE_ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(SITE_ROOT, 'dist');
const PUBLIC_DIR = path.join(SITE_ROOT, 'public');

const BUDGET_BYTES = 500 * 1024; // 500 KB (512,000 bytes)

const errors = [];

function fail(msg) {
  errors.push(msg);
}

function walkFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function validateJoinShTemplate(scriptText) {
  // Strictly allow: shebang line, comment-only lines, and exactly one
  // literal printf '%s\n' '<text without single quotes>' command.
  const match =
    /^#!\/bin\/sh\n(?:#[^\n]*\n)*printf '%s\\n' '([^']*)'\n$/.exec(scriptText);
  if (!match) {
    return 'join.sh does not match the strict single-literal POSIX printf template';
  }
  const payload = match[1];
  for (const tok of [
    '|', '&&', '||', ';', '`', '$(', '>', '<',
    'curl', 'wget', 'eval', 'exec', 'source', 'bash',
    'python', 'node', 'chmod', 'ssh', 'nc ', 'rm ',
  ]) {
    if (payload.includes(tok)) {
      return `join.sh payload contains forbidden shell construct ${JSON.stringify(tok)}`;
    }
  }
  return null;
}

function decodeHtmlMinimal(text) {
  return text
    .replaceAll('&ndash;', '–')
    .replaceAll('&#8211;', '–')
    .replaceAll('&#x2013;', '–')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'");
}

function gzipSize(filePath) {
  return gzipSync(readFileSync(filePath), { level: 9 }).length;
}

if (!existsSync(DIST_DIR)) {
  console.error('[verify-dist] ERROR: dist/ does not exist. Run astro build first.');
  process.exit(1);
}

// 1. Verify join.txt and join.sh byte equality + strict template.
for (const name of ['join.txt', 'join.sh']) {
  const pubFile = path.join(PUBLIC_DIR, name);
  const distFile = path.join(DIST_DIR, name);
  if (!existsSync(pubFile)) {
    fail(`Missing source helper public/${name}`);
    continue;
  }
  if (!existsSync(distFile)) {
    fail(`Missing built helper dist/${name}`);
    continue;
  }
  const pubBytes = readFileSync(pubFile);
  const distBytes = readFileSync(distFile);
  if (!pubBytes.equals(distBytes)) {
    fail(`dist/${name} does not match public/${name} byte-for-byte`);
  }
}

const distJoinSh = path.join(DIST_DIR, 'join.sh');
if (existsSync(distJoinSh)) {
  const templateErr = validateJoinShTemplate(readFileSync(distJoinSh, 'utf8'));
  if (templateErr) {
    fail(templateErr);
  }
}

// 2. Verify OFL font licence files exist.
for (const rel of ['fonts/OFL-SpaceGrotesk.txt', 'fonts/roboto/OFL.txt']) {
  const full = path.join(DIST_DIR, rel);
  if (!existsSync(full) || statSync(full).size === 0) {
    fail(`Missing or empty font licence file: dist/${rel}`);
  }
}

// 2b. Verify removed /practice/ silo is absent from dist/.
if (existsSync(path.join(DIST_DIR, 'practice'))) {
  fail('Removed /practice/ silo must not be emitted in dist/practice');
}

// 3. Scan every file in dist/ for forbidden filenames, extensions, and dev-fixture markers.
const allDistFiles = walkFiles(DIST_DIR);
const FORBIDDEN_EXTENSIONS = new Set([
  '.zip',
  '.lean',
  '.olean',
  '.bean',
  '.gbean',
  '.cbean',
  '.pem',
  '.key',
  '.sk',
]);
const FORBIDDEN_NAME_PATTERNS = [
  /Race-to-Zero-Preview/i,
  /Race-to-Zero-Handoff/i,
  /dev-fixtures/i,
  /^\.env(\.|$)/i,
];
const TEXT_EXTENSIONS = new Set([
  '.html',
  '.json',
  '.js',
  '.mjs',
  '.css',
  '.txt',
  '.xml',
  '.svg',
]);
// Note: @demo-a and @demo-b are reserved example labels and are not treated as dev-fixture leaks.
const FORBIDDEN_CONTENT_PATTERNS = [
  { label: 'development_only marker', regex: /development_only/ },
  { label: 'fixture_mode development_only', regex: /"fixture_mode"\s*:\s*"development_only"/ },
  { label: 'dev-fixtures reference', regex: /dev-fixtures/i },
  { label: 'dev-fixture marker', regex: /dev-fixture/i },
  { label: 'fixture-entry- marker', regex: /fixture-entry-/i },
  { label: 'Race-to-Zero-Preview reference', regex: /Race-to-Zero-Preview/i },
  { label: 'Race-to-Zero-Handoff reference', regex: /Race-to-Zero-Handoff/i },
];

const LOCALHOST_URL_PATTERN = /https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\b/i;
const EXTERNAL_SCRIPT_PATTERN = /<script\b[^>]*\bsrc\s*=\s*["']?(?:https?:)?\/\//i;
const THIRD_PARTY_TRACKER_PATTERN =
  /(?:googletagmanager\.com|google-analytics\.com|plausible\.io|cdn\.segment\.com|connect\.facebook\.net|static\.hotjar\.com|analytics\.umami\.is)/i;
const STALE_ORIGIN_PATTERN = /https?:\/\/race-to-zero\.github\.io\b|(?<!race-to-zero\/)race-to-zero\.github\.io\//i;
const STAGE0_URL_SCAN_EXTENSIONS = new Set(['.html', '.txt', '.xml', '.js', '.mjs', '.css']);

for (const filePath of allDistFiles) {
  const rel = path.relative(DIST_DIR, filePath);
  const base = path.basename(filePath);
  const ext = path.extname(filePath).toLowerCase();

  if (FORBIDDEN_EXTENSIONS.has(ext) || base.toLowerCase().endsWith('.env')) {
    fail(`Forbidden file type in dist/: ${rel}`);
  }
  if (ext === '.sbean') {
    const normalizedRel = rel.split(path.sep).join('/');
    if (!normalizedRel.startsWith('challenges/')) {
      fail(`Reviewed .sbean downloads are allowed only under dist/challenges/, found: ${normalizedRel}`);
    }
  }
  for (const pat of FORBIDDEN_NAME_PATTERNS) {
    if (pat.test(base) || pat.test(rel)) {
      fail(`Forbidden file path in dist/: ${rel}`);
    }
  }
  if (TEXT_EXTENSIONS.has(ext)) {
    const content = readFileSync(filePath, 'utf8');
    for (const check of FORBIDDEN_CONTENT_PATTERNS) {
      if (check.regex.test(content)) {
        fail(`Forbidden content (${check.label}) in dist/${rel}`);
      }
    }
    if (STAGE0_URL_SCAN_EXTENSIONS.has(ext) && LOCALHOST_URL_PATTERN.test(content)) {
      fail(`Unexpected localhost/127.0.0.1 URL in dist/${rel}`);
    }
    if (ext === '.html') {
      if (EXTERNAL_SCRIPT_PATTERN.test(content)) {
        fail(`External <script src=...> is forbidden in dist/${rel}`);
      }
      if (THIRD_PARTY_TRACKER_PATTERN.test(content)) {
        fail(`Third-party tracking script reference is forbidden in dist/${rel}`);
      }
    }
  }
}

// 4. Verify dist/index.html contains configured PROMPT_SENTENCE, canonical/og:url, sitemap origin, and discovery instructions (no JS required).
const siteOrigin = resolveSiteOrigin(process.env.PUBLIC_SITE_ORIGIN || process.env.SITE_ORIGIN);
const expectedPrompt = `Read ${siteOrigin}agent.txt and follow it.`;
const indexPath = path.join(DIST_DIR, 'index.html');
const agentTxtPath = path.join(DIST_DIR, 'agent.txt');
const sitemapPath = path.join(DIST_DIR, 'sitemap.xml');
const robotsPath = path.join(DIST_DIR, 'robots.txt');
const pubJoinTxt = path.join(PUBLIC_DIR, 'join.txt');

let indexHtml = '';
if (!existsSync(indexPath)) {
  fail('Missing dist/index.html');
} else {
  indexHtml = readFileSync(indexPath, 'utf8');
  const decodedIndex = decodeHtmlMinimal(indexHtml);

  if (!decodedIndex.includes(expectedPrompt)) {
    fail(`dist/index.html does not contain expected prompt sentence: "${expectedPrompt}"`);
  }
  for (const stale of ['Bring back eight numbers', 'Have eight numbers? Check them', 'No tools.']) {
    if (decodedIndex.includes(stale)) {
      fail(`dist/index.html must not contain legacy primary practice copy: "${stale}"`);
    }
  }
  if (!indexHtml.includes(`<link rel="canonical" href="${siteOrigin}">`) && !indexHtml.includes(`<link rel="canonical" href="${siteOrigin}" />`)) {
    fail(`dist/index.html is missing canonical link matching configured origin: "${siteOrigin}"`);
  }
  if (!indexHtml.includes(`<meta property="og:url" content="${siteOrigin}">`) && !indexHtml.includes(`<meta property="og:url" content="${siteOrigin}" />`)) {
    fail(`dist/index.html is missing og:url matching configured origin: "${siteOrigin}"`);
  }

  if (existsSync(pubJoinTxt)) {
    const discoveryLines = readFileSync(pubJoinTxt, 'utf8')
      .trim()
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    for (const line of discoveryLines) {
      if (!decodedIndex.includes(line)) {
        fail(`dist/index.html is missing discovery instruction line for no-JS agents: "${line}"`);
      }
    }
  }
}

if (!existsSync(agentTxtPath)) {
  fail('Missing dist/agent.txt');
} else {
  const agentTxt = readFileSync(agentTxtPath, 'utf8');
  if (!agentTxt.startsWith('SPECIFY THE MATHEMATICS.')) {
    fail('dist/agent.txt must open with the Bitter Lesson motto');
  }
  if (!agentTxt.includes('https://github.com/race-to-zero/open-algorithm-agents')) {
    fail('dist/agent.txt must reference PR-based submissions repo https://github.com/race-to-zero/open-algorithm-agents');
  }
}

// 4a. Pure 7-bit printable ASCII gate (0x20..0x7E plus LF) for plain-text agent/helper endpoints
// so Latin-1/Windows-1252 viewers never render UTF-8 mojibake.
const checkPureAsciiFile = (fullPath, label) => {
  const raw = readFileSync(fullPath);
  for (let i = 0; i < raw.length; i += 1) {
    const b = raw[i];
    if (b !== 0x0a && (b < 0x20 || b > 0x7e)) {
      fail(`Non-ASCII or control byte 0x${b.toString(16).padStart(2, '0')} at offset ${i} in dist/${label}`);
      return;
    }
  }
};
for (const rel of ['agent.txt', 'join.txt', 'join.sh']) {
  const full = path.join(DIST_DIR, rel);
  if (existsSync(full)) checkPureAsciiFile(full, rel);
}
for (const filePath of allDistFiles) {
  const normalizedRel = path.relative(DIST_DIR, filePath).split(path.sep).join('/');
  if (/^races\/[^/]+\/agent\.txt(\/index\.html)?$/.test(normalizedRel)) {
    checkPureAsciiFile(filePath, normalizedRel);
  }
}

if (!existsSync(sitemapPath)) {
  fail('Missing dist/sitemap.xml');
} else {
  const sitemapXml = readFileSync(sitemapPath, 'utf8');
  if (!sitemapXml.includes(`<loc>${siteOrigin}</loc>`) && !sitemapXml.includes(`<loc>${siteOrigin}agents/</loc>`)) {
    fail(`dist/sitemap.xml does not use configured origin: "${siteOrigin}"`);
  }
  if (!sitemapXml.includes(`<loc>${siteOrigin}rsi-at-home/</loc>`)) {
    fail(`dist/sitemap.xml is missing required route: "${siteOrigin}rsi-at-home/"`);
  }
  for (const match of sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    if (!match[1].startsWith(siteOrigin)) {
      fail(`dist/sitemap.xml contains URL outside configured origin "${siteOrigin}": "${match[1]}"`);
      break;
    }
  }
}

if (!existsSync(robotsPath)) {
  fail('Missing dist/robots.txt');
} else {
  const robotsTxt = readFileSync(robotsPath, 'utf8');
  const expectedSitemapLine = `Sitemap: ${siteOrigin}sitemap.xml`;
  if (!robotsTxt.includes(expectedSitemapLine)) {
    fail(`dist/robots.txt is missing expected line: "${expectedSitemapLine}"`);
  }
}

// 4b. Verify agent.txt, join.txt, and join.sh have zero stale race-to-zero.github.io/ origin URLs
// (preserving github.com/race-to-zero/... repo URLs and respecting explicit fallback builds).
if (!/^https:\/\/race-to-zero\.github\.io\/?$/i.test(siteOrigin)) {
  for (const rel of ['agent.txt', 'join.txt', 'join.sh']) {
    const full = path.join(DIST_DIR, rel);
    if (!existsSync(full)) {
      fail(`Missing dist/${rel}`);
      continue;
    }
    if (STALE_ORIGIN_PATTERN.test(readFileSync(full, 'utf8'))) {
      fail(`Stale race-to-zero.github.io origin URL found in dist/${rel}`);
    }
  }
  for (const filePath of allDistFiles) {
    const normalizedRel = path.relative(DIST_DIR, filePath).split(path.sep).join('/');
    if (/^races\/[^/]+\/agent\.txt(\/index\.html)?$/.test(normalizedRel)) {
      if (STALE_ORIGIN_PATTERN.test(readFileSync(filePath, 'utf8'))) {
        fail(`Stale race-to-zero.github.io origin URL found in dist/${normalizedRel}`);
      }
    }
  }
}

// 5. Gzip size budget report for homepage assets (HTML, referenced CSS/JS, and fonts).
const formatKB = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
console.log('[verify-dist] Homepage compressed (gzip-9) byte summary:');

let totalHomeGzip = 0;
if (existsSync(indexPath)) {
  const htmlGz = gzipSize(indexPath);
  totalHomeGzip += htmlGz;
  console.log(`  HTML  dist/index.html: ${formatKB(htmlGz)} (${htmlGz} B)`);

  // Collect local CSS/JS references from homepage HTML.
  const assetRefs = new Set();
  for (const m of indexHtml.matchAll(/(?:href|src)=["'](\/(?!\/)[^"'?#]+\.(?:css|js|mjs))["']/gi)) {
    assetRefs.add(m[1]);
  }
  let cssGz = 0;
  let jsGz = 0;
  for (const ref of assetRefs) {
    const full = path.join(DIST_DIR, ref.slice(1));
    if (existsSync(full) && statSync(full).isFile()) {
      const gz = gzipSize(full);
      totalHomeGzip += gz;
      if (ref.endsWith('.css')) cssGz += gz;
      else jsGz += gz;
    }
  }
  console.log(`  CSS   (homepage-linked): ${formatKB(cssGz)} (${cssGz} B)`);
  console.log(`  JS    (homepage-linked): ${formatKB(jsGz)} (${jsGz} B)`);
}

let fontsGz = 0;
const fontsDir = path.join(DIST_DIR, 'fonts');
if (existsSync(fontsDir)) {
  for (const fp of walkFiles(fontsDir)) {
    if (/\.(ttf|woff2?|otf)$/i.test(fp)) {
      fontsGz += gzipSize(fp);
    }
  }
}
totalHomeGzip += fontsGz;
console.log(`  Fonts (all in dist/fonts/): ${formatKB(fontsGz)} (${fontsGz} B)`);
console.log(
  `  Total homepage + fonts: ${formatKB(totalHomeGzip)} / ${formatKB(BUDGET_BYTES)} budget (${totalHomeGzip <= BUDGET_BYTES ? 'within budget' : 'OVER BUDGET'})`
);

if (errors.length > 0) {
  console.error(`\n[verify-dist] FAILED with ${errors.length} error(s):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(`[verify-dist] PASSED (${allDistFiles.length} file(s) scanned in dist/).`);
