// Testes do site no navegador. Antes, suba o PostgreSQL e a API (veja o README.md desta pasta).
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.mjs",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://127.0.0.1:5500",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // o service worker (sw.js) só liga no teste "sem internet", para os outros verem a rede de verdade
    serviceWorkers: "block",
  },
  // Chrome (computador e Android) e o motor do Safari, o WebKit (Mac e iPhone)
  projects: [
    { name: "computador", use: { ...devices["Desktop Chrome"] } },
    { name: "celular", use: { ...devices["Pixel 7"] } },
    { name: "safari", use: { ...devices["Desktop Safari"] } },
    { name: "iphone", use: { ...devices["iPhone 15"] } },
  ],
  // o site e o Supabase de mentira (a API e o banco sobem antes, à parte)
  webServer: {
    command: "node servidor.mjs",
    url: "http://127.0.0.1:5500/index.html",
    reuseExistingServer: !process.env.CI,
  },
});
