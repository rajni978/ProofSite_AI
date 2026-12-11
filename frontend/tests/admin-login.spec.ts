import { test, expect } from '@playwright/test';

test('Admin can log in successfully', async ({ page }) => {
  const email = process.env.E2E_ADMIN_EMAIL;
  const password = process.env.E2E_ADMIN_PASSWORD;

  expect(email, 'Admin email is missing').toBeTruthy();
  expect(password, 'Admin password is missing').toBeTruthy();

  await page.goto('/login');

  await page.getByLabel('Work email').fill(email!);
await page.locator('#login-password').fill(password!);

  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page).toHaveURL(/\/dashboard\/admin/);
});
