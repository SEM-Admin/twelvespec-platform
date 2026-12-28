import {spawn} from 'node:child_process';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const port=process.env.CONTACT_PREVIEW_PORT??'3002',origin=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,['scripts/preview-commercial-contact.mjs'],{env:{...process.env,CONTACT_PREVIEW_PORT:port},stdio:['ignore','pipe','pipe']});
let browser;
try{
 let ready=false;for(let n=0;n<50;n++){try{if((await fetch(origin+'/api/health')).ok){ready=true;break;}}catch{}await new Promise(resolve=>setTimeout(resolve,200));}if(!ready)throw Error('CONTACT_PREVIEW_START_FAILED');
 browser=await chromium.launch({headless:true,...(existsSync('/usr/bin/chromium')?{executablePath:'/usr/bin/chromium',args:['--no-sandbox']}:{} )});
 const results=[];mkdirSync('.local',{recursive:true});
 for(const [name,viewport] of [['desktop',{width:1440,height:1000}],['mobile',{width:390,height:844}]]){
  const context=await browser.newContext({viewport}),page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  const response=await page.goto(origin,{waitUntil:'networkidle'});if(response.status()!==200)throw Error('CONTACT_HTTP_FAILED');
  await page.getByRole('heading',{name:'Made to Spec. Built to Impress.'}).waitFor();
  if((await page.title()).includes('\u2014')||(await page.locator('.cl-site').innerText()).includes('\u2014')||(await page.locator('.cl-header img').getAttribute('alt'))?.includes('\u2014'))throw Error('CONTACT_COPY_EM_DASH');
  if(!(await page.locator('.cl-contact a').getAttribute('href')).startsWith('mailto:hello@twelvespec.com?'))throw Error('CONTACT_EMAIL_INCORRECT');
  if(await page.locator('.cl-header img[src="/commercial-media/twelvespec-logo.png"]').count()!==1)throw Error('APPROVED_TWELVESPEC_LOGO_REQUIRED');
  if(await page.locator('script:not([src="/commercial-media/quote-draft.js"])').count())throw Error('UNAPPROVED_SCRIPT');
  // CSP forbids network fetch from the page; loaded images and script are checked directly below.
  if(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1))throw Error('CONTACT_MOBILE_OVERFLOW');
  const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();if(axe.violations.length)throw Error(JSON.stringify(axe.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}))));
  if(errors.length)throw Error(JSON.stringify(errors));await page.screenshot({path:`.local/commercial-contact-${name}.png`,fullPage:true});results.push({viewport:name,status:200,accessibilityViolations:0,pageErrors:0,horizontalOverflow:false});await page.locator('[data-quote-category="Apparel & Headwear"]').click();
  await page.getByLabel('Your name *').fill('Synthetic Tester');await page.getByLabel('Email address *').fill('buyer@example.test');await page.getByLabel('Project details *').fill('24 embroidered polos');
  if(await page.getByLabel('What are you interested in? *').inputValue()!=='Apparel & Headwear')throw Error('CATEGORY_PREFILL_FAILED');
  await page.getByRole('button',{name:'Prepare quote email'}).click();
  const href=await page.getByRole('link',{name:'Open email draft'}).getAttribute('href');
  if(!href?.startsWith('mailto:hello@twelvespec.com?')||!decodeURIComponent(href).includes('24 embroidered polos'))throw Error('QUOTE_EMAIL_DRAFT_FAILED');
  await page.getByRole('button',{name:'Edit details'}).click();
  if(await page.getByLabel('Project details *').inputValue()!=='24 embroidered polos')throw Error('QUOTE_EDIT_RESET');
  await context.close();
 }
 for(const path of ['/commercial-media/twelvespec-logo.png','/commercial-media/hero-products.webp','/commercial-media/product-collection.webp','/commercial-media/quote-draft.js']){const response=await fetch(origin+path);if(response.status!==200||!(await response.arrayBuffer()).byteLength)throw Error('CONTACT_ASSET_NOT_SERVED');}
 for(const path of ['/api/shop','/api/platform','/api/auth/get-session'])if((await fetch(origin+path)).status!==503)throw Error('CONTACT_API_NOT_BLOCKED');
 if((await fetch(origin+'/private-company')).status!==404)throw Error('CONTACT_PRIVATE_PATH_NOT_BLOCKED');
 if((await fetch(origin+'/api/platform',{method:'POST'})).status!==405)throw Error('CONTACT_WRITE_NOT_BLOCKED');
 writeFileSync('.local/commercial-contact-browser.json',JSON.stringify({scope:'LOCAL_COMPILED_CLOUDFLARE_WORKER',deployed:false,results,apisBlocked:true,writesBlocked:true,databaseRequired:false,branding:'APPROVED_TWELVESPEC_PRINT_PROMO_APPAREL'},null,2)+'\n');console.log(JSON.stringify({contactCandidate:'PASS',results,deployed:false}));
}finally{await browser?.close();server.kill('SIGTERM');}
