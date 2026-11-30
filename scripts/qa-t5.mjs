import { chromium } from 'playwright-core';
import fs from 'node:fs';
const browser = await chromium.launch({ executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless:true });
for (const [email,label] of [['admin@test.local','admin'],['driver@test.local','driver']]) {
 const ctx=await browser.newContext({viewport:{width:1440,height:1000}}); const page=await ctx.newPage();
 await page.goto('http://127.0.0.1:4441/',{waitUntil:'networkidle'});
 await page.fill('#email',email); await page.fill('#password','Test123!'); await page.click('button[type="submit"]');
 await page.waitForTimeout(5000);
 const body=await page.locator('body').innerText();
 await page.screenshot({path:`QA-EVIDENCE/T5/${label}-dashboard.png`,fullPage:true});
 console.log(`=== ${label} ===`); console.log(body.slice(0,700).replace(/\n{2,}/g,'\n'));
 console.log('No Access?', /No Access|Company not found/i.test(body));
 await ctx.close();
}
await browser.close();
