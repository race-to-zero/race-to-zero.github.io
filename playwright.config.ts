// Copyright 2026 Race to Zero contributors
// SPDX-License-Identifier: Apache-2.0

import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

const CACHED_CHROMIUM_PATH =
  '/home/hilbert/.cache/ms-playwright/chromium-1148/chrome-linux/chrome';

const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
  (existsSync(CACHED_CHROMIUM_PATH) ? CACHED_CHROMIUM_PATH : undefined);

const PORT = Number(process.env.PLAYWRIGHT_PORT || 4321);
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: /.*\.e2e\.ts/,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['list']],
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    launchOptions: {
      ...(executablePath ? { executablePath } : {}),
    },
  },
  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
