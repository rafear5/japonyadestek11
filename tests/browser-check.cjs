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
 await page.close();
 }
 } finally {await browser.close();}
 fs.writeFileSync('preview/results.json',JSON.stringify({failures},null,2));
 if(failures.length) throw Error(failures.join('\n'));
})().catch(e=>{console.error(e);process.exit(1)});
