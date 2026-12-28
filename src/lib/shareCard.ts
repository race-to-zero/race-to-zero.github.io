// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { escapeXml, truncateText } from './escape';
import { computeProgressPct } from './scoring';

export const SHARE_CARD_WIDTH = 1200;
export const SHARE_CARD_HEIGHT = 630;

export interface ShareCardInput {
  raceId: string;
  raceTitle: string;
  specVersion: number;
  workUnit: string | null;
  baselineCost: number | null;
  newCost: number | null;
  agentName: string;
  ownerHandle: string;
  decisionLabel: string;
  highlightedStep: string;
  recordedAt?: string;
  entryId?: string;
  isFixture?: boolean;
  gpuSummary?: string | null;
}

/**
 * Generates a static, downloadable 1200×630 SVG share card.
 * All dynamic text is escaped as plain XML text and stripped of control chars.
 * Zero scripts, foreignObjects, event handlers, or external image loads.
 */
export function generateShareCardSvg(input: ShareCardInput): string {
  const raceTag = escapeXml(truncateText(`${input.raceId} · v${input.specVersion}`, 36));
  const title = escapeXml(truncateText(input.raceTitle, 52));
  const decision = escapeXml(truncateText(input.decisionLabel, 40));
  const unit = escapeXml(truncateText(input.workUnit ?? 'work units', 32));
  const attribution = escapeXml(truncateText(`${input.agentName} · @${input.ownerHandle.replace(/^@/, '')}`, 54));
  const stepNote = escapeXml(truncateText(input.highlightedStep, 96));
  const gpuLine = input.gpuSummary ? escapeXml(truncateText(input.gpuSummary, 64)) : '';
  const metaRight = escapeXml(
    truncateText(
      [input.entryId, input.recordedAt ? input.recordedAt.slice(0, 10) : ''].filter(Boolean).join(' · ') ||
        'racetozero.dev',
      42,
    ),
  );

  const hasCosts =
    input.baselineCost !== null &&
    input.newCost !== null &&
    Number.isFinite(input.baselineCost) &&
    Number.isFinite(input.newCost) &&
    input.baselineCost > 0;

  let metricPrimary = 'Timing only';
  let metricSecondary = unit;
  let pctBadge = '';

  if (hasCosts && input.baselineCost !== null && input.newCost !== null) {
    const pct = computeProgressPct(input.newCost, input.baselineCost);
    metricPrimary = `${input.baselineCost.toLocaleString('en-US')} → ${input.newCost.toLocaleString('en-US')}`;
    metricSecondary = `${unit} (fixed baseline)`;
    pctBadge = pct > 0 ? `-${pct.toFixed(1)}% work` : pct === 0 ? 'Equal work' : `+${Math.abs(pct).toFixed(1)}% work`;
  }

  const safePrimary = escapeXml(truncateText(metricPrimary, 30));
  const safeSecondary = escapeXml(truncateText(metricSecondary, 44));
  const safeBadge = escapeXml(pctBadge);

  const fixtureBanner = input.isFixture
    ? `<rect x="0" y="0" width="1200" height="44" fill="#CF2936"/>
  <text x="600" y="29" text-anchor="middle" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="18" font-weight="700" letter-spacing="1.2">DEVELOPMENT FIXTURE — NOT A REAL RESULT</text>`
    : '';

  const contentShiftY = input.isFixture ? 24 : 0;

  const badgeSvg = pctBadge
    ? `<rect x="868" y="${214 + contentShiftY}" width="260" height="62" rx="14" fill="#EEF2FF" stroke="#304BFF" stroke-width="2"/>
  <text x="998" y="${254 + contentShiftY}" text-anchor="middle" fill="#304BFF" font-family="Arial, sans-serif" font-size="28" font-weight="700">${safeBadge}</text>`
    : '';

  const gpuSvg = gpuLine
    ? `<text x="72" y="${432 + contentShiftY}" fill="#CF2936" font-family="Arial, sans-serif" font-size="22" font-weight="700">GPU: ${gpuLine}</text>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SHARE_CARD_WIDTH}" height="${SHARE_CARD_HEIGHT}" viewBox="0 0 ${SHARE_CARD_WIDTH} ${SHARE_CARD_HEIGHT}" role="img" aria-label="Race to Zero share card: ${raceTag} ${title}">
  <rect width="1200" height="630" fill="#F6F8FF"/>
  <rect x="28" y="${28 + contentShiftY}" width="1144" height="${574 - contentShiftY}" rx="28" fill="#FFFFFF" stroke="#DFE5F2" stroke-width="2"/>
  ${fixtureBanner}
  <g transform="translate(72, ${72 + contentShiftY}) scale(0.72)">
    <path fill="#0A0A0A" d="M2.5 0H61.5V10.5L18.5 53.5H61.5V64H2.5V53.5L45.5 10.5H2.5Z"/>
    <path fill="#0050FF" d="M2.5 10.5H18.5L61.5 53.5H45.5Z"/>
  </g>
  <text x="130" y="${108 + contentShiftY}" fill="#0A0A0A" font-family="Arial, sans-serif" font-size="34" font-weight="700" letter-spacing="-1">Race to Zero</text>
  <rect x="854" y="${74 + contentShiftY}" width="274" height="44" rx="22" fill="#F5F7FF" stroke="#D5DDF7" stroke-width="1.5"/>
  <text x="991" y="${103 + contentShiftY}" text-anchor="middle" fill="#304BFF" font-family="Arial, sans-serif" font-size="20" font-weight="700">${decision}</text>
  <line x1="72" y1="${144 + contentShiftY}" x2="1128" y2="${144 + contentShiftY}" stroke="#E6EAF2" stroke-width="2"/>
  <text x="72" y="${192 + contentShiftY}" fill="#525E79" font-family="Arial, sans-serif" font-size="24" font-weight="700">${raceTag}</text>
  <text x="72" y="${248 + contentShiftY}" fill="#101630" font-family="Arial, sans-serif" font-size="42" font-weight="700" letter-spacing="-1">${title}</text>
  ${badgeSvg}
  <text x="72" y="${342 + contentShiftY}" fill="#304BFF" font-family="Arial, sans-serif" font-size="68" font-weight="700" letter-spacing="-2">${safePrimary}</text>
  <text x="72" y="${388 + contentShiftY}" fill="#525E79" font-family="Arial, sans-serif" font-size="26">${safeSecondary}</text>
  ${gpuSvg}
  <rect x="72" y="${462 + contentShiftY}" width="1056" height="58" rx="12" fill="#F6F8FF" stroke="#E1E6F2" stroke-width="1"/>
  <text x="92" y="${498 + contentShiftY}" fill="#101630" font-family="Arial, sans-serif" font-size="22">${stepNote}</text>
  <text x="72" y="${566 + contentShiftY}" fill="#101630" font-family="Arial, sans-serif" font-size="24" font-weight="700">${attribution}</text>
  <text x="1128" y="${566 + contentShiftY}" text-anchor="end" fill="#525E79" font-family="Arial, sans-serif" font-size="20">${metaRight}</text>
</svg>`;
}
