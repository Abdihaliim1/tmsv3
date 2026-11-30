import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless:true });
for (const [email,label] of [['admin@test.local','admin'],['dispatcher@test.local','dispatcher'],['accountant@test.local','accountant'],['driver@test.local','driver'],['viewer@test.local','viewer']]) {
 const ctx=await browser.newContext({viewport:{width:1440,height:1000}}); const page=await ctx.newPage();
 await page.goto('http://127.0.0.1:4441/',{waitUntil:'networkidle'});
 await page.fill('#email',email); await page.fill('#password','Test123!'); await page.click('button[type="submit"]');
 await page.waitForTimeout(4500);
 const body=await page.locator('body').innerText();
 const numbers={};
 for (const key of ['REVENUE (THIS MONTH)','ACTIVE LOADS','ACTIVE DRIVERS','NET PROFIT (THIS MONTH)']) {
   const i=body.indexOf(key); numbers[key]=i>=0?body.slice(i,i+90).split('\n').slice(1,2)[0]:'hidden';
 }
 const noDrivers=/No drivers available|No dispatchers available/i.test(body);
 await page.screenshot({path:`QA-EVIDENCE/T5b/${label}-dashboard.png`,fullPage:true});
 console.log(`=== ${label} ===`, JSON.stringify(numbers), 'driverOptionsMissing=',noDrivers);
 await ctx.close();
}
await browser.close();
