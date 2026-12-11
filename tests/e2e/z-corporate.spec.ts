import {test} from '@playwright/test';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile);
// Last in this serial suite: the generated private products must not change
// earlier tests' clean-seed assertions. The runner supplies a disposable DB.
test('password-protected company collection → persistent request → Commerce OS, desktop and mobile',async()=>{
 test.setTimeout(150000);
 for(const script of ['scripts/company-store-fixture.ts','scripts/test-company-browser.ts']){
  const result=await run(process.execPath,['--import','tsx',script],{cwd:process.cwd(),env:{...process.env,XDG_CACHE_HOME:process.cwd()+'/.local/cache'},timeout:140000,maxBuffer:200000});
  if(result.stdout)console.log(result.stdout.trim());
 }
});
test('administrator invitation → buyer password setup → private company request, with no email delivery',async()=>{
 test.setTimeout(150000);
 for(const script of ['scripts/company-store-fixture.ts','scripts/test-invitation-browser.ts']){
  const result=await run(process.execPath,['--import','tsx',script],{cwd:process.cwd(),env:{...process.env,XDG_CACHE_HOME:process.cwd()+'/.local/cache'},timeout:140000,maxBuffer:200000});
  if(result.stdout)console.log(result.stdout.trim());
 }
});
test('verified operator recovery → new customer password → old sessions revoked → private company access',async()=>{
 test.setTimeout(150000);
 for(const script of ['scripts/company-store-fixture.ts','scripts/test-customer-recovery-browser.ts']){
  const result=await run(process.execPath,['--import','tsx',script],{cwd:process.cwd(),env:{...process.env,XDG_CACHE_HOME:process.cwd()+'/.local/cache'},timeout:140000,maxBuffer:200000});
  if(result.stdout)console.log(result.stdout.trim());
 }
});
