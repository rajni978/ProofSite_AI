
import { fileURLToPath } from "node:url";
import { loadEnvFile } from "node:process";
import { defineConfig, devices } from "@playwright/test";

loadEnvFile(fileURLToPath(new URL("../.env.e2e", import.meta.url)));

const e2eBaseURL = "http://127.0.0.1:3001";
const e2eApiURL = "http://127.0.0.1:5001/api";

if (process.env.E2E_TEST_MODE !== "true") {
  throw new Error("Playwright E2E requires E2E_TEST_MODE=true in .env.e2e");
}
if (process.env.E2E_BASE_URL !== e2eBaseURL) {
  throw new Error(`E2E_BASE_URL must be ${e2eBaseURL}`);
}
if (process.env.NEXT_PUBLIC_API_URL !== e2eApiURL) {
  throw new Error(`NEXT_PUBLIC_API_URL must be ${e2eApiURL}`);
}
if (!process.env.E2E_ADMIN_EMAIL || !process.env.E2E_ADMIN_PASSWORD) {
  throw new Error("E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD must be configured");
}

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: 'html',

  use: {
    baseURL: e2eBaseURL,
    trace: 'on-first-retry',
  },

  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3001",
    url: e2eBaseURL,
    reuseExistingServer: false,
    env: {
      NEXT_PUBLIC_API_URL: e2eApiURL,
    },
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
