import { expect, test } from '@playwright/test';
import { Api, API_URL, credentials, loginUI } from './helpers';

test.describe('authentication and role-based access', () => {
  test('rejects a wrong password and stays on the login page', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Username').fill(credentials('technician').username);
    await page.getByLabel(/^Password/).fill('definitely-not-the-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByTestId('login-error')).toContainText('Invalid username or password');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('redirects anonymous users to login', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('technician can operate stock but has no dashboard or user admin', async ({ page }) => {
    await loginUI(page, 'technician');
    await expect(page.getByTestId('open-load')).toBeVisible();
    const nav = page.getByRole('navigation', { name: 'Main' });
    await expect(nav.getByRole('link', { name: 'Shuttle' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Dashboard' })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Users' })).toHaveCount(0);
    await page.goto('/users');
    await expect(page).toHaveURL(/\/$/); // guarded route sends them back to the map
  });

  test('auditor is read-only in the UI and the API refuses stock operations', async ({ page, request }) => {
    await loginUI(page, 'auditor');
    await expect(page.getByRole('heading', { name: 'Warehouse map' })).toBeVisible();
    await expect(page.getByTestId('open-load')).toHaveCount(0);

    // Selecting an occupied location shows details but no Unload action.
    await page.locator('[data-state="occupied"]').first().click();
    await expect(page.getByTestId('details-pallet-number')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Unload to A1' })).toHaveCount(0);

    // Backend enforcement, independent of the UI.
    const auditor = await Api.login(request, 'auditor');
    const [free] = await auditor.freeLocations();
    const load = await auditor.post('/api/operations/load/', {
      pallet_number: 'AUDIT-TRY', barcode: 'AUDIT-TRY', item_name: 'x', quantity: 1, destination: free,
    });
    expect(load.status()).toBe(403);
    expect((await auditor.location(free)).occupied).toBe(false);
    expect(await auditor.status('/api/users/')).toBe(403);
    expect((await request.get(`${API_URL}/api/locations/`)).status()).toBe(401); // no token at all
  });

  test('every role can view the shuttle status', async ({ page, request }) => {
    const shuttle = (await (await Api.login(request, 'auditor')).get('/api/shuttles/'))[0];
    for (const role of ['technician', 'auditor', 'admin'] as const) {
      await loginUI(page, role);
      await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Shuttle' }).click();
      await expect(page.getByTestId('shuttle-identifier')).toHaveText(shuttle.identifier);
      await expect(page.getByTestId('shuttle-battery')).toHaveText(`${shuttle.battery_percent}%`);
      await expect(page.getByTestId('shuttle-status')).toHaveText(shuttle.status_label);
      await page.getByRole('button', { name: 'Sign out' }).click();
    }
  });
});
