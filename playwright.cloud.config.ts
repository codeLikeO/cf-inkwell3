import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
export default defineConfig({
  testDir: './cloud-tests', workers: 1, timeout: 30000, outputDir: 'test-results-cloud',
  use: {
    baseURL: 'http://127.0.0.1:8788', viewport: { width: 1440, height: 900 },
    launchOptions: { executablePath: process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined) },
    screenshot: 'only-on-failure', trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node scripts/cloud-test-server.mjs', url: 'http://127.0.0.1:8788', timeout: 90000, reuseExistingServer: false,
    env: {
      ADMIN_USERNAME: process.env.ADMIN_USERNAME || 'testuser',
      ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || 'test-password-1234567890',
    },
  },
});
