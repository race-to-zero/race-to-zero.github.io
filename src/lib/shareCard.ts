// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { escapeXml, truncateText } from './escape';
import { computeProgressPct } from './scoring';

export const SHARE_CARD_WIDTH = 1200;
export const SHARE_CARD_HEIGHT = 630;

export interface ShareCardCurvePoint {
  pct: number;
  cost?: number | null;
  label?: string;
  isMilestone?: boolean;
}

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
  // Enhanced ColabFold-inspired curve & milestone metadata (all optional for full backward compatibility).
  caseId?: string | null;
  curvePoints?: readonly ShareCardCurvePoint[];
  achievedMilestones?: readonly string[];
  nextTargetLabel?: string | null;
  leadingContributors?: readonly string[];
  improvementPct?: number | null;
  currentRecordLabel?: string | null;
  utcTimestamp?: string | null;
  theme?: 'light' | 'dark';
}

function buildCurvePanelSvg(
  points: readonly ShareCardCurvePoint[],
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    dark: boolean;
    achievedCount: number;
    nextTargetLabel: string;
  },
): string {
  const { x, y, w, h, dark, achievedCount, nextTargetLabel } = opts;
  const padL = 44;
  const padR = 24;
  const padT = 34;
  const padB = 34;
  const plotX = x + padL;
  const plotY = y + padT;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const panelBg = dark ? '#111831' : '#F6F8FF';
  const panelStroke = dark ? '#2A355C' : '#DCE3F5';
  const gridStroke = dark ? '#253055' : '#E0E6F4';
  const axisInk = dark ? '#A5B2D4' : '#525E79';
  const titleInk = dark ? '#F2F5FF' : '#101630';
  const curveStroke = dark ? '#6B82FF' : '#304BFF';
  const dotFill = dark ? '#111831' : '#FFFFFF';
  const mileInk = dark ? '#5EEAD4' : '#15803D';

  const finitePct = points
    .map((p) => (Number.isFinite(p.pct) ? Math.max(0, Math.min(100, p.pct)) : 0));
  const rawMax = Math.max(10, ...finitePct);
  const yMax = Math.min(100, Math.ceil(rawMax / 5) * 5 + (rawMax >= 95 ? 0 : 5));
  const yMin = 0;

  const yAt = (pct: number) => plotY + plotH - ((Math.max(yMin, Math.min(yMax, pct)) - yMin) / (yMax - yMin || 1)) * plotH;
  const denom = Math.max(1, finitePct.length - 1);
  const xAt = (idx: number) =>
    finitePct.length === 1 ? plotX + plotW * 0.65 : plotX + (idx / denom) * plotW;

  const tickVals = [0, Math.round(yMax / 2), yMax].filter((v, i, arr) => arr.indexOf(v) === i);
  const gridSvg = tickVals
    .map((val) => {
      const yy = yAt(val);
      return `<line x1="${plotX}" y1="${yy.toFixed(1)}" x2="${plotX + plotW}" y2="${yy.toFixed(1)}" stroke="${gridStroke}" stroke-width="1"${val === 0 ? '' : ' stroke-dasharray="4 4"'}/>
  <text x="${plotX - 8}" y="${(yy + 4).toFixed(1)}" text-anchor="end" fill="${axisInk}" font-family="ui-monospace, monospace" font-size="12">${val}%</text>`;
    })
    .join('\n  ');

  // Rising staircase path anchored at (plotX, yAt(0))
  let linePath = `M${plotX.toFixed(1)} ${yAt(0).toFixed(1)}`;
  const dots: Array<{ cx: number; cy: number; pct: number; isLast: boolean; isMile: boolean }> = [];
  if (finitePct.length === 1) {
    const cx = xAt(0);
    const cy = yAt(finitePct[0]!);
    linePath += `H${cx.toFixed(1)}V${cy.toFixed(1)}H${(plotX + plotW).toFixed(1)}`;
    dots.push({ cx, cy, pct: finitePct[0]!, isLast: true, isMile: Boolean(points[0]?.isMilestone) });
  } else {
    for (let i = 0; i < finitePct.length; i++) {
      const cx = xAt(i);
      const cy = yAt(finitePct[i]!);
      linePath += `H${cx.toFixed(1)}V${cy.toFixed(1)}`;
      dots.push({
        cx,
        cy,
        pct: finitePct[i]!,
        isLast: i === finitePct.length - 1,
        isMile: Boolean(points[i]?.isMilestone),
      });
    }
    linePath += `H${(plotX + plotW).toFixed(1)}`;
  }
  const areaPath = `${linePath}V${yAt(0).toFixed(1)}H${plotX.toFixed(1)}Z`;

  const dotsSvg = dots
    .map((d) => {
      const r = d.isLast ? 7 : d.isMile ? 5 : 4;
      const stroke = d.isMile && !d.isLast ? mileInk : curveStroke;
      const fill = d.isLast ? curveStroke : dotFill;
      return `<circle cx="${d.cx.toFixed(1)}" cy="${d.cy.toFixed(1)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>`;
    })
    .join('\n  ');

  const endPct = finitePct[finitePct.length - 1] ?? 0;
  const endY = Math.max(plotY + 14, yAt(endPct) - 12);
  const milestoneNote = achievedCount > 0 ? `${achievedCount} milestone${achievedCount === 1 ? '' : 's'} hit` : '0% ref floor';
  const safeNext = nextTargetLabel ? escapeXml(truncateText(nextTargetLabel, 40)) : '';

  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="${panelBg}" stroke="${panelStroke}" stroke-width="1.5"/>
  <text x="${x + 18}" y="${y + 24}" fill="${titleInk}" font-family="Arial, sans-serif" font-size="14" font-weight="700">Rising work saved vs shipped ref</text>
  <text x="${x + w - 18}" y="${y + 24}" text-anchor="end" fill="${achievedCount > 0 ? mileInk : axisInk}" font-family="ui-monospace, monospace" font-size="12" font-weight="700">${escapeXml(milestoneNote)}</text>
  ${gridSvg}
  <path d="${areaPath}" fill="${curveStroke}" opacity="${dark ? '0.18' : '0.10'}"/>
  <path d="${linePath}" fill="none" stroke="${curveStroke}" stroke-width="3.5" stroke-linejoin="round"/>
  ${dotsSvg}
  <text x="${plotX + plotW}" y="${endY.toFixed(1)}" text-anchor="end" fill="${curveStroke}" font-family="ui-monospace, monospace" font-size="14" font-weight="700">+${endPct.toFixed(1)}%</text>
  <text x="${x + 18}" y="${y + h - 10}" fill="${axisInk}" font-family="ui-monospace, monospace" font-size="12">Chronological verified records</text>
  ${safeNext ? `<text x="${x + w - 18}" y="${y + h - 10}" text-anchor="end" fill="${axisInk}" font-family="ui-monospace, monospace" font-size="12">${safeNext}</text>` : ''}`;
}

/**
 * Generates a static, downloadable 1200×630 SVG share card.
 * All dynamic text is escaped as plain XML text and stripped of control chars.
 * Zero scripts, foreignObjects, event handlers, or external image loads.
 */
export function generateShareCardSvg(input: ShareCardInput): string {
  const dark = input.theme === 'dark';
  const bgOuter = dark ? '#0A0F20' : '#F6F8FF';
  const bgCard = dark ? '#0F152B' : '#FFFFFF';
  const cardBorder = dark ? '#263259' : '#DFE5F2';
  const divider = dark ? '#222D50' : '#E6EAF2';
  const wordmarkInk = dark ? '#FFFFFF' : '#0A0A0A';
  const titleInk = dark ? '#F5F7FF' : '#101630';
  const mutedInk = dark ? '#A5B2D4' : '#525E79';
  const accentBlue = dark ? '#6B82FF' : '#304BFF';
  const chipBg = dark ? '#182246' : '#F5F7FF';
  const chipStroke = dark ? '#34447A' : '#D5DDF7';
  const noteBg = dark ? '#111831' : '#F6F8FF';
  const noteStroke = dark ? '#263259' : '#E1E6F2';

  const idLabel = input.caseId
    ? `${input.raceId} v${input.specVersion} · ${input.caseId}`
    : `${input.raceId} · v${input.specVersion}`;
  const raceTag = escapeXml(truncateText(idLabel, 44));
  const title = escapeXml(truncateText(input.raceTitle, 52));
  const decision = escapeXml(truncateText(input.decisionLabel, 40));
  const unit = escapeXml(truncateText(input.workUnit ?? 'work units', 32));
  const contribsList = (input.leadingContributors ?? []).filter(Boolean);
  const attributionRaw =
    contribsList.length > 0
      ? contribsList.slice(0, 3).join(' · ')
      : `${input.agentName} · @${input.ownerHandle.replace(/^@/, '')}`;
  const attribution = escapeXml(truncateText(attributionRaw, 68));
  const stepNote = escapeXml(truncateText(input.highlightedStep, 96));
  const gpuLine = input.gpuSummary ? escapeXml(truncateText(input.gpuSummary, 64)) : '';
  const tsRaw = input.utcTimestamp || input.recordedAt || '';
  const tsFmt = tsRaw ? tsRaw.replace('T', ' ').slice(0, 16) + ' UTC' : '';
  const metaRight = escapeXml(
    truncateText(
      [input.entryId, tsFmt, 'racetozero.dev'].filter(Boolean).join(' · '),
      52,
    ),
  );

  const hasCosts =
    input.baselineCost !== null &&
    input.newCost !== null &&
    Number.isFinite(input.baselineCost) &&
    Number.isFinite(input.newCost) &&
    input.baselineCost > 0;

  let metricPrimary = input.currentRecordLabel || 'Timing only';
  let metricSecondary = unit;
  let pctBadge = '';

  if (input.currentRecordLabel) {
    if (typeof input.improvementPct === 'number' && Number.isFinite(input.improvementPct)) {
      pctBadge =
        input.improvementPct > 0
          ? `+${input.improvementPct.toFixed(1)}% saved`
          : `${input.improvementPct.toFixed(1)}%`;
    }
    metricSecondary = unit;
  } else if (hasCosts && input.baselineCost !== null && input.newCost !== null) {
    const pct =
      typeof input.improvementPct === 'number' && Number.isFinite(input.improvementPct)
        ? input.improvementPct
        : computeProgressPct(input.newCost, input.baselineCost);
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
  const hasCurve = Array.isArray(input.curvePoints) && input.curvePoints.length > 0;
  const milestones = (input.achievedMilestones ?? []).filter(Boolean).slice(0, 6);

  const badgeSvg =
    pctBadge && !hasCurve
      ? `<rect x="868" y="${214 + contentShiftY}" width="260" height="62" rx="14" fill="${chipBg}" stroke="${accentBlue}" stroke-width="2"/>
  <text x="998" y="${254 + contentShiftY}" text-anchor="middle" fill="${accentBlue}" font-family="Arial, sans-serif" font-size="28" font-weight="700">${safeBadge}</text>`
      : pctBadge && hasCurve
        ? `<rect x="72" y="${374 + contentShiftY}" width="220" height="42" rx="10" fill="${chipBg}" stroke="${accentBlue}" stroke-width="1.8"/>
  <text x="182" y="${402 + contentShiftY}" text-anchor="middle" fill="${accentBlue}" font-family="Arial, sans-serif" font-size="20" font-weight="700">${safeBadge}</text>`
        : '';

  const milestoneChipsSvg =
    hasCurve && milestones.length > 0
      ? milestones
          .map((m, i) => {
            const xOff = 72 + i * 76;
            if (xOff + 68 > 610) return '';
            return `<rect x="${xOff}" y="${426 + contentShiftY}" width="68" height="28" rx="8" fill="${dark ? '#102F26' : '#ECFDF5'}" stroke="${dark ? '#2DD4BF' : '#15803D'}" stroke-width="1.2"/>
  <text x="${xOff + 34}" y="${445 + contentShiftY}" text-anchor="middle" fill="${dark ? '#5EEAD4' : '#166534'}" font-family="ui-monospace, monospace" font-size="13" font-weight="700">✓ ${escapeXml(truncateText(m, 6))}</text>`;
          })
          .join('\n  ')
      : '';

  const curvePanelSvg = hasCurve
    ? buildCurvePanelSvg(input.curvePoints!, {
        x: 626,
        y: 170 + contentShiftY,
        w: 502,
        h: 274,
        dark,
        achievedCount: milestones.length,
        nextTargetLabel: input.nextTargetLabel ?? '',
      })
    : '';

  const gpuSvg = gpuLine
    ? `<text x="72" y="${432 + contentShiftY}" fill="#CF2936" font-family="Arial, sans-serif" font-size="22" font-weight="700">GPU: ${gpuLine}</text>`
    : '';

  const metricY = hasCurve ? 320 + contentShiftY : 342 + contentShiftY;
  const metricSize = hasCurve ? 52 : 68;
  const secondaryY = hasCurve ? 356 + contentShiftY : 388 + contentShiftY;
  const titleSize = hasCurve ? 34 : 42;
  const titleText = hasCurve ? escapeXml(truncateText(input.raceTitle, 32)) : title;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SHARE_CARD_WIDTH}" height="${SHARE_CARD_HEIGHT}" viewBox="0 0 ${SHARE_CARD_WIDTH} ${SHARE_CARD_HEIGHT}" role="img" aria-label="Race to Zero share card: ${raceTag} ${title}">
  <rect width="1200" height="630" fill="${bgOuter}"/>
  <rect x="28" y="${28 + contentShiftY}" width="1144" height="${574 - contentShiftY}" rx="28" fill="${bgCard}" stroke="${cardBorder}" stroke-width="2"/>
  ${fixtureBanner}
  <g transform="translate(72, ${72 + contentShiftY}) scale(0.72)">
    <path fill="${wordmarkInk}" d="M2.5 0H61.5V10.5L18.5 53.5H61.5V64H2.5V53.5L45.5 10.5H2.5Z"/>
    <path fill="#0050FF" d="M2.5 10.5H18.5L61.5 53.5H45.5Z"/>
  </g>
  <text x="130" y="${108 + contentShiftY}" fill="${wordmarkInk}" font-family="Arial, sans-serif" font-size="34" font-weight="700" letter-spacing="-1">Race to Zero</text>
  <rect x="854" y="${74 + contentShiftY}" width="274" height="44" rx="22" fill="${chipBg}" stroke="${chipStroke}" stroke-width="1.5"/>
  <text x="991" y="${103 + contentShiftY}" text-anchor="middle" fill="${accentBlue}" font-family="Arial, sans-serif" font-size="20" font-weight="700">${decision}</text>
  <line x1="72" y1="${144 + contentShiftY}" x2="1128" y2="${144 + contentShiftY}" stroke="${divider}" stroke-width="2"/>
  <text x="72" y="${192 + contentShiftY}" fill="${mutedInk}" font-family="Arial, sans-serif" font-size="22" font-weight="700">${raceTag}</text>
  <text x="72" y="${242 + contentShiftY}" fill="${titleInk}" font-family="Arial, sans-serif" font-size="${titleSize}" font-weight="700" letter-spacing="-1">${titleText}</text>
  ${badgeSvg}
  <text x="72" y="${metricY}" fill="${accentBlue}" font-family="Arial, sans-serif" font-size="${metricSize}" font-weight="700" letter-spacing="-1.5">${safePrimary}</text>
  <text x="72" y="${secondaryY}" fill="${mutedInk}" font-family="Arial, sans-serif" font-size="22">${safeSecondary}</text>
  ${milestoneChipsSvg}
  ${curvePanelSvg}
  ${gpuSvg}
  <rect x="72" y="${462 + contentShiftY}" width="1056" height="58" rx="12" fill="${noteBg}" stroke="${noteStroke}" stroke-width="1"/>
  <text x="92" y="${498 + contentShiftY}" fill="${titleInk}" font-family="Arial, sans-serif" font-size="21">${stepNote}</text>
  <text x="72" y="${566 + contentShiftY}" fill="${titleInk}" font-family="Arial, sans-serif" font-size="22" font-weight="700">${attribution}</text>
  <text x="1128" y="${566 + contentShiftY}" text-anchor="end" fill="${mutedInk}" font-family="Arial, sans-serif" font-size="18">${metaRight}</text>
</svg>`;
}
