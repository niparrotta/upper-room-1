import { test, expect, Page } from '@playwright/test';

function randomId() {
  return Math.random().toString(36).slice(2, 9);
}

async function registerAndLogin(page: Page): Promise<void> {
  const email = `asktest-${randomId()}@example.com`;
  const password = 'Password123!';

  const regRes = await page.request.post('/api/auth/email/register', {
    data: { email, password },
  });
  expect(regRes.ok()).toBeTruthy();
}

async function createQuestion(page: Page, questionText: string): Promise<number> {
  const response = await page.request.post('/api/scripture-questions', {
    data: { questionText },
  });
  expect(response.ok()).toBeTruthy();
  const body = await response.json();
  return body.id as number;
}

test.describe('ASK tab three-dots dropdown interactions', () => {
  test('Seeking question shows guidance text instead of an add-answer button', async ({ page }) => {
    await registerAndLogin(page);

    const questionId = await createQuestion(
      page,
      'Why did the disciples not understand?',
    );

    await page.goto('/inner-room');
    await page.waitForSelector('[data-testid="page-inner-room"]', { timeout: 15000 });

    const card = page.getByTestId(`card-question-${questionId}`);
    await expect(card).toBeVisible();
    await expect(card.getByText('SEEKING', { exact: false })).toBeVisible();

    // Expand the card and verify guidance text is shown in place of an answer button
    await page.getByTestId(`button-chevron-question-${questionId}`).click();
    await expect(page.getByTestId(`guidance-answer-${questionId}`)).toBeVisible();

    // "Mark as received" option must not appear in the three-dot dropdown
    await page.getByTestId(`button-options-question-${questionId}`).click();
    await expect(page.getByTestId(`button-mark-received-${questionId}`)).not.toBeVisible();
  });

  test('Delete Question shows confirmation sheet and removes the question on confirm', async ({ page }) => {
    await registerAndLogin(page);

    const questionId = await createQuestion(page, 'What is the meaning of grace?');

    await page.goto('/inner-room');
    await page.waitForSelector('[data-testid="page-inner-room"]', { timeout: 15000 });

    const card = page.getByTestId(`card-question-${questionId}`);
    await expect(card).toBeVisible();

    await page.getByTestId(`button-options-question-${questionId}`).click();

    const deleteQuestionBtn = page.getByTestId(`button-delete-question-${questionId}`);
    await expect(deleteQuestionBtn).toBeVisible();
    await deleteQuestionBtn.click();

    await expect(page.getByTestId('button-delete-question-cancel')).toBeVisible();
    await expect(page.getByTestId('button-delete-question-confirm')).toBeVisible();
    await expect(page.getByText('Delete this?')).toBeVisible();

    await page.getByTestId('button-delete-question-confirm').click();

    await expect(page.getByTestId('button-delete-question-confirm')).not.toBeVisible();
    await expect(card).not.toBeVisible();
  });

  test('Clicking the backdrop closes the dropdown without deleting the question', async ({ page }) => {
    await registerAndLogin(page);

    const questionId = await createQuestion(
      page,
      'What does it mean to walk by faith?',
    );

    await page.goto('/inner-room');
    await page.waitForSelector('[data-testid="page-inner-room"]', { timeout: 15000 });

    const card = page.getByTestId(`card-question-${questionId}`);
    await expect(card).toBeVisible();

    await page.getByTestId(`button-options-question-${questionId}`).click();

    const deleteQuestionBtn = page.getByTestId(`button-delete-question-${questionId}`);
    await expect(deleteQuestionBtn).toBeVisible();

    await page.getByTestId('backdrop-options-menu').click({ force: true });

    await expect(deleteQuestionBtn).not.toBeVisible();
    await expect(card).toBeVisible();
    await expect(page.getByTestId('button-delete-question-confirm')).not.toBeVisible();
  });
});
