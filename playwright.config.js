import { defineConfig } from "@playwright/test";
export default defineConfig({
  use: {
    channel: "chrome",
    baseURL: "http://127.0.0.1:4356",
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4356",
    url: "http://127.0.0.1:4356",
  },
});
