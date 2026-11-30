// End-to-end tests for the 10 Phase 1 acceptance checks, run against the
// in-browser test backend (same rules as the Supabase schema).
import { test, expect } from '@playwright/test';
import path from 'node:path';

const fx = (f) => path.resolve('tests/fixtures', f);
test.describe.configure({ mode: 'serial' });
let page;

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGEERROR', e.stack); });
  page.errors = errors;
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.fill('#login-email', 'tester@example.com');
  await page.fill('#login-password', 'test-password');
  await page.click('#login-submit');
  await expect(page.getByRole('heading', { name: /Hi tester/ })).toBeVisible();
});
test.afterAll(async () => { expect(page.errors).toEqual([]); });

async function addAccount(f) {
  await page.goto('/#/accounts');
  await page.click('#add-account');
  for (const [k, v] of Object.entries(f)) {
    const el = page.locator(`#account-form [name=${k}]`);
    if ((await el.evaluate((n) => n.tagName)) === 'SELECT') await el.selectOption(v); else await el.fill(v);
  }
  await page.click('#account-save');
}

test('1. add a new account', async () => {
  await addAccount({ studio_name: 'Mile High Pilates', account_number: '1001', status: 'active', category: 'Pilates',
    buyer_name: 'Jo Park', street: '1437 Bannock St', city: 'Denver', state: 'CO', zip: '80202' });
  await expect(page.locator('#profile-name')).toHaveText('Mile High Pilates');
  await expect(page.locator('#profile-number')).toHaveText('1001');
  await addAccount({ studio_name: 'Bridge Yoga', account_number: 'PDX-77', status: 'inactive', category: 'Yoga', street: '1221 SW 4th Ave', city: 'Portland', state: 'OR' });
  await expect(page.locator('#profile-name')).toHaveText('Bridge Yoga');
});

test('2. edit account information', async () => {
  await page.click('#edit-account');
  await page.fill('#account-form [name=buyer_name]', 'Sam Lee');
  await page.fill('#account-form [name=phone]', '503-555-0100');
  await page.click('#account-save');
  await expect(page.getByText('Sam Lee')).toBeVisible();
  await page.selectOption('#profile-status', 'high_potential');
  await expect(page.locator('.page-head [data-status=high_potential]')).toBeAttached();
});

test('9. duplicate account numbers are rejected', async () => {
  await addAccount({ studio_name: 'Copycat Studio', account_number: ' 1001 ' });
  await expect(page.getByRole('alert')).toContainText('1001 is already used by Mile High Pilates');
  await page.click('.modal header .icon-btn');
});

test('3. search by account number', async () => {
  await page.goto('/#/accounts');
  await page.fill('#account-search', 'PDX-77');
  await expect(page.locator('#accounts-table tbody tr')).toHaveCount(1);
  await expect(page.locator('#accounts-table tbody tr')).toContainText('Bridge Yoga');
});

test('4. filter accounts by status', async () => {
  await page.goto('/#/accounts');
  await page.fill('#account-search', '');
  await page.selectOption('#filter-status', 'active');
  await expect(page.locator('#accounts-table tbody tr')).toHaveCount(1);
  await expect(page.locator('#accounts-table tbody tr')).toContainText('Mile High Pilates');
  await page.selectOption('#filter-status', 'high_potential');
  await expect(page.locator('#accounts-table tbody tr')).toContainText('Bridge Yoga');
});

test('5. add a prospect', async () => {
  await page.goto('/#/prospects');
  await page.click('#add-prospect');
  const f = { studio_name: 'Sunset Barre', category: 'Barre', contact_name: 'Rae Kim', contact_email: 'rae@sunset.com',
    street: '200 N Spring St', city: 'Los Angeles', state: 'CA', potential_value: '12000', next_follow_up_date: '2026-12-05' };
  for (const [k, v] of Object.entries(f)) await page.fill(`#prospect-form [name=${k}]`, v);
  await page.selectOption('#prospect-form [name=outreach_status]', 'contacted');
  await page.click('#prospect-save');
  await expect(page.getByRole('heading', { name: 'Sunset Barre' })).toBeVisible();
  // activity on the prospect, to verify history carries over on conversion
  await page.fill('#activity-form [name=description]', 'Intro call, interested in spring line');
  await page.click('#activity-form button');
  await expect(page.locator('.timeline')).toContainText('Intro call');
});

test('6. convert a prospect into an account', async () => {
  await page.click('#convert-prospect');
  await page.fill('#convert-form [name=account_number]', '1001');
  await page.click('#convert-submit');
  await expect(page.getByRole('alert')).toContainText('already exists');
  await page.fill('#convert-form [name=account_number]', '2002');
  await page.click('#convert-submit');
  await expect(page.locator('#profile-name')).toHaveText('Sunset Barre');
  await expect(page.locator('#profile-number')).toHaveText('2002');
  await expect(page.getByText('Rae Kim')).toBeVisible();
  await page.getByRole('tab', { name: 'Activity' }).click();
  await expect(page.locator('.timeline')).toContainText('Intro call, interested in spring line');
  await expect(page.locator('.timeline')).toContainText('Converted from prospect (potential value $12000)');
});

