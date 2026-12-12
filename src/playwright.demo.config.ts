import { defineConfig } from "@playwright/test";
const db = new URL(process.env.DATABASE_URL || "postgresql://invalid/invalid");
if (!["localhost","127.0.0.1"].includes(db.hostname) || db.pathname !== "/fithub_test" || !process.env.DEMO_UI_CLOCK)
  throw Error("Use npm run test:demo-ui from src");
export default defineConfig({
  testDir: "./demo-tests", workers: 1, fullyParallel: false, timeout: 180000,
  use: { channel: "msedge", headless: true, viewport: { width: 1440,height: 960 }, trace: "off", screenshot: "only-on-failure" },
  outputDir: ".local/demo-ui-results",
  reporter: "list",
  webServer: [
    { command: "node --import tsx test/demo-ui-server.ts", cwd: "backend", url: "http://127.0.0.1:3103/api/health", reuseExistingServer: false, timeout: 120000 },
    { command: "npm run dev --workspaces=false -- --host 127.0.0.1 --port 5175", cwd: "web-client", env: { VITE_API_BASE_URL: "http://127.0.0.1:3103",VITE_CACHE_DIR:"node_modules/.vite-demo" }, url: "http://127.0.0.1:5175", reuseExistingServer: false, timeout: 120000 },
    { command: "node ../node_modules/expo/bin/cli start --web --port 8083 --localhost", cwd: "mobile-client", env: { CI:"1",EXPO_PUBLIC_API_URL:"http://127.0.0.1:3103" }, url: "http://127.0.0.1:8083", reuseExistingServer: false, timeout: 180000 },
  ],
});
