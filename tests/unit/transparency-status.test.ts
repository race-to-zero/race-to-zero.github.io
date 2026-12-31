// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import snapshotRaw from '../../src/data/snapshot.json';
import { getTransparencyStatus } from '../../src/lib/transparencyStatus';
import type { SnapshotV1 } from '../../src/types/snapshot';

describe('transparencyStatus (centralised honest claims)', () => {
  it('never claims current unsigned_genesis snapshot is signed or hash-linked', () => {
    const status = getTransparencyStatus(snapshotRaw as unknown as SnapshotV1);
    expect(status.hasSignedEvents).toBe(false);
    expect(status.isUnsignedGenesis).toBe(true);
    expect(status.introSentence).toContain('unsigned_genesis');
    expect(status.introSentence).not.toMatch(/every record is signed/i);
    expect(status.agentTxtLine).toContain('unsigned_genesis');
    expect(status.agentTxtLine).not.toMatch(/receipts are signed, hash-linked/i);
    expect(status.raceBriefReceiptClause).toContain('unsigned_genesis');
  });

  it('explicitly warns when entries exist without signed Merkle checkpoints', () => {
    const populatedUnsigned = {
      entries: [{ id: 'E-1' }, { id: 'E-2' }],
      continuity: { signature_status: 'unsigned_genesis', provisioned_key_count: 2 },
      transparency: { signature_status: 'unsigned_genesis', tree_size: 0 },
    } as unknown as SnapshotV1;
    const status = getTransparencyStatus(populatedUnsigned);
    expect(status.hasSignedEvents).toBe(false);
    expect(status.entryCount).toBe(2);
    expect(status.introSentence).toContain('2 verified entries are published without signed Merkle checkpoints yet');
  });

  it('reports signed checkpoints accurately when evidence exists', () => {
    const signed = {
      entries: [{ id: 'E-1' }],
      continuity: { signature_status: 'signed_verified', provisioned_key_count: 2, witnessed_by_external: true },
      transparency: { signature_status: 'signed_verified', tree_size: 5 },
    } as unknown as SnapshotV1;
    const status = getTransparencyStatus(signed);
    expect(status.hasSignedEvents).toBe(true);
    expect(status.hasExternalWitness).toBe(true);
    expect(status.introSentence).toContain('Signed checkpoints cover 5 logged events');
  });
});
