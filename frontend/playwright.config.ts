import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end smoke tests. They expect the API on BACKEND_URL (default
 * http://127.0.0.1:5000) and start the built web app on port 4106, or reuse one
 * that is already running. Build first with `npm run build`, with BACKEND_URL
 * set to the same address, because the proxy target is fixed at build time.
 */
const port = Number(process.env.E2E_PORT ?? 4106);
const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
    // Set E2E_CHROMIUM to use a browser that is already installed.
    launchOptions: { executablePath: process.env.E2E_CHROMIUM || undefined },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `node node_modules/next/dist/bin/next start -H 127.0.0.1 -p ${port}`,
        url: baseURL,
        reuseExistingServer: true,
        timeout: 60_000,
        env: {
          BACKEND_URL: process.env.BACKEND_URL ?? "http://127.0.0.1:5000",
          JWT_SECRET_KEY: process.env.JWT_SECRET_KEY ?? "",
        },
      },
});
