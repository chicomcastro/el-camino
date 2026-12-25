import { defineConfig } from '@playwright/test';

// CAMINO_CHROME: caminho de um Chrome já instalado (opcional; na CI usa o Chromium do Playwright).
const executablePath = process.env.CAMINO_CHROME || undefined;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:8137',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    serviceWorkers: 'block', // só o teste offline usa
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    launchOptions: { executablePath, args: executablePath ? ['--no-sandbox'] : [] },
  },
  webServer: { command: 'python3 -m http.server 8137', url: 'http://localhost:8137/index.html', reuseExistingServer: !process.env.CI, stdout: 'ignore', stderr: 'ignore' },
});
