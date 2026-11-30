import { chromium } from 'playwright-core';
const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const p=await b.newPage({viewport:{width:1440,height:1000}});
await p.goto('http://127.0.0.1:4441/',{waitUntil:'networkidle'});
await p.fill('#email','dispatcher@test.local'); await p.fill('#password','Test123!'); await p.click('button[type="submit"]'); await p.waitForTimeout(4000);
await p.getByText('Loads',{exact:true}).first().click(); await p.waitForTimeout(1500);
const buttons=await p.getByRole('button').allTextContents(); console.log('BUTTONS',buttons.filter(Boolean).slice(0,25));
const add=p.getByRole('button',{name:/new load|add load|\+ load/i}).first();
console.log('add count',await add.count());
if(await add.count()){await add.click(); await p.waitForTimeout(1200); const body=await p.locator('body').innerText(); console.log('NO_DRIVERS',/No drivers available|No dispatchers available/i.test(body)); for(let i=0;i<await p.locator('select').count();i++){const t=await p.locator('select').nth(i).locator('option').allTextContents(); if(t.some(x=>/Wendy|Walter|Nina|Oscar|Olivia|Dana|Drew|Dale/.test(x))) console.log('SELECT',i,t.filter(x=>/Wendy|Walter|Nina|Oscar|Olivia|Dana|Drew|Dale/.test(x)));} await p.screenshot({path:'QA-EVIDENCE/T5c/dispatcher-new-load.png',fullPage:true});}
await b.close();
