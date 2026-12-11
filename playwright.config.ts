import { defineConfig, devices } from '@playwright/test'

/**
 * Testes ponta a ponta dos fluxos F-01 a F-06 (E6) em 430×932.
 * - CI (GitHub Actions): WebKit (motor do Safari/iPhone).
 * - Local sem WebKit: PW_CHROME=/caminho/do/chrome usa o Chrome instalado.
 */
const chrome = process.env.PW_CHROME
export default defineConfig({
  testDir: 'tests-e2e',
  timeout: 45_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://localhost:4173/', trace: 'retain-on-failure' },
  webServer: { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173/', reuseExistingServer: !process.env.CI, timeout: 60_000 },
  projects: chrome
    ? [{ name: 'chrome-430', use: { browserName: 'chromium', viewport: { width: 430, height: 932 }, hasTouch: true, launchOptions: { executablePath: chrome, args: ['--no-sandbox'] } } }]
    : [{ name: 'webkit-iphone', use: { ...devices['iPhone 14 Pro Max'] } }],
})
