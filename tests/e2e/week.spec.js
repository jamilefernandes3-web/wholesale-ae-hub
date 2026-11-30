import { test, expect } from '@playwright/test';

test('My Week: plan tasks, check them off, to-dos, routine', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.fill('#login-email', 'week@example.com');
  await page.fill('#login-password', 'test-password');
  await page.click('#login-submit');
  await page.getByRole('link', { name: 'My Week' }).click();
  await expect(page.locator('#week-strip .wk-day')).toHaveCount(7);
  await expect(page.locator('#week-strip .wk-day.today')).toHaveCount(1);
  await expect(page.locator('#day-card h2')).toContainText('Today');

  // add a task for today
  const day = page.locator('#day-card');
  await day.locator('[name=task-title]').fill('Visit Core Pilates');
  await day.locator('[name=task-type]').selectOption('visit');
  await day.locator('[name=task-duration]').selectOption('60');
  await day.getByRole('button', { name: 'Add' }).click();
  await expect(day.locator('.wk-task')).toContainText('Visit Core Pilates · 1h');
  await expect(page.locator('#week-strip .wk-day.today')).toContainText('Visit Core Pilates');

  // key date on another day
  await page.locator('#week-strip .wk-day').nth(6).click();
  await day.locator('[name=task-title]').fill('Market week');
  await day.getByLabel('Key date').check();
  await day.getByRole('button', { name: 'Add' }).click();
  await expect(page.locator('.wk-keys')).toContainText('Market week');

  // check off
  await page.locator('#week-strip .wk-day.today').click();
  await day.getByLabel('Done: Visit Core Pilates').check();
  await expect(day.locator('.wk-task.done')).toHaveCount(1);

  // anytime to-do
  const todo = page.locator('#todo-card');
  await todo.locator('[name=task-title]').fill('Order new line sheets');
  await todo.getByRole('button', { name: 'Add' }).click();
  await expect(todo).toContainText('Order new line sheets');

  // routine
  await page.fill('[name=routine-label]', 'Studio visits');
  await page.fill('[name=routine-value]', 'Tue & Thu');
  await page.locator('.wk-routine').getByRole('button', { name: 'Add' }).click();
  await expect(page.locator('.wk-routine')).toContainText('Tue & Thu');

  // persists
  await page.reload();
  await expect(page.locator('#day-card .wk-task.done')).toContainText('Visit Core Pilates');
  await expect(page.locator('#todo-card')).toContainText('Order new line sheets');
  await expect(page.locator('.wk-routine')).toContainText('Studio visits');
  await page.screenshot({ path: 'test-results/week.png', fullPage: true });
  expect(errors).toEqual([]);
});
