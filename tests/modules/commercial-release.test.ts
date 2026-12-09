import {it,expect} from 'vitest';
import {contactOnlyRequest,publicContact,storefrontMode} from '../../packages/server/src/commercial-release';
it('defaults production to a database-free, nontransactional contact page until both approvals are explicit',()=>{
 const env={NODE_ENV:'production',TWELVESPEC_ENV:'production'} as NodeJS.ProcessEnv;
 for(const extra of [{},{TWELVESPEC_STOREFRONT_MODE:'development'},{TWELVESPEC_STOREFRONT_MODE:'synthetic-pilot'},{TWELVESPEC_STOREFRONT_MODE:'quote-pilot',TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'1'},{TWELVESPEC_STOREFRONT_MODE:'quote-pilot',TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'1',TWELVESPEC_CUSTOMER_DATA_APPROVED:'1',TWELVESPEC_PREVIEW:'1'}])expect(storefrontMode({...env,...extra})).toBe('contact-only');
 expect(storefrontMode({...env,TWELVESPEC_STOREFRONT_MODE:'quote-pilot',TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'1',TWELVESPEC_CUSTOMER_DATA_APPROVED:'1'})).toBe('quote-pilot');
});
it('keeps development workflows while treating unknown release modes as contact-only',()=>{expect(storefrontMode({NODE_ENV:'test',TWELVESPEC_ENV:'test'})).toBe('development');expect(storefrontMode({NODE_ENV:'test',TWELVESPEC_STOREFRONT_MODE:'typo'})).toBe('contact-only');});
it('opens an explicitly approved synthetic-only hosted pilot with both real-operation approvals off',async()=>{
 const env={NODE_ENV:'production',TWELVESPEC_ENV:'production',TWELVESPEC_STOREFRONT_MODE:'synthetic-pilot',TWELVESPEC_SYNTHETIC_PILOT_APPROVED:'1',TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'0',TWELVESPEC_CUSTOMER_DATA_APPROVED:'0'} as NodeJS.ProcessEnv;
 expect(storefrontMode(env)).toBe('synthetic-pilot');expect(contactOnlyRequest('/api/platform','POST',env)).toBeNull();
 expect(contactOnlyRequest('/api/inquiry','POST',env)?.status).toBe(403);
 for(const change of [{TWELVESPEC_SYNTHETIC_PILOT_APPROVED:'0'},{TWELVESPEC_CUSTOMER_DATA_APPROVED:'1'},{TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'1'},{TWELVESPEC_PREVIEW:'1'},{TWELVESPEC_STOREFRONT_MODE:'quote-pilot'}])expect(storefrontMode({...env,...change})).toBe('contact-only');
});
it('blocks data/auth/payment APIs, legacy demo files and writes in contact-only mode',async()=>{
 const env={NODE_ENV:'test',TWELVESPEC_STOREFRONT_MODE:'contact-only'} as NodeJS.ProcessEnv;
 for(const path of ['/api/shop','/api/shop/account','/api/catalog/public','/api/catalog/images/known-id','/api/platform','/api/auth/sign-in/email','/api/inquiry','/api/webhooks/mock-payment'])expect(contactOnlyRequest(path,'GET',env)?.status).toBe(503);
 for(const path of ['/products/TS-0001-0.svg','/cart','/account','/private-company','/_next/image'])expect(contactOnlyRequest(path,'GET',env)?.status).toBe(404);
 expect(contactOnlyRequest('/','POST',env)?.status).toBe(405);expect(contactOnlyRequest('/','GET',env)).toBeNull();
 const health=contactOnlyRequest('/api/health','GET',env)!;expect(health.status).toBe(200);expect(await health.json()).toMatchObject({mode:'contact-only',databaseRequired:false,transactionsEnabled:false});
});
it('uses the owner-confirmed public contact and rejects mail-header injection',()=>{expect(publicContact({NODE_ENV:'test'}).email).toBe('hello@twelvespec.com');expect(()=>publicContact({NODE_ENV:'test',TWELVESPEC_PUBLIC_CONTACT_EMAIL:'person@example.com\r\nBcc:other@example.com'})).toThrow('PUBLIC_CONTACT_EMAIL_INVALID');});
