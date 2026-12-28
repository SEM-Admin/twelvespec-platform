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
  await page.getByRole('heading',{name:'Good things start with your people.'}).waitFor();
  if(!(await page.getByRole('link',{name:'Request a quote'}).getAttribute('href')).startsWith('mailto:hello@twelvespec.com?'))throw Error('CONTACT_EMAIL_INCORRECT');
  if(await page.locator('form,input,script').count())throw Error('CONTACT_TRANSACTION_OR_SCRIPT_LEAK');
  const logos=page.getByRole('link',{name:'TwelveSpec home — Print, promo, apparel',exact:true});
  if(await logos.count()!==2)throw Error('APPROVED_TWELVESPEC_LOCKUP_REQUIRED');
  for(const logo of await logos.all()){
   const svg=logo.locator('svg.cl-brand-lockup');
   if(await svg.count()!==1||await svg.locator('path[fill="#E3421B"]').count()!==1||await svg.locator('path[fill="#0B0B0B"]').count()!==1)throw Error('APPROVED_TWELVESPEC_LOCKUP_COLORS_REQUIRED');
   const size=await svg.boundingBox();if(!size||size.width<160||size.height<34||size.x<0||size.x+size.width>viewport.width+1)throw Error('CONTACT_LOCKUP_VISIBILITY_REQUIRED');
  }
  const brand=await page.evaluate(()=>({canvas:getComputedStyle(document.querySelector('.cl-site')).backgroundColor,ink:getComputedStyle(document.querySelector('.cl-site')).color,accent:getComputedStyle(document.querySelector('.cl-copy h1 em')).color}));
  if(brand.canvas!=='rgb(255, 255, 255)'||brand.ink!=='rgb(23, 25, 27)'||brand.accent!=='rgb(255, 63, 26)')throw Error('APPROVED_NEUTRAL_VERMILION_PALETTE_REQUIRED');
  if(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1))throw Error('CONTACT_MOBILE_OVERFLOW');
  const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();if(axe.violations.length)throw Error(JSON.stringify(axe.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>n.target)}))));
  if(errors.length)throw Error(JSON.stringify(errors));await page.screenshot({path:`.local/commercial-contact-${name}.png`,fullPage:true});results.push({viewport:name,status:200,accessibilityViolations:0,pageErrors:0,horizontalOverflow:false});await context.close();
 }
 for(const path of ['/api/shop','/api/platform','/api/auth/get-session'])if((await fetch(origin+path)).status!==503)throw Error('CONTACT_API_NOT_BLOCKED');
 if((await fetch(origin+'/private-company')).status!==404)throw Error('CONTACT_PRIVATE_PATH_NOT_BLOCKED');
 if((await fetch(origin+'/api/platform',{method:'POST'})).status!==405)throw Error('CONTACT_WRITE_NOT_BLOCKED');
 writeFileSync('.local/commercial-contact-browser.json',JSON.stringify({scope:'LOCAL_COMPILED_CLOUDFLARE_WORKER',deployed:false,results,apisBlocked:true,writesBlocked:true,databaseRequired:false,branding:'APPROVED_TWELVESPEC_NEUTRAL_VERMILION'},null,2)+'\n');console.log(JSON.stringify({contactCandidate:'PASS',results,deployed:false}));
}finally{await browser?.close();server.kill('SIGTERM');}
