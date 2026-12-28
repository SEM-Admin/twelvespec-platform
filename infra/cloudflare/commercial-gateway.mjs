import {verifyAccessJwt} from './gateway.mjs';
import {approvedCommercialMode} from '../../packages/kernel/src/commercial-scope.mjs';

export function commercialOrigin(value){
 const url=new URL(value);
 if(url.protocol!=='https:'||url.port||url.username||url.password||url.pathname!=='/'||url.search||url.hash||!url.hostname.includes('.')||url.hostname.includes('*'))throw Error('INVALID_COMMERCIAL_ORIGIN');
 return url.origin;
}
function origins(env){const parsed=JSON.parse(env.ALLOWED_ORIGINS??'[]');if(!Array.isArray(parsed)||!parsed.length||parsed.length>5)throw Error('COMMERCIAL_HOSTS_REQUIRED');return parsed.map(commercialOrigin);}
function secure(response,id,mode){const out=new Response(response.body,response);out.headers.set('X-Content-Type-Options','nosniff');out.headers.set('Referrer-Policy','same-origin');out.headers.set('X-Frame-Options','DENY');out.headers.set('X-Request-ID',id);out.headers.set('X-TwelveSpec-Mode',mode);out.headers.set('Cache-Control','private, no-store');return out;}
function canShowContact(request,env){return env.APPLICATION==='shop'&&env.TWELVESPEC_STOREFRONT_MODE!=='contact-only'&&env.ASSETS&&['GET','HEAD'].includes(request.method)&&['/','/index.html','/commercial-contact.css','/commercial-media/twelvespec-logo.png','/commercial-media/hero-products.webp','/commercial-media/product-collection.webp','/commercial-media/quote-draft.js','/robots.txt'].includes(new URL(request.url).pathname);}
/** Separate production entrypoint. Preview protection and origin rules are untouched. */
export async function commercialGatewayFetch(request,env){
 const id=crypto.randomUUID();
 try{
  const allowed=origins(env),url=new URL(request.url),application=env.APPLICATION;
  if(!['shop','web','os'].includes(application))return new Response('Unknown application host',{status:421});
  if(url.protocol==='http:'){const target=new URL(url);target.protocol='https:';if(allowed.includes(target.origin))return secure(Response.redirect(target,308),id,'https-redirect');}
  if(!allowed.includes(url.origin))return new Response('Unknown application host',{status:421});
  if(url.pathname.startsWith('/__preview/'))return new Response('Not found',{status:404});
  if(application==='os'){
   if(env.REQUIRE_ACCESS!=='true'||!env.ACCESS_AUD||!env.ACCESS_TEAM_DOMAIN)return secure(new Response('Administrative access is not configured',{status:503}),id,'protected-os');
   if(!await verifyAccessJwt(request.headers.get('cf-access-jwt-assertion'),{teamDomain:env.ACCESS_TEAM_DOMAIN,audience:env.ACCESS_AUD}))return secure(new Response('Sign in through Cloudflare Access.',{status:403}),id,'protected-os');
  }
  if(env.CANONICAL_ORIGIN){const canonical=commercialOrigin(env.CANONICAL_ORIGIN);if(!allowed.includes(canonical))throw Error('CANONICAL_HOST_NOT_ALLOWED');if(url.origin!==canonical){const target=new URL(url);target.protocol='https:';target.host=new URL(canonical).host;return secure(Response.redirect(target,308),id,'canonical-redirect');}}
  // Preserve live email enquiries while only private synthetic buyer journeys
  // are approved. Private paths still pass through the native approval/auth gates.
  const syntheticContact=application==='shop'&&env.TWELVESPEC_STOREFRONT_MODE==='synthetic-pilot'&&['/','/index.html','/commercial-contact.css','/robots.txt','/commercial-media/twelvespec-logo.png','/commercial-media/hero-products.webp','/commercial-media/product-collection.webp','/commercial-media/quote-draft.js'].includes(url.pathname);
  const contactOnly=application!=='os'&&(application==='web'||env.TWELVESPEC_STOREFRONT_MODE==='contact-only'||syntheticContact);
  if(contactOnly){
   if(!['GET','HEAD'].includes(request.method))return secure(new Response('Online transactions are not open. Please use the contact information on the homepage.',{status:405,headers:{Allow:'GET, HEAD'}}),id,'contact-only');
   if(url.pathname==='/api/health')return secure(Response.json({status:'ok',mode:'contact-only',databaseRequired:false,transactionsEnabled:false}),id,'contact-only');
   if(!['/','/index.html','/commercial-contact.css','/robots.txt','/commercial-media/twelvespec-logo.png','/commercial-media/hero-products.webp','/commercial-media/product-collection.webp','/commercial-media/quote-draft.js'].includes(url.pathname))return secure(new Response('This page is not available. Visit the homepage to contact TwelveSpec.',{status:url.pathname.startsWith('/api/')?503:404}),id,'contact-only');
   if(!env.ASSETS)throw Error('CONTACT_ASSETS_REQUIRED');
   const assetUrl=new URL(request.url);if(assetUrl.pathname==='/')assetUrl.pathname='/index.html';
   const response=await env.ASSETS.fetch(new Request(assetUrl,{method:request.method}));
   return secure(response,id,'contact-only');
  }
  const mode=approvedCommercialMode(env);
  if(!mode||!env.RUNTIME)return secure(new Response('The reviewed ordering pilot is not open yet.',{status:503}),id,'launch-gated');
  if(mode==='synthetic-pilot'&&url.pathname==='/api/inquiry'&&!['GET','HEAD'].includes(request.method))return secure(Response.json({code:'SYNTHETIC_PILOT_PRIVATE_ONLY'},{status:403}),id,mode);
  const forwarded=new Request(request);for(const name of['x-twelvespec-application','x-forwarded-host','x-forwarded-proto','x-twelvespec-release-mode'])forwarded.headers.delete(name);
  forwarded.headers.set('x-twelvespec-application',application);forwarded.headers.set('x-forwarded-host',url.host);forwarded.headers.set('x-forwarded-proto','https');forwarded.headers.set('x-twelvespec-release-mode',mode);
  const response=await env.RUNTIME.fetch(forwarded);
  if(response.status>=500&&canShowContact(request,env)){await response.body?.cancel();return commercialGatewayFetch(request,{...env,TWELVESPEC_STOREFRONT_MODE:'contact-only'});}
  return secure(response,id,application==='os'?'protected-os':mode);
 }catch{console.error(JSON.stringify({event:'commercial_request_failed',requestId:id}));if(canShowContact(request,env))return commercialGatewayFetch(request,{...env,TWELVESPEC_STOREFRONT_MODE:'contact-only'});return secure(new Response('The site needs attention. Please try again shortly.',{status:503}),id,'unavailable');}
}
export default{fetch:commercialGatewayFetch};
