import {fail} from '../../kernel/src';
/** This comes from the process configuration, never a request/forwarding header. */
export function authApplication(env:Record<string,string|undefined>):'shop'|'os'{
 const configured=env.TWELVESPEC_APP;
 if(configured!==undefined){if(configured!=='shop'&&configured!=='os')fail('AUTH_APPLICATION_REQUIRED',503);return configured;}
 if(env.TWELVESPEC_ENV==='production')fail('AUTH_APPLICATION_REQUIRED',503);
 return new URL(env.APP_ORIGIN??'http://localhost:3001').port==='3000'?'shop':'os';
}
/** Local seed tooling cannot turn public registration on in a live environment. */
export function passwordAuthPolicy(env:Record<string,string|undefined>){
 const production=env.TWELVESPEC_ENV==='production';
 const configured=env.APP_ORIGIN??'http://localhost:3001',url=new URL(configured);
 if(production&&(url.protocol!=='https:'||url.username||url.password||url.port||url.pathname!=='/'||url.search||url.hash))fail('SECURE_AUTH_ORIGIN_REQUIRED',503);
 return {trustedOrigins:production?[url.origin]:[url.origin,'http://localhost:3000','http://localhost:3001','http://127.0.0.1:3000','http://127.0.0.1:3001'],disableSignUp:production||env.SEED_AUTH!=='1',useSecureCookies:production};
}
