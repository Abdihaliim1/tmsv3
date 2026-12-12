// Tests the application through the public UI. REST readback uses only the demo emulator.
import { login, navigate, assert, runId, today, waitForDoc, screenshot } from './r2-browser.mjs';

const button = (root, name) => root.getByRole('button', { name, exact: true });
const customer = 'Browser QA ' + runId;
const driver = 'drv-w2-2';
const dispatcher = 'dispatcher-flat';

async function bookAndDeliver() {
  const page = await login('dispatcher');
  await navigate(page, 'Dispatch Board');
  await button(page, 'New Load').click();
  for (const [field, value] of Object.entries({
    originCity: 'Columbus', originState: 'OH', destCity: 'Cincinnati', destState: 'OH',
    customerName: customer, rate: '1600', miles: '109', pickupDate: today, deliveryDate: today,
  })) await page.locator('#load-' + field).fill(value);
  for (const [field, value] of [
    ['driverId', driver], ['assigned-truck', 'trk-4'], ['trailerId', 'trl-1'], ['dispatcherId', dispatcher],
  ]) await page.locator('#load-' + field).selectOption(value);
  const factor = page.locator('#isFactored');
  if (await factor.isVisible()) await factor.uncheck();
  await screenshot(page, 'filled-load');
  await button(page, 'Create Load').click();
  const load = await waitForDoc('loads', l => l.customerName === customer);
  assert.equal(load.status, 'available');
  const card = page.locator('div.bg-white.rounded-lg.shadow-sm.border').filter({
    has: page.getByText(load.loadNumber, { exact: true }),
  });
  const read = predicate => waitForDoc('loads', l => l.id === load.id && predicate(l));
  const upload = async (name, type) => {
    const action = button(card, name);
    await action.click();
    // Tiny valid PNG generated from this synthetic demo page.
    const buffer = await page.screenshot({ clip: { x: 0, y: 0, width: 90, height: 36 } });
    await page.locator('input[type=file]').last().setInputFiles({ name: type + '.png', mimeType: 'image/png', buffer });
    await read(l => l.documents?.some(d => d.type === type));
    await action.waitFor({ state: 'hidden' });
    console.log('Saved document', type);
  };
  async function advance(status) {
    await button(card, 'Update Status').click();
    await read(l => l.status === status && l.rate === 1600);
    await card.scrollIntoViewIfNeeded();
    await screenshot(page, status);
    console.log('Verified load status', status);
  }
  await upload('Upload Rate Con', 'RATE_CON');
  await advance('dispatched');
  await upload('Upload BOL', 'BOL');
  await advance('in_transit');
  await upload('Upload POD', 'POD');
  await advance('delivered');
  return load;
}

async function billAndPay(load) {
  const page = await login('accountant');
  await navigate(page, 'Invoices');
  const row = page.getByRole('row').filter({ hasText: customer });
  await button(row, 'Create Invoice').click();
  await page.getByLabel('Factor this invoice').uncheck();
  await page.getByText(load.loadNumber, { exact: true }).waitFor();
  await button(page, 'Create Invoice').click();
  const invoice = await waitForDoc('invoices', i => i.loadIds?.includes(load.id));
  assert.equal(invoice.amount, 1600);
  await waitForDoc('loads', l => l.id === load.id && l.invoiceId === invoice.id && l.status === 'invoiced');
  await button(page, 'Invoice List').click();
  const invoiced = page.getByRole('row').filter({ hasText: invoice.invoiceNumber });
  await invoiced.locator('td.menu-container > button').click();
  await button(invoiced, 'Record Payment').click();
  await screenshot(page, 'record-payment');
  await button(page.locator('.fixed.inset-0').filter({ hasText: 'Payment Amount' }), 'Record Payment').click();
  await waitForDoc('invoices', i => i.id === invoice.id && i.status === 'paid' && i.paidAmount === 1600);
  await waitForDoc('loads', l => l.id === load.id && l.status === 'paid' && l.paymentAmount === 1600);
  await screenshot(page, 'invoice-paid');
}

async function generateAndPay(page, load, type, id) {
  if (type === 'dispatcher') await button(page, 'Dispatcher Settlements').click();
  await button(page, 'Generate Settlement').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText('Custom date range', { exact: true }).click();
  await dialog.locator('#settle-from').fill(today);
  await dialog.locator('#settle-to').fill(today);
  await dialog.locator('select').filter({ has: page.locator('option[value="' + id + '"]') }).selectOption(id);
  const target = dialog.getByRole('row').filter({ hasText: load.loadNumber });
  await target.getByTitle('Select this load for settlement').check();
  await screenshot(page, type + '-generate');
  await button(dialog, 'Generate Settlement').click();
  const saved = await waitForDoc('settlements', s => s.type === type && s.loadIds?.includes(load.id));
  assert.equal(saved.status, 'pending');
  assert(saved.netPay > 0);
  const key = type === 'driver' ? 'settlementId' : 'dispatcherSettlementId';
  await waitForDoc('loads', item => item.id === load.id && item[key] === saved.id);
  const row = page.getByRole('row').filter({ hasText: saved.settlementNumber });
  for (const [action, status] of [['Mark Processed', 'processed'], ['Mark Paid', 'paid']]) {
    await row.getByTitle(action, { exact: true }).click();
    const snapshot = await waitForDoc('settlements', s => s.id === saved.id && s.status === status);
    assert.equal(snapshot.netPay, saved.netPay);
    assert.deepEqual(snapshot.loadIds, saved.loadIds);
    if (status === 'paid') assert(snapshot.paidAt);
    await row.scrollIntoViewIfNeeded();
    await screenshot(page, type + '-' + status);
  }
}

export async function lifecycle() {
  const load = await bookAndDeliver();
  await billAndPay(load);
  const admin = await login('admin');
  await navigate(admin, 'Reports');
  await admin.getByText('Driver Settlements', { exact: true }).first().click();
  await admin.getByRole('heading', { name: 'Settlements', exact: true }).waitFor();
  await generateAndPay(admin, load, 'driver', driver);
  await generateAndPay(admin, load, 'dispatcher', dispatcher);
}
