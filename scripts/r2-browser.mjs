// Run with "node scripts/r2-browser.mjs" after seed:test and dev:test.
// All changes go through the real UI. The local Firestore REST client only reads.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as pause } from 'node:timers/promises';
import { randomInt } from 'node:crypto';
import path from 'node:path';

export { assert };
export const today = new Date().toISOString().slice(0, 10);
export const runId = String(Date.now()) + randomInt(100, 1000);
const project = 'demo-tms-test';
const appURL = 'http://127.0.0.1:4441';
const documents = 'http://127.0.0.1:8085/v1/projects/' + project +
  '/databases/(default)/documents/tenants/test-company/';
const output = fileURLToPath(new URL('../QA-EVIDENCE/round2-browser/', import.meta.url));
const roles = ['admin', 'dispatcher', 'accountant', 'driver', 'viewer'];
const sessions = new Map();
const results = [];
const screenshots = [];
const verified = new Set();
let browser;

// Reject redirects and use a fixed local origin, tenant and project, even if CI
// accidentally inherits production credentials or emulator environment overrides.
function decode(field) {
  if ('mapValue' in field) return fields(field.mapValue.fields);
  if ('arrayValue' in field) return (field.arrayValue.values || []).map(decode);
  if ('integerValue' in field) return Number(field.integerValue);
  if ('nullValue' in field) return null;
  return Object.values(field)[0];
}

function fields(data = {}) {
  return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, decode(v)]));
}

export async function list(collection) {
  assert.match(collection, /^[A-Za-z][A-Za-z0-9_-]*$/);
  const url = new URL(collection, documents);
  url.searchParams.set('pageSize', '250');
  const rows = [];
  for (;;) {
    const response = await fetch(url, {
      method: 'GET', redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { Authorization: 'Bearer owner' }, // Local emulator, independent readback only.
    });
    assert(response.ok, 'Emulator read failed for ' + collection + ' (' + response.status + ')');
    const data = await response.json();
    for (const doc of data.documents || []) rows.push({ ...fields(doc.fields), id: doc.name.split('/').at(-1) });
    if (!data.nextPageToken) return rows;
    url.searchParams.set('pageToken', data.nextPageToken);
  }
}

export async function waitForDoc(collection, predicate, timeoutMs = 20000) {
  const end = Date.now() + timeoutMs;
  do {
    const found = (await list(collection)).find(predicate);
    if (found) return found;
    await pause(200);
  } while (Date.now() < end);
  throw new Error('Timed out verifying persisted data in test-company/' + collection);
}

export async function screenshot(page, slug) {
  const role = sessions.get(page)?.role || 'app';
  const name = String(screenshots.length + 1).padStart(3, '0') + '-' + role + '-' +
    String(slug).replace(/[^a-zA-Z0-9_-]/g, '-') + '.png';
  await page.screenshot({ path: path.join(output, name), animations: 'disabled', timeout: 8000,
    mask: [page.locator('input[type=password]')] });
  screenshots.push(name);
}

// Queue expectations in display order, before the click. Dismiss and fail on
// unexpected confirmations or prompts, never approve an unspecified action.
export function expectDialog(page, pattern, promptReply) {
  const state = sessions.get(page);
  assert(state, 'Use login() before expectDialog()');
  const promise = new Promise((resolve, reject) => {
    const expected = { pattern, promptReply, resolve, reject };
    state.dialogs.push(expected);
    expected.timer = setTimeout(() => {
      state.dialogs = state.dialogs.filter(entry => entry !== expected);
      const error = new Error('Missing dialog ' + pattern);
      state.errors.push(error.message);
      reject(error);
    }, 20000);
  });
  // A click can fail before the caller reaches its await.
  promise.catch(() => {});
  return promise;
}

async function onDialog(state, dialog) {
  const next = state.dialogs.shift();
  if (next) clearTimeout(next.timer);
  try {
    const message = dialog.message();
    const matches = next && (next.pattern instanceof RegExp ? next.pattern.test(message) : message === next.pattern);
    if (!matches || (dialog.type() === 'prompt' && next.promptReply === undefined)) {
      await dialog.dismiss();
      throw new Error('Unexpected ' + dialog.type() + ': ' + message.slice(0, 300));
    }
    await dialog.accept(next.promptReply);
    next.resolve(message);
  } catch (error) {
    state.errors.push(error.message);
    next?.reject(error);
  }
}

