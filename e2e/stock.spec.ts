import { expect, Page, test } from '@playwright/test';
import { Api, loginUI, uniqueSuffix } from './helpers';

/** Pallets created by a test, unloaded afterwards so the suite is repeatable. */
let created: { code: string; number: string }[] = [];
let tech: Api;

test.beforeEach(async ({ request }) => {
  created = [];
  tech = await Api.login(request, 'technician');
});

test.afterEach(async () => {
  for (const { code, number } of created) await tech.unloadIfPresent(code, number);
});

async function fillLoadDialog(page: Page, values: { number: string; barcode: string; item: string; qty: string; dest?: string }) {
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Pallet number').fill(values.number);
  await dialog.getByLabel('Barcode').fill(values.barcode);
  await dialog.getByLabel('Item / product name').fill(values.item);
  await dialog.getByLabel('Quantity').fill(values.qty);
  if (values.dest) {
    await dialog.getByRole('combobox', { name: /Destination location/ }).click();
    await page.getByRole('option', { name: `${values.dest} — free` }).click();
  }
  return dialog;
}

test('technician loads a pallet, sees it on the map, then unloads it', async ({ page }) => {
  const [dest] = await tech.freeLocations();
  test.skip(!dest, 'warehouse is full');
  const number = `E2E-${uniqueSuffix()}`;
  created.push({ code: dest, number });
  const before = await tech.get('/api/locations/');

  await loginUI(page, 'technician');
  const cell = page.getByTestId(`location-${dest}`);
  await expect(cell).toHaveAttribute('data-state', 'free');

  await page.getByTestId('open-load').click();
  const dialog = await fillLoadDialog(page, { number, barcode: `BC-${number}`, item: 'Test widgets', qty: '42', dest });
  await dialog.getByRole('button', { name: 'Load pallet' }).click();

  await expect(page.getByTestId('notification')).toContainText(`Pallet ${number} loaded into ${dest}`);
  await expect(dialog).toBeHidden();
  await expect(cell).toHaveAttribute('data-state', 'occupied');
  await expect(page.getByTestId(`location-${dest}-status`)).toHaveText('Occupied');
  await expect(page.getByTestId('summary-occupied')).toHaveText(`${before.summary.occupied + 1} occupied`);
  // The new location is auto-selected and shows the pallet details.
  await expect(page.getByTestId('details-pallet-number')).toHaveText(number);
  await expect(page.getByTestId('details-item')).toHaveText('Test widgets');
  await expect(page.getByTestId('details-quantity')).toHaveText('42');

  // Independent check through the API.
  const stored = await tech.location(dest);
  expect(stored.pallet).toMatchObject({ pallet_number: number, quantity: 42, item_name: 'Test widgets', status: 'in_stock' });

  await page.getByRole('button', { name: 'Unload to A1' }).click();
  await page.getByTestId('confirm-unload').click();
  await expect(page.getByTestId('notification')).toContainText(`Pallet ${number} unloaded from ${dest} to A1`);
  await expect(cell).toHaveAttribute('data-state', 'free');
  await expect(page.getByTestId('details-state')).toHaveText('Free');
  expect((await tech.location(dest)).occupied).toBe(false);
  const inStock = await tech.get(`/api/pallets/?status=in_stock&q=${number}`);
  expect(inStock).toHaveLength(0);
});

test('load form validates input and creates nothing when invalid', async ({ page }) => {
  const occupiedBefore = (await tech.get('/api/locations/')).summary.occupied;
  await loginUI(page, 'technician');
  await page.getByTestId('open-load').click();
  const dialog = await fillLoadDialog(page, { number: 'bad number!', barcode: 'x', item: '   ', qty: '0' });
  await dialog.getByRole('button', { name: 'Load pallet' }).click();

  await expect(dialog.getByText('Required: 1–32 letters, digits, - or _.')).toBeVisible();
  await expect(dialog.getByText('Required: 4–64 letters, digits or -.')).toBeVisible();
  await expect(dialog.getByText('Item name is required.')).toBeVisible();
  await expect(dialog.getByText('Whole number from 1 to 100000.')).toBeVisible();
  await expect(dialog.getByText('Choose a destination.')).toBeVisible();
  await expect(dialog).toBeVisible();
  expect((await tech.get('/api/locations/')).summary.occupied).toBe(occupiedBefore);
});

test('server rejects a pallet number that is already in stock', async ({ page }) => {
  const [first, second] = await tech.freeLocations();
  test.skip(!second, 'needs two free locations');
  const number = `E2E-${uniqueSuffix()}`;
  created.push({ code: first, number });
  await tech.load(first, number);

  await loginUI(page, 'technician');
  await page.getByTestId(`location-${second}`).click();
  await page.getByRole('button', { name: `Load into ${second}` }).click();
  const dialog = await fillLoadDialog(page, { number, barcode: `OTHER-${number}`, item: 'Duplicate', qty: '1' });
  await expect(dialog.getByRole('combobox', { name: /Destination location/ })).toHaveText(`${second} — free`);
  await dialog.getByRole('button', { name: 'Load pallet' }).click();

  await expect(dialog.getByText(`Pallet ${number} is already in stock at ${first}.`)).toBeVisible();
  await expect(dialog.getByTestId('load-error')).toBeVisible();
  expect((await tech.location(second)).occupied).toBe(false);
});

test('changes from another session appear on the map within five seconds', async ({ page }) => {
  const [dest] = await tech.freeLocations();
  test.skip(!dest, 'warehouse is full');
  const number = `E2E-${uniqueSuffix()}`;
  created.push({ code: dest, number });

  await loginUI(page, 'auditor');
  const cell = page.getByTestId(`location-${dest}`);
  await expect(cell).toHaveAttribute('data-state', 'free');

  // Another session (the technician via the API) loads into that location.
  const pallet = await tech.load(dest, number);
  await expect(cell).toHaveAttribute('data-state', 'occupied', { timeout: 5_000 });
  await cell.click();
  await expect(page.getByTestId('details-pallet-number')).toHaveText(number);

  // ...and unloads it again.
  const res = await tech.post('/api/operations/unload/', { location: dest, pallet_id: pallet.id });
  expect(res.status()).toBe(200);
  await expect(cell).toHaveAttribute('data-state', 'free', { timeout: 5_000 });
});

test('a stale unload is refused when the location changed in another session', async ({ page }) => {
  const [dest] = await tech.freeLocations();
  test.skip(!dest, 'warehouse is full');
  const original = `E2E-${uniqueSuffix()}`;
  const replacement = `E2E-${uniqueSuffix()}R`;
  created.push({ code: dest, number: original }, { code: dest, number: replacement });
  const first = await tech.load(dest, original);

  await loginUI(page, 'technician');
  await page.getByTestId(`location-${dest}`).click();
  await expect(page.getByTestId('details-pallet-number')).toHaveText(original);
  await page.getByRole('button', { name: 'Unload to A1' }).click();

  // Meanwhile another session swaps the pallet at this location.
  await tech.post('/api/operations/unload/', { location: dest, pallet_id: first.id });
  await tech.load(dest, replacement);

  // Once polling catches up the confirm button is disabled with a warning.
  await expect(page.getByText('This location changed in another session')).toBeVisible({ timeout: 6_000 });
  await expect(page.getByTestId('confirm-unload')).toBeDisabled();

  // The API also refuses the stale request on its own.
  const stale = await tech.post('/api/operations/unload/', { location: dest, pallet_id: first.id });
  expect(stale.status()).toBe(409);
  expect((await tech.location(dest)).pallet.pallet_number).toBe(replacement);
});
