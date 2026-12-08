import {fail} from '../../kernel/src';
/** Local seed tooling cannot turn public registration on in a live environment. */
export function passwordAuthPolicy(env:Record<string,string|undefined>){
 const production=env.TWELVESPEC_ENV==='production';
 const configured=env.APP_ORIGIN??'http://localhost:3001',url=new URL(configured);
 if(production&&(url.protocol!=='https:'||url.username||url.password||url.port||url.pathname!=='/'||url.search||url.hash))fail('SECURE_AUTH_ORIGIN_REQUIRED',503);
 return {trustedOrigins:production?[url.origin]:[url.origin,'http://localhost:3000','http://localhost:3001','http://127.0.0.1:3000','http://127.0.0.1:3001'],disableSignUp:production||env.SEED_AUTH!=='1',useSecureCookies:production};
}
