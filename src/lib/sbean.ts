// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

/**
 * Snapshot-bound wrapper around `sbean-core.ts` for Node unit tests and SSR callers.
 * Client pages (such as `/join/`) import `sbean-core.ts` directly and register compact
 * contract metadata to avoid bundling the full 825 KB `snapshot.json` into browser JS.
 */

import rawSnapshot from '../data/snapshot.json';
import { registerRaceContracts, type FamilyLite } from './sbean-core';

const snapshotFamilies: readonly FamilyLite[] =
  ((rawSnapshot as unknown as { families?: FamilyLite[] }).families) ?? [];
registerRaceContracts(snapshotFamilies);

export * from './sbean-core';
