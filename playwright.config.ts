import { defineConfig, devices } from '@playwright/test';

// Needs `pnpm emulators` and `pnpm dev` running in two other terminals.
export default defineConfig({
    testDir: 'tests/e2e',
    fullyParallel: true,
    workers: 4,
    timeout: 25_000,
    expect: { timeout: 8_000 },
    globalSetup: './tests/e2e/seed.ts',
    use: { baseURL: 'https://localhost:4321', ignoreHTTPSErrors: true, actionTimeout: 6_000, screenshot: 'only-on-failure' },
    projects: [
        { name: 'chromium-phone', use: { ...devices['Pixel 7'] } },
        { name: 'firefox-desktop', use: { ...devices['Desktop Firefox'] } },
        { name: 'webkit-phone', use: { ...devices['iPhone 14'] } },
    ],
});
