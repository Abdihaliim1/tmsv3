import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless:true });
for (const [email,label] of [['admin@test.local','admin'],['dispatcher@test.local','dispatcher'],['accountant@test.local','accountant'],['driver@test.local','driver'],['viewer@test.local','viewer']]) {
 const ctx=await browser.newContext({viewport:{width:1440,height:1000}}); const page=await ctx.newPage();
 await page.goto('http://127.0.0.1:4441/',{waitUntil:'networkidle'});
 await page.fill('#email',email); await page.fill('#password','Test123!'); await page.click('button[type="submit"]');
 await page.waitForTimeout(4500);
 let body=await page.locator('body').innerText();
 const grab=(label)=>{const m=body.match(new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\s*\\n+\\s*([^\\n]+)')); return m?m[1].trim():'NOT FOUND';};
 const numbers={revenue:grab('REVENUE (THIS MONTH)'),activeLoads:grab('ACTIVE LOADS'),activeDrivers:grab('ACTIVE DRIVERS'),netProfit:grab('NET PROFIT (THIS MONTH)')};
 const totalMatch=body.match(/\n(\d+)\nTOTAL\n/); numbers.loadStatusTotal=totalMatch?totalMatch[1]:'NOT FOUND';
 const menu=['Dashboard','Load Planner','Trips','Loads','Dispatch Board','Invoices','Expenses','Reports','Settings & More'].filter(x=>body.includes(x));
 let driverOptions=0,dispatcherOptions=0,noDrivers=false;
 if(label==='dispatcher'){
   const add=page.getByRole('button',{name:/add load/i}).first();
   if(await add.count()){ await add.click(); await page.waitForTimeout(1200); body=await page.locator('body').innerText(); noDrivers=/No drivers available|No dispatchers available/i.test(body);
     const selects=page.locator('select'); for(let i=0;i<await selects.count();i++){const texts=await selects.nth(i).locator('option').allTextContents(); const joined=texts.join('|'); if(/Wendy|Walter|Nina|Oscar|Olivia/.test(joined)) driverOptions=texts.filter(t=>/Wendy|Walter|Nina|Oscar|Olivia/.test(t)).length; if(/Dana|Drew|Dale/.test(joined)) dispatcherOptions=texts.filter(t=>/Dana|Drew|Dale/.test(t)).length;}
     await page.screenshot({path:`QA-EVIDENCE/T5c/${label}-new-load.png`,fullPage:true}); await page.keyboard.press('Escape');
   }
 }
 await page.screenshot({path:`QA-EVIDENCE/T5c/${label}-dashboard.png`,fullPage:true});
 console.log(JSON.stringify({label,numbers,menu,driverOptions,dispatcherOptions,noDrivers}));
 await ctx.close();
}
await browser.close();