function allowedHTTP(raw) {
  const url = new URL(raw);
  if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || url.username || url.password) return false;
  if (url.port === '4441' || url.port === '9099') return true;
  const target = decodeURIComponent(url.pathname + url.search);
  if (url.port === '8085') return target.includes('projects/' + project + '/databases/(default)');
  if (url.port === '9199') return /^\/v0\/b\/demo-tms-test\.(appspot\.com|firebasestorage\.app)\//.test(target);
  return false;
}

export async function login(role, phone = false) {
  assert(roles.includes(role), 'Unrecognized test role');
  const context = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1500, height: 1050 }, timezoneId: 'UTC', locale: 'en-US', serviceWorkers: 'block',
  });
  context.setDefaultTimeout(15000);
  await context.route('**/*', route => {
    if (allowedHTTP(route.request().url())) return route.continue();
    return route.abort('blockedbyclient');
  });
  await context.routeWebSocket('**/*', socket => {
    if (new URL(socket.url()).origin === 'ws://127.0.0.1:4441') socket.connectToServer();
    else socket.close();
  });
  const page = await context.newPage();
  const state = { role, dialogs: [], errors: [] };
  sessions.set(page, state);
  page.on('dialog', dialog => void onDialog(state, dialog));
  page.on('pageerror', error => state.errors.push(error.message.slice(0, 300)));
  await page.goto(appURL, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.locator('#email').waitFor({ timeout: 30000 });
  // Check the Vite runtime actually loaded by this browser before filling credentials.
  const config = await page.evaluate(async () => {
    const { app, auth, USING_EMULATOR } = await import('/src/lib/firebase.ts');
    return [app.options.projectId, USING_EMULATOR, auth.emulatorConfig?.host, auth.emulatorConfig?.port];
  });
  assert.deepEqual(config, [project, true, '127.0.0.1', 9099], 'Unexpected runtime. Refusing sign-in.');
  await page.locator('#email').fill(role + '@test.local');
  await page.locator('#password').fill('Test123!');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await page.getByRole('heading', { name: 'Dashboard Overview' }).waitFor({ timeout: 30000 });
  // The phone header hides its role text until the user menu opens.
  const roleLabel = page.locator('.app-header p.capitalize').filter({ hasText: new RegExp('^' + role + '$', 'i') }).first();
  await roleLabel.waitFor({ state: phone ? 'attached' : 'visible' });
  await screenshot(page, 'signed-in');
  verified.add(role);
  return page;
}

export async function navigate(page, label) {
  const sidebar = page.locator('.app-sidebar');
  await sidebar.waitFor();
  if (await sidebar.getAttribute('aria-hidden') === 'true') {
    await page.getByRole('button', { name: 'Open navigation menu' }).click();
  }
  await sidebar.getByRole('button', { name: label, exact: true }).click();
  const title = { Dashboard: 'Dashboard Overview', Invoices: 'Invoices & Factoring', Expenses: 'Expense Tracking' }[label] || label;
  await page.locator('main').getByRole('heading', { name: title, exact: true, level: 1 }).waitFor();
}

