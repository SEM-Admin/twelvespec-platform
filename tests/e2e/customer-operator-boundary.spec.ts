import {expect,test} from '@playwright/test';

test('operator credentials cannot use the storefront as an administrative entry point',async({browser})=>{
 const shop='http://localhost:3000',context=await browser.newContext();
 try{
  const signedIn=await context.request.post(shop+'/api/auth/sign-in/email',{headers:{origin:shop},data:{email:'owner@demo.twelvespec.test',password:'TwelveSpec-Demo-2026!'}});expect(signedIn.status()).toBe(200);
  const spoofed={'x-twelvespec-application':'os','x-forwarded-host':'os.twelvespec.com'};
  for(const path of ['/api/session','/api/platform?module=catalog','/api/website?view=workspace','/api/shop/account']){
   const response=await context.request.get(shop+path,{headers:spoofed});expect(response.status(),path).toBe(403);expect((await response.json()).code).toBe('CUSTOMER_ACCOUNT_REQUIRED');
  }
  const write=await context.request.post(shop+'/api/platform',{headers:{...spoofed,origin:shop},data:{module:'catalog',action:'create',input:{title:'SYNTHETIC forbidden operator write'}}});expect(write.status()).toBe(403);expect((await write.json()).code).toBe('CUSTOMER_ACCOUNT_REQUIRED');
  const catalog=await context.request.get(shop+'/api/shop');expect(catalog.status()).toBe(200);expect(JSON.stringify(await catalog.json())).not.toMatch(/unitCost|supplier_offers|landedCost/);
  const page=await context.newPage();const response=await page.goto(shop,{waitUntil:'networkidle'});expect(response?.status()).toBe(200);
 }finally{await context.close();}
});
