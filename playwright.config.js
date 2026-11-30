import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60000,
  workers: 1,
  use: { baseURL: 'http://localhost:4173', channel: 'chrome', viewport: { width: 1360, height: 900 } },
  webServer: { command: 'npx vite preview --outDir dist-test --port 4173 --strictPort', port: 4173, reuseExistingServer: true },
});