async function driverReport() {
  const page = await login('driver', true);
  await page.locator('.app-sidebar[aria-hidden="true"]').waitFor({ state: 'attached' });
  const report = page.getByRole('button', { name: 'Report a fuel stop' });
  // Keep the button above the fixed mobile navigation on the phone.
  await report.evaluate(button => button.scrollIntoView({ block: 'center' }));
  await screenshot(page, 'phone-dashboard');
  await report.click();
  const form = page.getByRole('dialog', { name: 'Report a fuel stop' });
  const vendor = 'Columbus ' + runId;
  await form.getByLabel('Date').fill(today);
  await form.getByLabel('State').fill('OH');
  await form.getByLabel('City').fill(vendor);
  await form.getByLabel('Gallons').fill('31.125');
  await form.getByLabel('Amount').fill('112.05');
  await screenshot(page, 'phone-fuel-report');
  await form.getByRole('button', { name: 'Send for approval' }).click();
  await form.waitFor({ state: 'hidden' });
  const saved = await waitForDoc('expenses', row => row.vendor === vendor);
  assert.equal(saved.driverId, 'drv-w2-1');
  assert.equal(saved.truckId, 'trk-3');
  assert.equal(saved.type, 'fuel');
  assert.equal(saved.state, 'OH');
  assert.equal(saved.date, today);
  assert.equal(saved.gallons, 31.125);
  assert.equal(saved.amount, 112.05);
  assert.equal(saved.status, 'pending');
  assert.equal(saved.submittedByDriver, true);
  assert.equal((await list('expenses')).filter(row => row.vendor === vendor).length, 1);
  await page.reload({ waitUntil: 'domcontentloaded' });
  const item = page.getByRole('list', { name: 'My recent fuel reports' }).getByRole('listitem')
    .filter({ hasText: '31.125 gal' }).filter({ hasText: '$112.05' }).first();
  await item.getByText('Waiting for approval').waitFor();
  await item.scrollIntoViewIfNeeded();
  await screenshot(page, 'phone-fuel-pending-reloaded');
}

async function readOnlyLoads(role) {
  const page = await login(role);
  if (role === 'driver') await page.setViewportSize({ width: 390, height: 844 });
  if (role === 'viewer') assert.equal(await page.getByRole('button', { name: 'Report a fuel stop' }).count(), 0);
  await navigate(page, 'Loads');
  await page.getByRole('button', { name: 'All loads', exact: true }).click();
  const main = page.locator('main');
  if (role === 'driver') {
    const own = main.getByTestId('load-card').filter({ hasText: 'T1030' });
    await own.getByText('T1030', { exact: true }).waitFor();
    assert.equal(await main.getByText('T1029', { exact: true }).count(), 0, 'Another driver’s load was visible');
    await own.scrollIntoViewIfNeeded();
    await screenshot(page, 'phone-loads');
    await own.getByRole('button', { name: 'View' }).click();
    await main.getByRole('heading', { name: 'Load #T1030' }).waitFor();
    await main.getByRole('button', { name: 'Close', exact: true }).click();
  }
  assert.equal(await main.getByText('OTHER-1', { exact: true }).count(), 0);
  assert.equal(await main.getByRole('button', { name: /^(Edit|Delete|Copy|Add Planned Load|Add Trip)$/i }).count(), 0);
  if (role === 'viewer') await screenshot(page, 'loads-read-only');
  await navigate(page, 'Trips');
  await screenshot(page, role === 'driver' ? 'phone-trips' : 'trips-read-only');
}

