import { defineConfig, devices } from "@playwright/test";

/**
 * Essential browser tests. Runs against a production build (`next start`).
 * Set PLAYWRIGHT_CHROME_PATH to use a system Chrome instead of Playwright's bundled Chromium.
 */
const executablePath = process.env.PLAYWRIGHT_CHROME_PATH || undefined;
const PORT = Number(process.env.E2E_PORT ?? 3210);

export default defineConfig({
  testDir: "src/tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    launchOptions: executablePath ? { executablePath, args: ["--no-sandbox"] } : undefined,
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 1000 } }, testIgnore: /responsive\.spec\.ts/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /responsive\.spec\.ts/ },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
