import { expect, test } from '@playwright/test';
import { Api, credentials, loginUI, logoutUI, uniqueSuffix } from './helpers';

test('auditor dashboard counts match the live warehouse and show 7 days of history', async ({ page, request }) => {
  const api = await Api.login(request, 'auditor');
  await loginUI(page, 'auditor');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' }).click();

  const { summary } = await api.get('/api/locations/');
  await expect(page.getByTestId('stat-occupied')).toHaveText(String(summary.occupied));
  await expect(page.getByTestId('stat-free')).toHaveText(String(summary.free));
  expect(summary.occupied + summary.free).toBe(24);

  await expect(page.getByTestId('history-chart').locator('canvas').first()).toBeVisible();
  const rows = page.getByTestId('history-table').locator('tbody tr');
  await expect(rows).toHaveCount(7);
  // Today's (last) row is the live state, so it must equal the current counts.
  await expect(rows.last().locator('td').nth(1)).toHaveText(String(summary.occupied));
  await expect(rows.last().locator('td').nth(2)).toHaveText(String(summary.free));
  await expect(page.getByTestId('pallet-table').locator('tbody tr')).toHaveCount(summary.occupied);
});

test('admin creates a technician, who can sign in until access is removed', async ({ page }) => {
  const username = `e2e_tech_${uniqueSuffix().toLowerCase()}`;
  const password = `E2e-${uniqueSuffix()}-pass-${Date.now()}`;

  await loginUI(page, 'admin');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Users' }).click();
  await page.getByRole('button', { name: 'Create user' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Username').fill(username);
  await dialog.getByLabel('Initial password').fill(password);
  await dialog.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByTestId('notification')).toContainText(`User ${username} created as technician`);
  // Admin accounts are protected from edits in the UI.
  await expect(page.getByTestId(`user-row-${credentials('admin').username}`)).toContainText('Protected');
  await logoutUI(page);

  await loginUI(page, { username, password });
  await expect(page.getByTestId('open-load')).toBeVisible();
  await logoutUI(page);

  await loginUI(page, 'admin');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Users' }).click();
  const row = page.getByTestId(`user-row-${username}`);
  await row.getByRole('button', { name: 'Remove access' }).click();
  await page.getByTestId('confirm-remove-access').click();
  await expect(row.getByTestId('user-status')).toHaveText('Access removed');
  await logoutUI(page);

  await page.getByLabel('Username').fill(username);
  await page.getByLabel(/^Password/).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByTestId('login-error')).toContainText('Invalid username or password');
});

test('map is usable on a phone-sized screen @mobile', async ({ page }) => {
  await loginUI(page, 'technician');
  await expect(page.locator('[data-testid^="location-"][data-state]')).toHaveCount(25);
  await expect(page.getByTestId('location-A1')).toHaveAttribute('data-state', 'transfer');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByRole('link', { name: 'Shuttle' })).toBeVisible();
});
