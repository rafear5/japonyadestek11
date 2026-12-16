const {chromium}=require('playwright');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true});
 fs.mkdirSync('preview',{recursive:true});
 const failures=[];
 try {
 for(const width of [375,390,768,1440,1920]){
 const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
 await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:8080/')?route.continue():route.abort());
 await page.goto('http://127.0.0.1:8080/',{waitUntil:'networkidle'});
 await page.screenshot({path:'preview/home-'+width+'.png',fullPage:true});
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2);
 if(overflow) failures.push('Horizontal overflow at '+width);
 if(width<1250){
 const menu=page.locator('#menu-btn');
 await menu.click();
 if(await menu.getAttribute('aria-expanded')!=='true') failures.push('Menu did not open at '+width);
 await page.keyboard.press('Escape');
 if(await menu.getAttribute('aria-expanded')!=='false') failures.push('Menu did not close at '+width);
 }
 for(const path of ['en/','ja/','blog/','yerlesim-destegi/','ticari-temsilcilik/','emlak-arastirma/']){
 const response=await page.goto('http://127.0.0.1:8080/'+path);
 if(!response||!response.ok()) failures.push('Page failed: '+path);
 if(width===390||width===1440) await page.screenshot({path:'preview/'+path.replace('/','')+'-'+width+'.png',fullPage:true});
 }
 if(width===390){
 await page.goto('http://127.0.0.1:8080/');
 await page.locator('[data-cerez="red"]').click();
 if(await page.evaluate(()=>localStorage.getItem('cerez-onay'))!=='red') failures.push('Consent rejection not saved');
 if(await page.evaluate(()=>Boolean(window.__gaYuklendi))) failures.push('Analytics loaded after rejection');
 await page.reload();
 if(await page.locator('.cerez').count()) failures.push('Consent rejection not persisted');
 const f=page.locator('#jd-plan');
 await f.locator('[name=goal]').selectOption({label:'Yerleşim ve yaşam'});
 await f.locator('[name=city]').selectOption({label:'Osaka'});
 await f.locator('[name=timing]').selectOption({label:'1–3 ay'});
 const request=page.waitForRequest(r=>r.url().startsWith('https://wa.me/'));
 await f.locator('button[type=submit]').click({noWaitAfter:true});
 const url=new URL((await request).url());
 const msg=url.searchParams.get('text')||'';
 if(!msg.includes('Osaka')||!msg.includes('Yerleşim ve yaşam')||!msg.includes('1–3 ay')) failures.push('Planner message incomplete');
 }
 if(width===390){
 await page.goto('http://127.0.0.1:8080/?gclid=TEST_ONLY&utm_source=google');
 await page.evaluate(()=>{localStorage.setItem('cerez-onay','kabul')});
 await page.reload();
 await page.evaluate(()=>{window.__testEvents=[];window.gtag=(...args)=>window.__testEvents.push(args)});
 const f=page.locator('#jd-plan');
 await f.locator('[name=goal]').selectOption({label:'İş ve ticaret'});
 await f.locator('[name=city]').selectOption({label:'Osaka'});
 await f.locator('[name=timing]').selectOption({label:'1–3 ay'});
 let finish;
 const checked=new Promise(resolve=>{finish=resolve});
 await page.route('https://wa.me/**',async route=>{try{const events=await page.evaluate(()=>window.__testEvents);if(!events.some(e=>e[0]==='event'&&e[1]==='whatsapp_tiklama'&&e[2]?.contact_source==='consultation_planner')) failures.push('Planner analytics event missing');await route.fulfill({status:204,body:''});}catch(e){failures.push(String(e));}finally{finish();}});
 await f.locator('button[type=submit]').click({noWaitAfter:true});
 await Promise.race([checked,new Promise((_,reject)=>{const t=setTimeout(()=>reject(Error('Analytics route timed out')),10000);t.unref();})]);
 }
 await page.close();
 }
 } finally {await browser.close();}
 fs.writeFileSync('preview/results.json',JSON.stringify({failures},null,2));
 if(failures.length) throw Error(failures.join('\n'));
})().catch(e=>{console.error(e);process.exit(1)});
