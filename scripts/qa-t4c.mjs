import { chromium } from 'playwright-core';
import fs from 'node:fs';
const EXE = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = 'QA-EVIDENCE/T4c';
fs.mkdirSync(OUT, { recursive: true });
const users = [
  ['admin@test.local', 'admin'],
  ['dispatcher@test.local', 'dispatcher'],
  ['accountant@test.local', 'accountant'],
  ['driver@test.local', 'driver'],
  ['viewer@test.local', 'viewer'],
  ['other-admin@test.local', 'other-admin'],
];
const browser = await chromium.launch({ executablePath: EXE, headless: true });
for (const [email, label] of users) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:4441/', { waitUntil: 'networkidle' });
  await page.fill('#email', email);
  await page.fill('#password', 'Test123!');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);
  const body = await page.locator('body').innerText();
  await page.screenshot({ path: `${OUT}/${label}-dashboard.png`, fullPage: true });
  const heading = (await page.locator('h1').first().textContent().catch(() => '')) || '';
  const company = body.includes('Other Test Company') ? 'Other Test Company' : body.includes('Test Company') ? 'Test Company' : 'unknown';
  console.log(`\n===== ${label} (${email}) =====`);
  console.log('company:', company, '| heading:', heading.trim());
  console.log('denied:', /No Access|Company not found/i.test(body));
  console.log(body.slice(0, 1400).replace(/\n{2,}/g, '\n'));
  await ctx.close();
}
await browser.close();
