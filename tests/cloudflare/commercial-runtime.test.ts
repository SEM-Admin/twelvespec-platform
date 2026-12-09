import {it,expect} from 'vitest';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

it('reuses an unchanged container but restarts on webhook-secret and tenant rotations, forwarding the new values',async()=>{
 const moduleUrl=pathToFileURL(resolve('infra/cloudflare/commercial-runtime.mjs')).href;
 // Node's isolated loader supplies only the platform base class. Exercise the
 // real runtime controller with fake container health, not a copy of its hash.
 const source=`import {registerHooks} from 'node:module';
 registerHooks({resolve(s,c,next){return s==='cloudflare:workers'?{url:'test:cloudflare-workers',shortCircuit:true}:next(s,c);},load(u,c,next){return u==='test:cloudflare-workers'?{format:'module',source:'export class DurableObject {constructor(ctx,env){this.ctx=ctx;this.env=env;}}',shortCircuit:true}:next(u,c);}});
 const {TwelveSpecCommercial}=await import(${JSON.stringify(moduleUrl)});
 const env={COMMERCIAL_RUNTIME_APPROVED:'true',TWELVESPEC_STOREFRONT_MODE:'quote-pilot',TWELVESPEC_SYNTHETIC_PILOT_APPROVED:'0',TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'1',TWELVESPEC_CUSTOMER_DATA_APPROVED:'1',DATABASE_URL:'synthetic-dsn',TWELVESPEC_PRODUCTION_DATABASE_PROJECT:'synthetic-project',TWELVESPEC_PUBLIC_TENANT_ID:'tenant-one',TWELVESPEC_PUBLIC_WORKSPACE_ID:'workspace-one',SHOP_ORIGIN:'https://shop.twelvespec.com',OS_ORIGIN:'https://os.twelvespec.com',BETTER_AUTH_SECRET:'synthetic-auth',ASSET_SIGNING_KEY:'synthetic-asset',WEBHOOK_SIGNING_KEY:'synthetic-webhook-one'};
 let starts=0,destroys=0,lastEnv;const saved=new Map();
 const container={running:false,images:{base:'synthetic-image'},start(value){this.running=true;starts++;lastEnv=value.env;},async destroy(){this.running=false;destroys++;},async setInactivityTimeout(){},getTcpPort(){return{fetch:async()=>new Response('ok')};}};
 const ctx={container,storage:{get:async key=>saved.get(key),put:async(key,value)=>saved.set(key,value)}};
 const runtime=new TwelveSpecCommercial(ctx,env);await runtime.start();await runtime.start();
 if(starts!==1||destroys!==0)throw Error('UNCHANGED_RUNTIME_WAS_RESTARTED');
 env.WEBHOOK_SIGNING_KEY='synthetic-webhook-two';await runtime.start();if(starts!==2||destroys!==1||lastEnv.WEBHOOK_SIGNING_KEY!==env.WEBHOOK_SIGNING_KEY)throw Error('WEBHOOK_ROTATION_IGNORED');
 env.TWELVESPEC_PUBLIC_TENANT_ID='tenant-two';await runtime.start();if(starts!==3||destroys!==2||lastEnv.TWELVESPEC_PUBLIC_TENANT_ID!=='tenant-two')throw Error('TENANT_ROTATION_IGNORED');
 env.TWELVESPEC_STOREFRONT_MODE='synthetic-pilot';env.TWELVESPEC_SYNTHETIC_PILOT_APPROVED='1';env.TWELVESPEC_COMMERCIAL_LIVE_APPROVED='0';env.TWELVESPEC_CUSTOMER_DATA_APPROVED='0';await runtime.start();if(starts!==4||destroys!==3||lastEnv.TWELVESPEC_STOREFRONT_MODE!=='synthetic-pilot'||lastEnv.TWELVESPEC_CUSTOMER_DATA_APPROVED!=='0'||lastEnv.TWELVESPEC_COMMERCIAL_LIVE_APPROVED!=='0')throw Error('SYNTHETIC_SCOPE_NOT_FORWARDED');
 console.log(JSON.stringify({starts,destroys}));`;
 const result=await promisify(execFile)(process.execPath,['--input-type=module','-e',source],{cwd:process.cwd()});
 expect(JSON.parse(result.stdout)).toEqual({starts:4,destroys:3});
});
