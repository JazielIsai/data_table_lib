import { defineConfig } from '@playwright/test';

// Run through `npm run test:stories`, which builds storybook-static first.
export default defineConfig({
  testDir: './tests/stories',
  fullyParallel: true,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://127.0.0.1:6007/',
    browserName: 'chromium',
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    headless: true
  },
  webServer: {
    command: 'vite preview --config .storybook/vite.config.js --outDir storybook-static --host 127.0.0.1 --port 6007 --strictPort',
    url: 'http://127.0.0.1:6007/index.json',
    reuseExistingServer: false,
    timeout: 30_000
  }
});
