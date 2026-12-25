import { defineConfig } from "@playwright/test";

if (!process.env.TEST_API)
  throw Error(
    "Run python manage.py test accounts.browser from backend to use an isolated database.",
  );
export default defineConfig({
  testDir: "./tests",
  workers: 1,
  timeout: 45000,
  reporter: "list",
  use: {
    actionTimeout: 8000,
    baseURL: "http://127.0.0.1:5174",
    channel: "chrome",
    // Render the real WebGL scene on test machines without a physical GPU.
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
    screenshot: "only-on-failure",
  },
  webServer: {
    command:
      "npm run build && npx --no-install vite preview --host 127.0.0.1 --port 5174 --strictPort",
    url: "http://127.0.0.1:5174",
    reuseExistingServer: false,
  },
});
