import { test, expect, Page } from '@playwright/test';
import { Client } from 'pg';

function randomId() {
  return Math.random().toString(36).slice(2, 9);
}

async function registerAndLogin(page: Page): Promise<string> {
  const email = `enctest-${randomId()}@example.com`;
  const password = 'Password123!';

  const regRes = await page.request.post('/api/auth/email/register', {
    data: { email, password },
  });
  expect(regRes.ok()).toBeTruthy();
  const body = await regRes.json();
  return body.userId as string;
}

async function dbClient(): Promise<Client> {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  return client;
}

async function seedFriendsForUser(userId: string, count: number): Promise<string[]> {
  const client = await dbClient();
  const fakeIds: string[] = [];
  try {
    for (let i = 0; i < count; i++) {
      const fakeId = `enc-fake-${randomId()}`;
      fakeIds.push(fakeId);
      await client.query(
        `INSERT INTO users (id, email, first_name, last_name)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (id) DO NOTHING`,
        [fakeId, `${fakeId}@testenc.example.com`, `Friend${i + 1}`, 'Tester'],
      );
      await client.query(
        `INSERT INTO friends (user_id, friend_id, status) VALUES ($1, $2, 'accepted')`,
        [userId, fakeId],
      );
    }
  } finally {
    await client.end();
  }
  return fakeIds;
}

async function cleanupFriends(userId: string, fakeIds: string[]): Promise<void> {
  const client = await dbClient();
  try {
    await client.query(`DELETE FROM friends WHERE user_id = $1`, [userId]);
    for (const fakeId of fakeIds) {
      await client.query(`DELETE FROM users WHERE id = $1`, [fakeId]);
    }
  } finally {
    await client.end();
  }
}

test.describe('Encourage button inside the friends drawer', () => {
  test('Encourage button opens EncourageSheet and does not navigate to profile', async ({ page }) => {
    const userId = await registerAndLogin(page);

    // Seed 7 friends so the "View all" button appears (threshold is >6)
    const fakeIds = await seedFriendsForUser(userId, 7);

    try {
      await page.goto('/leaderboard');
      // Wait for the page to render (not networkidle — app has continuous polling)
      await page.waitForLoadState('domcontentloaded');

      // Dismiss any onboarding modals
      const skipBtn = page.getByRole('button', { name: /skip|continue|got it/i });
      if (await skipBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await skipBtn.click();
      }

      // The "View all" button should be visible since there are 7 friends
      const viewAllBtn = page.getByTestId('button-view-all-friends');
      await expect(viewAllBtn).toBeVisible({ timeout: 15000 });
      await viewAllBtn.click();

      // Wait for drawer to open
      const drawer = page.getByTestId('sheet-all-friends');
      await expect(drawer).toBeVisible({ timeout: 5000 });

      // Find the first encourage button inside the drawer
      const encourageBtn = drawer.locator('[data-testid^="button-encourage-"]').first();
      await expect(encourageBtn).toBeVisible({ timeout: 5000 });

      // Record URL before clicking to verify no navigation happens
      const urlBefore = page.url();

      // Click the encourage button inside the drawer — this is the regression being tested.
      // vaul's drag handler used to intercept the pointer event, preventing the click.
      await encourageBtn.click();

      // EncourageSheet should appear (rendered as a portal above the drawer)
      await expect(page.getByText('Send Encouragement')).toBeVisible({ timeout: 5000 });

      // URL must not have changed — the card's profile navigation must NOT have fired
      expect(page.url()).toBe(urlBefore);

      // Select the first message
      const firstMsg = page.locator('[data-testid^="button-msg-"]').first();
      await expect(firstMsg).toBeVisible({ timeout: 3000 });
      await firstMsg.click();

      // EncourageSheet should close
      await expect(page.getByText('Send Encouragement')).not.toBeVisible({ timeout: 5000 });

      // Toast confirmation should appear
      await expect(page.getByText(/encouragement sent/i)).toBeVisible({ timeout: 5000 });

      // Still on leaderboard — no profile navigation
      expect(page.url()).toBe(urlBefore);
    } finally {
      await cleanupFriends(userId, fakeIds);
    }
  });

  test('Encourage button in drawer does not trigger profile navigation on click', async ({ page }) => {
    const userId = await registerAndLogin(page);
    const fakeIds = await seedFriendsForUser(userId, 7);

    try {
      await page.goto('/leaderboard');
      await page.waitForLoadState('domcontentloaded');

      const skipBtn = page.getByRole('button', { name: /skip|continue|got it/i });
      if (await skipBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await skipBtn.click();
      }

      const viewAllBtn = page.getByTestId('button-view-all-friends');
      await expect(viewAllBtn).toBeVisible({ timeout: 10000 });
      await viewAllBtn.click();

      const drawer = page.getByTestId('sheet-all-friends');
      await expect(drawer).toBeVisible({ timeout: 5000 });

      // Record the current path
      const urlBefore = page.url();
      expect(urlBefore).toContain('/leaderboard');

      const encourageBtn = drawer.locator('[data-testid^="button-encourage-"]').first();
      await expect(encourageBtn).toBeVisible();

      // Click with dispatchEvent to simulate a real pointer sequence
      await encourageBtn.dispatchEvent('pointerdown');
      await encourageBtn.dispatchEvent('pointerup');
      await encourageBtn.click();

      // Must remain on the leaderboard — NOT navigated to a user profile
      await page.waitForTimeout(500);
      expect(page.url()).toContain('/leaderboard');
      expect(page.url()).not.toContain('/user/');
    } finally {
      await cleanupFriends(userId, fakeIds);
    }
  });
});
