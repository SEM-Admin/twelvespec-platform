import {randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {chromium,expect,type BrowserContext} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {loadEnv} from './env';
async function main(){
 loadEnv();const fixture=JSON.parse(readFileSync('.local/company-store-fixture.json','utf8')),shop=process.env.COMPANY_TEST_SHOP_ORIGIN??'http://localhost:3000',os=process.env.COMPANY_TEST_OS_ORIGIN??'http://localhost:3001';
 if(![shop,os].every(url=>['localhost','127.0.0.1'].includes(new URL(url).hostname)))throw Error('LOCAL_SYNTHETIC_BROWSER_ONLY');
 const browser=await chromium.launch({headless:true,...(existsSync('/usr/bin/chromium')?{executablePath:'/usr/bin/chromium',args:['--no-sandbox']}:{} )}),contexts:BrowserContext[]=[],errors:string[]=[];
 try{
  const operator=await browser.newContext({viewport:{width:1440,height:1000}});contexts.push(operator);const page=await operator.newPage();page.on('pageerror',e=>errors.push(e.message));
  const login=await operator.request.post(os+'/api/auth/sign-in/email',{headers:{origin:os},data:{email:'owner@demo.twelvespec.test',password:process.env.TWELVESPEC_DEMO_PASSWORD??'TwelveSpec-Demo-2026!'}});expect(login.status()).toBe(200);
  await page.goto(os+'/stores',{waitUntil:'networkidle',timeout:120000});const panel=page.locator('.invitation-panel');await expect(panel.getByRole('heading',{name:'Private buyer invitations',exact:true})).toBeVisible();
  const email=randomUUID()+'@invited.example.test';await panel.getByLabel('Company store',{exact:true}).selectOption(fixture.storeId);await panel.getByLabel('Buyer name',{exact:true}).fill('SYNTHETIC Morgan Lane');await panel.getByLabel('Buyer email',{exact:true}).fill(email);
  await panel.getByRole('button',{name:'Create private invitation',exact:true}).click();const invitation=panel.getByLabel('Private invitation link',{exact:true});await expect(invitation).toBeVisible();const url=await invitation.inputValue();expect(new URL(url).origin).toBe(shop);await expect(panel.getByText('Invitation created. No email has been sent.',{exact:true})).toBeVisible();
  const pending=await operator.request.get(os+'/api/company-invitations');expect(pending.status()).toBe(200);expect(JSON.stringify(await pending.json())).not.toContain(new URL(url).hash.slice(1));
  // Hide the bearer secret before producing owner-facing screenshots or traces.
  await panel.getByRole('button',{name:'Hide private link',exact:true}).click();await page.screenshot({path:'.local/company-invitation-os.png',fullPage:true});
  const buyer=await browser.newContext({viewport:{width:390,height:844}});contexts.push(buyer);const join=await buyer.newPage(),requestUrls:string[]=[];join.on('pageerror',e=>errors.push(e.message));join.on('request',r=>requestUrls.push(r.url()));await join.goto(url,{waitUntil:'networkidle',timeout:120000});await join.getByRole('heading',{name:'Join SYNTHETIC Northwind Team',exact:true}).waitFor({timeout:30000});expect(new URL(join.url()).hash).toBe('');
  const axe=await new AxeBuilder({page:join} as unknown as ConstructorParameters<typeof AxeBuilder>[0]).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(axe.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))).toEqual([]);expect(await join.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
  await join.screenshot({path:'.local/company-invitation-mobile.png',fullPage:true});const password='Synthetic-Private-Buyer-2026!';await join.getByLabel('Create password',{exact:true}).fill(password);await join.getByLabel('Confirm password',{exact:true}).fill(password);await join.getByRole('button',{name:'Accept invitation',exact:true}).click();await join.waitForURL(shop+'/'+fixture.slug,{timeout:60000});await expect(join.getByRole('heading',{name:'SYNTHETIC Northwind Team',exact:true})).toBeVisible();
  const native=await buyer.request.get(shop+'/api/session');expect(native.status()).toBe(200);const identity=await native.json();expect(identity.user.email).toBe(email);expect(identity.actor.role).toBe('customer');
  const reused=await buyer.request.post(shop+'/api/company-invitations/accept',{headers:{origin:shop},data:{action:'accept',token:new URLSearchParams(new URL(url).hash.slice(1)).get('invitation')}});expect(reused.status()).toBe(410);
  const store=await (await buyer.request.get(shop+'/api/company-store?slug='+fixture.slug)).json();const product=store.products.find((p:{id:string})=>p.id===fixture.products[0].id),variant=product.variants.find((v:{color:string;size:string})=>v.color==='Navy'&&v.size==='M');
  const send=async(action:string,input:unknown)=>(await buyer.request.post(shop+'/api/platform',{headers:{origin:shop},data:{module:'commerce',action,input}}));
  const cartResponse=await send('create',{title:'SYNTHETIC invited buyer request',lines:[{productId:product.id,variantId:variant.id,quantity:2,method:'embroidery',location:'left_chest',storeId:fixture.storeId,catalogRevision:product.catalogRevision}]});expect(cartResponse.status()).toBe(200);const cart=(await cartResponse.json()).result;
  const request=await send('submit_request',{id:cart.id,key:randomUUID()});expect(request.status()).toBe(200);const saved=(await request.json()).result;
  const sales=await operator.request.get(os+'/api/platform?module=sales');const readback=(await sales.json()).tables.requests.find((r:{id:string})=>r.id===saved.id);expect(readback.owner_id).toBe(identity.user.id);expect(readback.store_id).toBe(fixture.storeId);
  await page.reload({waitUntil:'networkidle'});await expect(page.locator('.invitation-panel').getByText(email,{exact:true})).toHaveCount(0);
  expect(requestUrls.every(url=>!url.includes('#invitation='))).toBe(true);expect(errors).toEqual([]);
  const report={scope:'LOCAL_SYNTHETIC_NEXT_APPS',deployed:false,operatorCreatedInvitation:true,emailSent:false,tokenNotInRequestUrl:true,fragmentRemoved:true,mobilePasswordSetup:true,nativePasswordSignIn:true,customerRole:true,privateCollectionOpened:true,oneUseVerified:true,requestPersisted:true,ownerReadback:true,accessibilityViolations:0,pageErrors:0,requestId:saved.id,storeId:fixture.storeId};writeFileSync('.local/company-invitation-browser.json',JSON.stringify(report,null,2)+'\n',{mode:0o600});console.log(JSON.stringify(report));
 }finally{for(const context of contexts)await context.close();await browser.close();}
}
main().catch(error=>{console.error(error instanceof Error?error.message.replace(/#invitation=[A-Za-z0-9_-]+/g,'#invitation=[REDACTED]'):'INVITATION_BROWSER_FAILED');process.exitCode=1;});
