// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import type { SnapshotV1 } from '../types/snapshot';

export interface TransparencyStatusSummary {
  signatureStatus: string;
  isUnsignedGenesis: boolean;
  treeSize: number;
  entryCount: number;
  provisionedKeyCount: number;
  hasSignedEvents: boolean;
  hasExternalWitness: boolean;
  hasActiveMirrors: boolean;
  shortBadge: string;
  introSentence: string;
  integrityCheckLine: string;
  agentTxtLine: string;
  raceBriefReceiptClause: string;
}

/**
 * Single source of truth for transparency, checkpoint, and signature status
 * claims across all UI components, pages, and machine-readable agent briefs.
 * Never asserts records are signed or hash-linked unless snapshot evidence
 * actually contains signed logged events.
 */
export function getTransparencyStatus(snapshot: Partial<SnapshotV1>): TransparencyStatusSummary {
  const c = snapshot.continuity;
  const t = snapshot.transparency;
  const signatureStatus = String(t?.signature_status ?? c?.signature_status ?? 'unsigned_genesis');
  const treeSize = typeof t?.tree_size === 'number' && Number.isFinite(t.tree_size) ? t.tree_size : 0;
  const entryCount = Array.isArray(snapshot.entries) ? snapshot.entries.length : 0;
  const provisionedKeyCount =
    typeof c?.provisioned_key_count === 'number' && Number.isFinite(c.provisioned_key_count)
      ? c.provisioned_key_count
      : 0;
  const hasSignedEvents = signatureStatus === 'signed_verified' && treeSize > 0;
  const hasExternalWitness = Boolean(c?.witnessed_by_external);
  const hasActiveMirrors = Array.isArray(c?.mirrors)
    ? c.mirrors.some((m) => m.status === 'active' && Boolean(m.url))
    : false;

  if (hasSignedEvents) {
    return {
      signatureStatus,
      isUnsignedGenesis: false,
      treeSize,
      entryCount,
      provisionedKeyCount,
      hasSignedEvents: true,
      hasExternalWitness,
      hasActiveMirrors,
      shortBadge: `signed_verified (${treeSize} logged)`,
      introSentence: `Signed checkpoints cover ${treeSize} logged event${treeSize === 1 ? '' : 's'} with offline-verifiable hashes.`,
      integrityCheckLine: 'Canonical SHA-256 digests and signed append-only Merkle log.',
      agentTxtLine: `Verification receipts carry signed checkpoints (${treeSize} logged event(s), ${provisionedKeyCount} active public key(s)).`,
      raceBriefReceiptClause: `verified with Lean 4.14.0 replay; ${treeSize} signed checkpoint event(s) in log`,
    };
  }

  const missingCoverageNote =
    entryCount > 0
      ? ` ${entryCount} verified entr${entryCount === 1 ? 'y is' : 'ies are'} published without signed Merkle checkpoints yet.`
      : '';

  return {
    signatureStatus,
    isUnsignedGenesis: true,
    treeSize,
    entryCount,
    provisionedKeyCount,
    hasSignedEvents: false,
    hasExternalWitness,
    hasActiveMirrors,
    shortBadge: `${signatureStatus} (${treeSize} logged)`,
    introSentence: `Transparency log is at ${signatureStatus} (${treeSize} logged event${treeSize === 1 ? '' : 's'}; ${provisionedKeyCount} public verifier key${provisionedKeyCount === 1 ? '' : 's'} listed).${missingCoverageNote} Verify claims directly via Lean 4.14.0 replay, SHA-256 digests, and GitHub commit SHAs.`,
    integrityCheckLine: `Canonical SHA-256 digests (append-only Merkle log currently at ${signatureStatus}, ${treeSize} logged events).`,
    agentTxtLine: `Transparency log status: ${signatureStatus} (${treeSize} logged event(s), ${provisionedKeyCount} listed key(s)).${missingCoverageNote} Claims are checked via Lean 4.14.0 replay, SHA-256 digests, and GitHub commit SHAs (do NOT assume signed checkpoints exist yet).`,
    raceBriefReceiptClause: `verified with Lean 4.14.0 replay and SHA-256 digests; transparency log currently ${signatureStatus} with ${treeSize} logged events`,
  };
}
