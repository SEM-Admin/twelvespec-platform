import {it,expect} from 'vitest';
import {passwordAuthPolicy} from '../../packages/server/src/auth-policy';
import {syntheticCustomerAllowed} from '../../packages/kernel/src/commercial-scope.mjs';
it('requires secure host-only production password auth and cannot activate public signup through seed flags',()=>{
 const policy=passwordAuthPolicy({TWELVESPEC_ENV:'production',APP_ORIGIN:'https://shop.example.test',SEED_AUTH:'1'});
 expect(policy).toEqual({trustedOrigins:['https://shop.example.test'],disableSignUp:true,useSecureCookies:true});
 expect(()=>passwordAuthPolicy({TWELVESPEC_ENV:'production',APP_ORIGIN:'http://shop.example.test'})).toThrow('SECURE_AUTH_ORIGIN_REQUIRED');
 expect(passwordAuthPolicy({TWELVESPEC_ENV:'local',SEED_AUTH:'1'}).disableSignUp).toBe(false);
});
it('rejects real customer identities in the approved synthetic scope without restricting a separately approved real-customer release',()=>{
 const env={TWELVESPEC_STOREFRONT_MODE:'synthetic-pilot',TWELVESPEC_SYNTHETIC_PILOT_APPROVED:'1',TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'0',TWELVESPEC_CUSTOMER_DATA_APPROVED:'0'};
 expect(syntheticCustomerAllowed(env,'buyer@company.example.test')).toBe(true);expect(syntheticCustomerAllowed(env,'BUYER@EXAMPLE.TEST')).toBe(true);
 for(const email of ['buyer@example.com','buyer@test.example.com',undefined])expect(syntheticCustomerAllowed(env,email)).toBe(false);
 expect(syntheticCustomerAllowed({TWELVESPEC_STOREFRONT_MODE:'quote-pilot',TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'1',TWELVESPEC_CUSTOMER_DATA_APPROVED:'1'},'buyer@example.com')).toBe(true);
});
