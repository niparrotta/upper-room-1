import { defineConfig, devices } from '@playwright/test';
import { execSync } from 'child_process';

function findChromium(): string | undefined {
  try {
    return execSync('which chromium-browser 2>/dev/null || which chromium 2>/dev/null', {
      encoding: 'utf8',
    }).trim() || undefined;
  } catch {
    return undefined;
  }
}

const systemChromium = findChromium();

const baseURL = process.env.PLAYWRIGHT_BASE_URL ||
  (process.env.REPLIT_DOMAINS
    ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}`
    : 'http://localhost:5000');

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 400, height: 720 },
        launchOptions: systemChromium
          ? { executablePath: systemChromium, args: ['--no-sandbox', '--disable-setuid-sandbox'] }
          : { args: ['--no-sandbox', '--disable-setuid-sandbox'] },
      },
    },
  ],
});
