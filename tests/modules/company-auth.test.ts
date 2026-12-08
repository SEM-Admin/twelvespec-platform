import {it,expect} from 'vitest';
import {passwordAuthPolicy} from '../../packages/server/src/auth-policy';
it('requires secure host-only production password auth and cannot activate public signup through seed flags',()=>{
 const policy=passwordAuthPolicy({TWELVESPEC_ENV:'production',APP_ORIGIN:'https://shop.example.test',SEED_AUTH:'1'});
 expect(policy).toEqual({trustedOrigins:['https://shop.example.test'],disableSignUp:true,useSecureCookies:true});
 expect(()=>passwordAuthPolicy({TWELVESPEC_ENV:'production',APP_ORIGIN:'http://shop.example.test'})).toThrow('SECURE_AUTH_ORIGIN_REQUIRED');
 expect(passwordAuthPolicy({TWELVESPEC_ENV:'local',SEED_AUTH:'1'}).disableSignUp).toBe(false);
});
