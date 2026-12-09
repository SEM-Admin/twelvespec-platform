import {DurableObject} from 'cloudflare:workers';
import {commercialOrigin} from './commercial-gateway.mjs';
import {approvedCommercialMode} from '../../packages/kernel/src/commercial-scope.mjs';
const idleMs=30*60*1000;
/** Separate service-binding-only production container. No preview namespace reuse. */
export class TwelveSpecCommercial extends DurableObject{
 starting;
 async fetch(request){
  const application=request.headers.get('x-twelvespec-application'),port=application==='shop'?3000:application==='os'?3001:null;
  if(!port||this.env.COMMERCIAL_RUNTIME_APPROVED!=='true'||!approvedCommercialMode(this.env))return new Response('Commercial runtime is not activated',{status:503});
  const origin=commercialOrigin(application==='shop'?this.env.SHOP_ORIGIN:this.env.OS_ORIGIN);if(new URL(request.url).origin!==origin)return new Response('Invalid application origin',{status:403});
  this.starting??=this.start().finally(()=>{this.starting=undefined;});await this.starting;await this.ctx.container.setInactivityTimeout(idleMs);
  const url=new URL(request.url);url.protocol='http:';url.host='container';const forwarded=new Request(url,request);forwarded.headers.delete('host');return this.ctx.container.getTcpPort(port).fetch(forwarded);
 }
 async start(){
  const container=this.ctx.container;if(!container)throw Error('CONTAINER_BINDING_REQUIRED');const mode=approvedCommercialMode(this.env);if(!mode)throw Error('COMMERCIAL_SCOPE_REQUIRED');
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify({image:container.images.base,configuration:this.env.DATABASE_URL,auth:this.env.BETTER_AUTH_SECRET,asset:this.env.ASSET_SIGNING_KEY,workspace:this.env.TWELVESPEC_PUBLIC_WORKSPACE_ID,project:this.env.TWELVESPEC_PRODUCTION_DATABASE_PROJECT,tenant:this.env.TWELVESPEC_PUBLIC_TENANT_ID,webhook:this.env.WEBHOOK_SIGNING_KEY,shopOrigin:this.env.SHOP_ORIGIN,osOrigin:this.env.OS_ORIGIN,mode,syntheticApproved:this.env.TWELVESPEC_SYNTHETIC_PILOT_APPROVED,liveApproved:this.env.TWELVESPEC_COMMERCIAL_LIVE_APPROVED,dataApproved:this.env.TWELVESPEC_CUSTOMER_DATA_APPROVED,catalogApproved:this.env.TWELVESPEC_CATALOG_PUBLICATION_APPROVED,approved:this.env.COMMERCIAL_RUNTIME_APPROVED})));
  const revision=Array.from(new Uint8Array(bytes),value=>value.toString(16).padStart(2,'0')).join('');
  if(container.running&&await this.ctx.storage.get('commercial_revision')!==revision)await container.destroy('Reviewed commercial configuration changed');
  if(!container.running){
   const values={TWELVESPEC_ENV:'production',TWELVESPEC_PREVIEW:'0',TWELVESPEC_ROOT:'/app',TWELVESPEC_STOREFRONT_MODE:mode,TWELVESPEC_SYNTHETIC_PILOT_APPROVED:this.env.TWELVESPEC_SYNTHETIC_PILOT_APPROVED??'0',TWELVESPEC_COMMERCIAL_LIVE_APPROVED:this.env.TWELVESPEC_COMMERCIAL_LIVE_APPROVED,TWELVESPEC_CUSTOMER_DATA_APPROVED:this.env.TWELVESPEC_CUSTOMER_DATA_APPROVED,TWELVESPEC_CATALOG_PUBLICATION_APPROVED:this.env.TWELVESPEC_CATALOG_PUBLICATION_APPROVED??'0'};
   for(const key of ['DATABASE_URL','TWELVESPEC_PRODUCTION_DATABASE_PROJECT','TWELVESPEC_PUBLIC_TENANT_ID','TWELVESPEC_PUBLIC_WORKSPACE_ID','SHOP_ORIGIN','OS_ORIGIN','BETTER_AUTH_SECRET','ASSET_SIGNING_KEY','WEBHOOK_SIGNING_KEY']){if(!this.env[key])throw Error('PRODUCTION_CONFIGURATION_REQUIRED');values[key]=this.env[key];}
   container.start({image:container.images.base,instance:'standard-1',enableInternet:true,env:values});
  }
  await this.ctx.storage.put('commercial_revision',revision);await container.setInactivityTimeout(idleMs);const started=Date.now();while(Date.now()-started<120000){
   const checks=await Promise.all([3000,3001].map(async port=>{try{const response=await container.getTcpPort(port).fetch('http://container/api/health',{signal:AbortSignal.timeout(1500)});await response.body?.cancel();return response.ok;}catch{return false;}}));
   if(checks.every(Boolean))return;await new Promise(resolve=>setTimeout(resolve,500));
  }throw Error('COMMERCIAL_RUNTIME_STARTUP_TIMEOUT');
 }
}
export default{fetch(request,env){return env.COMMERCIAL.getByName('twelvespec-commercial-v1').fetch(request);}};
