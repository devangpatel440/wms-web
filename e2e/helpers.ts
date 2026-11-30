import { APIRequestContext, expect, Page } from '@playwright/test';

export type DemoRole = 'admin' | 'auditor' | 'technician';

export const API_URL = (
  process.env.API_BASE_URL ||
  process.env.VITE_API_BASE_URL ||
  process.env.REACT_APP_API_BASE_URL ||
  'http://127.0.0.1:8000'
).replace(/\/+$/, '');

/** Credentials come only from EVAL_* variables; nothing is embedded in the repository. */
export function credentials(role: DemoRole) {
  const prefix = `EVAL_${role.toUpperCase()}`;
  const username = process.env[`${prefix}_USERNAME`];
  const password = process.env[`${prefix}_PASSWORD`];
  if (!username || !password) {
    throw new Error(`Set ${prefix}_USERNAME and ${prefix}_PASSWORD to run the end-to-end tests.`);
  }
  return { username, password };
}

/** Unique, valid pallet number/barcode per test run so reruns never collide. */
export function uniqueSuffix() {
  return `${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`.toUpperCase();
}

export async function loginUI(page: Page, role: DemoRole | { username: string; password: string }) {
  const { username, password } = typeof role === 'string' ? credentials(role) : role;
  await page.goto('/login');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel(/^Password/).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByTestId('current-user')).toContainText(username);
}

export async function logoutUI(page: Page) {
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Warehouse sign in' })).toBeVisible();
}

/** Thin API client used for test setup, cleanup and independent verification of UI results. */
export class Api {
  constructor(
    private request: APIRequestContext,
    private token: string,
  ) {}

  static async login(request: APIRequestContext, role: DemoRole): Promise<Api> {
    const res = await request.post(`${API_URL}/api/auth/login/`, { data: credentials(role) });
    expect(res.status(), `API login as ${role}`).toBe(200);
    return new Api(request, (await res.json()).token);
  }

  private headers() {
    return { Authorization: `Bearer ${this.token}` };
  }

  async get<T = any>(path: string): Promise<T> {
    const res = await this.request.get(`${API_URL}${path}`, { headers: this.headers() });
    expect(res.ok(), `GET ${path} -> ${res.status()}`).toBeTruthy();
    return res.json();
  }

  async status(path: string): Promise<number> {
    return (await this.request.get(`${API_URL}${path}`, { headers: this.headers() })).status();
  }

  post(path: string, data: unknown) {
    return this.request.post(`${API_URL}${path}`, { headers: this.headers(), data });
  }

  async locations(): Promise<any[]> {
    return (await this.get('/api/locations/')).locations;
  }

  async location(code: string) {
    return (await this.locations()).find((l) => l.code === code);
  }

  async freeLocations(): Promise<string[]> {
    return (await this.locations()).filter((l) => l.kind === 'storage' && !l.occupied).map((l) => l.code);
  }

  async load(destination: string, pallet_number: string, barcode = `BC-${pallet_number}`) {
    const res = await this.post('/api/operations/load/', {
      pallet_number,
      barcode,
      item_name: 'E2E setup pallet',
      quantity: 5,
      destination,
    });
    expect(res.status(), `load ${pallet_number} into ${destination}`).toBe(201);
    return res.json();
  }

  /** Cleanup helper: unload whatever is at ``code`` if it still holds a pallet with this number. */
  async unloadIfPresent(code: string, palletNumber: string) {
    const loc = await this.location(code);
    if (loc?.pallet?.pallet_number === palletNumber) {
      await this.post('/api/operations/unload/', { location: code, pallet_id: loc.pallet.id });
    }
  }
}
