// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import {
  generateShareCardSvg,
  SHARE_CARD_HEIGHT,
  SHARE_CARD_WIDTH,
  type ShareCardInput,
} from './shareCard';

export function sanitizeShareFilename(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  return cleaned.slice(0, 72) || 'race-to-zero-card';
}

export function svgToDataUri(svgString: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Triggers a local SVG download from an XML-escaped SVG string.
 * Zero network requests; revokes temporary object URLs automatically.
 */
export function downloadShareCardSvg(svgString: string, baseName: string): boolean {
  try {
    const safeName = sanitizeShareFilename(baseName);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    triggerBlobDownload(blob, `${safeName}.svg`);
    return true;
  } catch {
    return false;
  }
}

/**
 * Rasterizes an XML-escaped SVG string onto a local canvas and downloads a PNG.
 * Falls back cleanly with `{ ok: false, error }` when canvas/image APIs fail.
 */
export function exportShareCardPng(
  svgString: string,
  baseName: string,
  width = SHARE_CARD_WIDTH,
  height = SHARE_CARD_HEIGHT,
): Promise<{ ok: boolean; error?: string }> {
  return new Promise((resolve) => {
    try {
      const safeName = sanitizeShareFilename(baseName);
      const src = svgToDataUri(svgString);
      const rasterImg = new Image();
      rasterImg.width = width;
      rasterImg.height = height;
      rasterImg.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ ok: false, error: 'Canvas unavailable. Use Download SVG instead.' });
            return;
          }
          ctx.drawImage(rasterImg, 0, 0, width, height);
          canvas.toBlob((blob) => {
            if (!blob) {
              resolve({ ok: false, error: 'PNG export unavailable. Use Download SVG instead.' });
              return;
            }
            triggerBlobDownload(blob, `${safeName}.png`);
            resolve({ ok: true });
          }, 'image/png');
        } catch {
          resolve({ ok: false, error: 'PNG export unavailable. Use Download SVG instead.' });
        }
      };
      rasterImg.onerror = () => {
        resolve({ ok: false, error: 'PNG export unavailable. Use Download SVG instead.' });
      };
      rasterImg.src = src;
    } catch {
      resolve({ ok: false, error: 'PNG export unavailable. Use Download SVG instead.' });
    }
  });
}

/**
 * Generates a 1200×630 share card SVG from typed input and downloads SVG or PNG.
 */
export async function downloadShareCardFromInput(
  input: ShareCardInput,
  format: 'svg' | 'png',
  baseName?: string,
): Promise<{ ok: boolean; error?: string }> {
  const defaultName = `race-to-zero-${input.raceId}${input.caseId ? `-${input.caseId}` : ''}-v${input.specVersion}`;
  const safeBase = sanitizeShareFilename(baseName || defaultName);
  const svgString = generateShareCardSvg(input);
  if (format === 'svg') {
    return downloadShareCardSvg(svgString, safeBase)
      ? { ok: true }
      : { ok: false, error: 'SVG download failed.' };
  }
  return exportShareCardPng(svgString, safeBase, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);
}

/**
 * Serializes an inline `<svg>` chart element directly to a PNG download.
 */
export function downloadSvgElementAsPng(
  svgEl: SVGSVGElement,
  baseName: string,
  width = SHARE_CARD_WIDTH,
  height = SHARE_CARD_HEIGHT,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const serializer = new XMLSerializer();
    const raw = serializer.serializeToString(svgEl);
    const hasNs = raw.includes('xmlns="http://www.w3.org/2000/svg"');
    const svgString = hasNs
      ? raw
      : raw.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    return exportShareCardPng(svgString, baseName, width, height);
  } catch {
    return Promise.resolve({ ok: false, error: 'SVG serialization unavailable.' });
  }
}
