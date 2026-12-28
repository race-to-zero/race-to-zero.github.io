// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const XML_INVALID_CTRL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/**
 * Escapes arbitrary text for safe insertion into HTML text nodes or quoted attributes.
 */
export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

/**
 * Alias for quoted HTML/SVG attribute escaping.
 */
export function escapeAttr(value: unknown): string {
  return escapeHtml(value);
}

/**
 * Escapes text for XML/SVG documents and strips XML 1.0 disallowed control characters.
 */
export function escapeXml(value: unknown): string {
  return String(value ?? '')
    .replace(XML_INVALID_CTRL_RE, '')
    .replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

/**
 * Truncates text safely to maxChars (Unicode code points) without splitting surrogate pairs.
 */
export function truncateText(value: unknown, maxChars: number): string {
  const chars = Array.from(String(value ?? '').replace(/\s+/g, ' ').trim());
  if (maxChars <= 0) return '';
  if (chars.length <= maxChars) return chars.join('');
  if (maxChars === 1) return '…';
  return `${chars.slice(0, maxChars - 1).join('')}…`;
}

/**
 * Validates that a URL is safe for href attributes (http:, https:, or root-relative /path).
 * Rejects javascript:, data:, vbscript:, protocol-relative //, and control characters.
 */
export function safeHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Escapes a value for RFC 4180 CSV export and neutralizes spreadsheet formula injection.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}
