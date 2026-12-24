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
 if(width===390||width===1440){
 await page.evaluate(()=>localStorage.setItem('cerez-onay','red'));
 const articles=fs.readdirSync('blog').filter(name=>name.endsWith('.html')&&name!=='index.html');
 await page.goto('http://127.0.0.1:8080/blog/');
 const cards=page.locator('.insight-grid article');
 if(await cards.count()!==articles.length) failures.push('Blog index article count mismatch');
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2)) failures.push('Blog index horizontal overflow at '+width);
 const shopping=page.locator('.insight-grid article[data-category="shopping"]');
 await page.locator('[data-filter="shopping"]').click();
 if(await page.locator('.insight-grid article:not([hidden])').count()!==await shopping.count()) failures.push('Shopping filter mismatch');
 await page.locator('#search').fill('Pokémon');
 if(!await page.locator('.insight-grid a[href="japonyadan-pokemon-karti-almak.html"]').isVisible()) failures.push('Blog search cannot find Pokémon article');
 await page.locator('#search').fill('');
 await page.locator('[data-filter="all"]').click();
 if(await page.locator('.insight-grid article:not([hidden])').count()!==articles.length) failures.push('All filter did not restore cards');
 for(const name of articles){
  await page.goto('http://127.0.0.1:8080/blog/'+name);
  if(await page.locator('link[href="../assets/article-content.css"]').count()){
   if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2)) failures.push('New article horizontal overflow: '+name+' at '+width);
   if(await page.locator('article h1').count()!==1) failures.push('New article headline missing: '+name);
  }
  const home=page.getByRole('link',{name:'Bizi Daha Yakından Tanıyın',exact:true});
  if(await home.count()!==1){failures.push('Missing/duplicate article home CTA: '+name);continue;}
  const info=await home.evaluate(el=>{
   const b=el.getBoundingClientRect(),p=el.parentElement.getBoundingClientRect();
   return {href:el.getAttribute('href'),height:b.height,width:b.width,parentWidth:p.width,left:b.left,right:b.right,hasContact:Boolean(el.closest('.cta,.blog-cta')?.querySelector('a:not(.jd-article-home a)'))};
  });
  if(info.href!=='../'||!info.hasContact||info.height<44||info.left<0||info.right>width+1||(width===390&&Math.abs(info.width-info.parentWidth)>1)) failures.push('Article CTA layout/link: '+name+' at '+width+' '+JSON.stringify(info));
  if(['intex-osaka-ticaret-fuari-rehberi.html','japonya-ev-kiralama-rehberi.html','japonyaya-tasinmadan-once-yapilmasi-gerekenler.html','japonyadan-pokemon-karti-almak.html','japonyadan-toptan-matcha-tedariki.html','japonyada-ogrenci-olarak-yasamak.html'].includes(name)){
   await home.locator('xpath=../..').screenshot({path:'preview/article-'+name.replace('.html','')+'-'+width+'.png'});
  }
  await home.click();
  if(new URL(page.url()).pathname!=='/') failures.push('Article CTA did not navigate home: '+name);
 }
 await page.evaluate(()=>localStorage.removeItem('cerez-onay'));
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
 const events=await page.evaluate(()=>{const form=document.querySelector('#jd-plan');form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));return window.__testEvents;});
 if(events.filter(e=>e[0]==='event'&&e[1]==='whatsapp_tiklama'&&e[2]?.contact_source==='consultation_planner').length!==1) failures.push('Planner analytics event missing or duplicated');
 }
 await page.close();
 }
 } finally {await browser.close();}
 fs.writeFileSync('preview/results.json',JSON.stringify({failures},null,2));
 if(failures.length) throw Error(failures.join('\n'));
})().catch(e=>{console.error(e);process.exit(1)});
