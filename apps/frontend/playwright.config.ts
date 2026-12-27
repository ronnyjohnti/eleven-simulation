import { defineConfig, devices } from '@playwright/test'

// Dedicated port, so the suite never talks to another app running on Vite's default one.
const BASE_URL = 'http://localhost:5183'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  workers: process.env['CI'] ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: BASE_URL,
    locale: 'pt-BR',
    actionTimeout: 15_000,
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // The rates of the day would change the amounts; without them the game uses its own table
        launchOptions: { args: ['--host-resolver-rules=MAP open.er-api.com ~NOTFOUND'] },
      },
    },
  ],
  webServer: {
    command: 'pnpm exec vite --port 5183 --strictPort',
    url: BASE_URL,
    reuseExistingServer: !process.env['CI'],
  },
})