test('7. record an account activity', async () => {
  await page.selectOption('#activity-form [name=type]', 'visit');
  await page.fill('#activity-form [name=description]', 'Visited studio, reviewed holiday assortment');
  await page.fill('#activity-form [name=next_step]', 'Send line sheet Friday');
  await page.click('#activity-form button');
  await expect(page.locator('.timeline li').first()).toContainText('Studio visit');
  await expect(page.locator('.timeline li').first()).toContainText('Next step: Send line sheet Friday');
  await page.getByRole('tab', { name: 'Notes' }).click();
  await page.fill('#notes-text', 'Buyer prefers Tuesday calls.');
  await page.click('#notes-save');
  await page.reload();
  await page.getByRole('tab', { name: 'Notes' }).click();
  await expect(page.locator('#notes-text')).toHaveValue('Buyer prefers Tuesday calls.');
});

test('8. import a CSV report (with duplicate detection)', async () => {
  await page.goto('/#/import');
  await page.setInputFiles('#import-file', fx('accounts-report.csv'));
  await expect(page.locator('#mapping-table')).toContainText('Customer #');
  await expect(page.locator('select[data-col="Customer #"]')).toHaveValue('account_number');
  await page.click('#to-preview');
  const s = page.locator('#import-preview-summary');
  await expect(s).toContainText('3new accounts');
  await expect(s).toContainText('1updates');
  await expect(s).toContainText('1duplicate numbers in file');
  await expect(s).toContainText('1errors');
  await expect(page.locator('#preview-table')).toContainText('Missing account number');
  await expect(page.locator('#preview-table')).toContainText('appears 2 times in file');
  await page.click('#run-import');
  await expect(page.locator('#import-result')).toContainText('3accounts added');
  await expect(page.locator('#import-result')).toContainText('1accounts updated');
  // existing account kept its buyer (blank in file) and got the new last order date
  await page.goto('/#/accounts');
  await page.fill('#account-search', '1001');
  await expect(page.locator('#accounts-table tbody tr')).toHaveCount(1);
  await expect(page.locator('#accounts-table tbody tr')).toContainText('Jo Park');
  await expect(page.locator('#accounts-table tbody tr')).toContainText('Nov 1, 2026');
  await page.fill('#account-search', '0012345');
  await expect(page.locator('#accounts-table tbody tr')).toContainText('Core Pilates SF');
});

test('8b. import an Excel report, re-import does not duplicate', async () => {
  await page.goto('/#/import');
  await page.setInputFiles('#import-file', fx('accounts-report.xlsx'));
  await page.click('#to-preview');
  const s = page.locator('#import-preview-summary');
  await expect(s).toContainText('1new accounts');
  await expect(s).toContainText('1no change'); // 0012345 already exists, blanks ignored
  await page.click('#run-import');
  await expect(page.locator('#import-result')).toContainText('1accounts added');
  await page.goto('/#/accounts');
  await page.fill('#account-search', '0012345');
  await expect(page.locator('#accounts-table tbody tr')).toHaveCount(1);
});

test('10. accounts appear on the map; bad addresses are flagged', async () => {
  await page.goto('/#/map');
  // geocoder runs in the background; wait for all resolvable pins
  await expect(page.locator('#map-count')).toContainText('6 on map', { timeout: 20000 });
  await expect(page.locator('path.pin')).toHaveCount(6);
  await expect(page.locator('#not-mapped')).toContainText('Nowhere Studio');
  await expect(page.locator('#not-mapped')).toContainText('Address not found');
  // popup
  await page.fill('#map-search', 'PDX-77');
  await page.locator('.results button').first().click();
  const pop = page.locator('.leaflet-popup-content');
  await expect(pop).toContainText('Bridge Yoga');
  await expect(pop).toContainText('PDX-77');
  await expect(pop).toContainText('Sam Lee');
  await expect(pop).toContainText('High-Potential');
  // filter by status updates pins
  await page.selectOption('#map-status', 'high_potential');
  await expect(page.locator('path.pin')).toHaveCount(2);
  await page.selectOption('#map-status', '');
  // archiving removes from map automatically
  await page.goto('/#/accounts');
  await page.fill('#account-search', 'PDX-77');
  await page.locator('#accounts-table tbody tr').first().click();
  await page.click('#archive-account');
  await page.goto('/#/map');
  await expect(page.locator('path.pin')).toHaveCount(5);
  await page.screenshot({ path: 'test-results/map.png' });
});

test('dashboard reflects the data', async () => {
  await page.goto('/#/');
  await expect(page.locator('#dash-tiles')).toContainText('6Total accounts');
  await page.screenshot({ path: 'test-results/dashboard.png', fullPage: true });
});