async function monthCycle(withNote) {
  const page = await login('admin');
  await navigate(page, 'Settings & More');
  const d = new Date(today + 'T12:00:00Z');
  d.setUTCMonth(d.getUTCMonth() - (withNote ? 1 : 2), 1);
  const key = d.toISOString().slice(0, 7);
  const note = withNote ? 'Browser test ' + runId : '';
  const profile = row => row.id === 'companyProfile';
  const prior = (await waitForDoc('settings', profile)).closedMonths || {};
  assert(!Object.hasOwn(prior, key), 'Refusing to reopen an existing month lock');
  const input = page.locator('#closed-month');
  await input.fill(key);
  await page.locator('#closed-note').fill(note);
  await page.getByRole('button', { name: 'Close month', exact: true }).click();
  const saved = await waitForDoc('settings', row => profile(row) && row.closedMonths?.[key]);
  const entry = saved.closedMonths[key];
  assert(entry.closedAt && entry.closedBy);
  if (withNote) assert.equal(entry.note, note);
  else assert(!Object.hasOwn(entry, 'note'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await input.waitFor();
  const keyText = page.locator('main').getByText(key, { exact: true });
  await keyText.waitFor();
  await screenshot(page, 'closed-' + key);
  const reason = expectDialog(page, /Reason for reopening/, 'Verified save ' + runId);
  await keyText.locator('xpath=../..').getByRole('button', { name: 'Reopen', exact: true }).click();
  await reason;
  const after = await waitForDoc('settings', doc => profile(doc) && !doc.closedMonths?.[key]);
  assert.deepEqual(after.closedMonths || {}, prior, 'Unrelated month locks changed');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await input.waitFor();
  await keyText.waitFor({ state: 'detached' });
  await screenshot(page, 'reopened-' + key);
}

// Each scenario is attempted independently. An earlier failure must never
// suppress login checks, the driver report or either month-close case.
export async function scenario(name, action) {
  const before = new Set(sessions.keys());
  const pages = () => [...sessions].filter(([page]) => !before.has(page));
  const start = Date.now();
  let failure;
  try {
    await action();
    for (const [, state] of pages()) {
      assert.equal(state.dialogs.length, 0, 'Some expected dialogs were never displayed');
      assert.deepEqual(state.errors, [], 'Unexpected errors for ' + state.role);
    }
  } catch (error) {
    failure = String(error?.message || error).slice(0, 1500);
    for (const [page, state] of pages()) {
      if (state.errors.length) failure += '\n' + state.errors.join('\n').slice(0, 500);
      if (!page.isClosed()) {
        const body = await page.locator('body').innerText({ timeout: 1500 }).catch(() => '');
        console.error('Demo page at failure', state.role, body.slice(0, 450), body.slice(-600));
      }
      if (!page.isClosed()) await screenshot(page, 'failed-' + name).catch(() => {});
    }
  } finally {
    for (const [page, state] of pages()) {
      for (const entry of state.dialogs) clearTimeout(entry.timer);
      await page.context().close().catch(() => {});
      sessions.delete(page);
    }
  }
  results.push({ name, passed: !failure, failure, durationMs: Date.now() - start });
  console.log(failure ? 'FAIL ' + name + ': ' + failure : 'PASS ' + name);
  return !failure;
}

async function main() {
  await mkdir(output, { recursive: true });
  try {
    const require = createRequire(import.meta.url);
    const { chromium } = require('../.qa-browser/node_modules/playwright');
    browser = await chromium.launch({
      headless: true,
      ...(process.env.CI === 'true' ? { channel: 'chrome' } : {}),
      args: ['--disable-background-networking', '--disable-component-update', '--disable-default-apps',
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
    });
    const seed = await scenario('emulator-seed', async () => {
      const company = (await list('settings')).find(row => row.id === 'companyProfile');
      assert.equal(company?.companyName, 'Test Company');
      assert.equal((await list('settlements')).length, 0, 'Start fresh demo emulators with R2_BROWSER_SMOKE enabled when seeding');
    });
    if (seed) {
      await scenario('lifecycle', async () => {
        const { lifecycle } = await import('./r2-lifecycle.mjs');
        await lifecycle();
      });
      await scenario('driver-fuel-save-and-reload', driverReport);
      await scenario('driver-phone-loads-trips', () => readOnlyLoads('driver'));
      await scenario('viewer-read-only', () => readOnlyLoads('viewer'));
      await scenario('admin-month-close-with-note', () => monthCycle(true));
      await scenario('admin-month-close-without-note', () => monthCycle(false));
      for (const role of roles) {
        if (!verified.has(role)) await scenario(role + '-sign-in', () => login(role));
      }
    }
  } catch (error) {
    results.push({ name: 'browser-run', passed: false, failure: String(error?.message || error) });
    console.error(error);
  } finally {
    await browser?.close();
    const passed = results.every(result => result.passed) && roles.every(role => verified.has(role));
    const report = { project, runId, date: today, commit: process.env.REPLAY_REV || process.env.GITHUB_SHA, passed,
      verifiedRoles: [...verified], scenarios: results, screenshots };
    await writeFile(path.join(output, 'summary.json'), JSON.stringify(report, null, 2) + '\n');
    if (!passed) process.exitCode = 1;
  }
}

// Avoid awaiting our own import when the lifecycle module imports these helpers.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
