import {it,expect} from 'vitest';
import {commercialGatewayFetch,commercialOrigin} from '../../infra/cloudflare/commercial-gateway.mjs';
const origin='https://shop.example.test';
it('redirects HTTP only for approved hosts and preserves the requested path without accepting an open redirect',async()=>{
 const env={APPLICATION:'shop',ALLOWED_ORIGINS:JSON.stringify([origin]),TWELVESPEC_STOREFRONT_MODE:'contact-only'};
 const response=await commercialGatewayFetch(new Request('http://shop.example.test/?project=team'),env);expect(response.status).toBe(308);expect(response.headers.get('location')).toBe(origin+'/?project=team');
 expect((await commercialGatewayFetch(new Request('http://attacker.example.test'),env)).status).toBe(421);
});
it('requires exact HTTPS commercial origins rather than accepting a lookalike or arbitrary redirect',()=>{expect(commercialOrigin(origin)).toBe(origin);for(const value of['http://shop.example.test','https://user@shop.example.test','https://shop.example.test/path','https://*.example.test','https://shop.example.test:444'])expect(()=>commercialOrigin(value)).toThrow();});
it('serves contact assets without any backend/database and never serves private app routes',async()=>{
 let called=0;const env={APPLICATION:'shop',ALLOWED_ORIGINS:JSON.stringify([origin]),TWELVESPEC_STOREFRONT_MODE:'contact-only',ASSETS:{fetch:async()=>new Response('Contact page')},RUNTIME:{fetch:async()=>{called++;return new Response('private')}}};
 expect(await(await commercialGatewayFetch(new Request(origin),env)).text()).toBe('Contact page');
 for(const path of['/api/shop','/api/inquiry','/api/assets/known-id','/private-company'])expect((await commercialGatewayFetch(new Request(origin+path),env)).status).toBeGreaterThanOrEqual(400);
 expect((await commercialGatewayFetch(new Request(origin,{method:'POST'}),env)).status).toBe(405);expect(called).toBe(0);
 expect((await commercialGatewayFetch(new Request('https://shop.example.test.attacker.test'),env)).status).toBe(421);
});
it('does not expose OS without Access or forward pilot traffic without explicit data/release approval',async()=>{
 let called=0;const common={ALLOWED_ORIGINS:JSON.stringify([origin]),TWELVESPEC_STOREFRONT_MODE:'quote-pilot',RUNTIME:{fetch:async()=>{called++;return new Response('private')}}};
 expect((await commercialGatewayFetch(new Request(origin),{...common,APPLICATION:'os'})).status).toBe(503);
 expect((await commercialGatewayFetch(new Request(origin,{headers:{'cf-access-authenticated-user-email':'owner@example.test'}}),{...common,APPLICATION:'os',REQUIRE_ACCESS:'true',ACCESS_AUD:'aud',ACCESS_TEAM_DOMAIN:'https://team.cloudflareaccess.com'})).status).toBe(403);
 expect((await commercialGatewayFetch(new Request(origin),{...common,APPLICATION:'shop'})).status).toBe(503);expect(called).toBe(0);
});
it('canonical redirects retain path/query only to an allowlisted host',async()=>{
 const env={APPLICATION:'web',ALLOWED_ORIGINS:JSON.stringify(['https://www.example.test','https://example.test']),CANONICAL_ORIGIN:'https://example.test',ASSETS:{fetch:async()=>new Response('contact')}};
 const result=await commercialGatewayFetch(new Request('https://www.example.test/?source=referral'),env);expect(result.status).toBe(308);expect(result.headers.get('location')).toBe('https://example.test/?source=referral');
 expect((await commercialGatewayFetch(new Request('https://www.example.test/'),{...env,CANONICAL_ORIGIN:'https://attacker.test'})).status).toBe(503);
});
it('clears spoofed forwarding headers before using the private approved runtime',async()=>{
 let forwarded:Request|undefined;const env={APPLICATION:'shop',ALLOWED_ORIGINS:JSON.stringify([origin]),TWELVESPEC_STOREFRONT_MODE:'quote-pilot',TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'1',TWELVESPEC_CUSTOMER_DATA_APPROVED:'1',RUNTIME:{fetch:async(request:Request)=>{forwarded=request;return Response.json({ok:true})}}};
 const result=await commercialGatewayFetch(new Request(origin+'/api/shop',{headers:{'x-twelvespec-application':'os','x-forwarded-host':'attacker.test'}}),env);expect(result.status).toBe(200);expect(forwarded?.headers.get('x-twelvespec-application')).toBe('shop');expect(forwarded?.headers.get('x-forwarded-host')).toBe('shop.example.test');expect(result.headers.get('cache-control')).toBe('private, no-store');
});
it('forwards only an explicit synthetic pilot with real-customer approvals off and refuses anonymous project intake',async()=>{
 let calls=0;const env={APPLICATION:'shop',ALLOWED_ORIGINS:JSON.stringify([origin]),TWELVESPEC_STOREFRONT_MODE:'synthetic-pilot',TWELVESPEC_SYNTHETIC_PILOT_APPROVED:'1',TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'0',TWELVESPEC_CUSTOMER_DATA_APPROVED:'0',RUNTIME:{fetch:async(r:Request)=>{calls++;expect(r.headers.get('x-twelvespec-release-mode')).toBe('synthetic-pilot');return Response.json({synthetic:true});}}};
 const response=await commercialGatewayFetch(new Request(origin+'/api/shop'),env);expect(response.status).toBe(200);expect(response.headers.get('x-twelvespec-mode')).toBe('synthetic-pilot');
 expect((await commercialGatewayFetch(new Request(origin+'/api/inquiry',{method:'POST',body:'{}'}),env)).status).toBe(403);
 for(const change of [{TWELVESPEC_SYNTHETIC_PILOT_APPROVED:'0'},{TWELVESPEC_CUSTOMER_DATA_APPROVED:'1'},{TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'1'}])expect((await commercialGatewayFetch(new Request(origin+'/api/shop'),{...env,...change})).status).toBe(503);
 expect(calls).toBe(1);
});
it('keeps the approved contact homepage available during runtime failure without acknowledging failed orders',async()=>{
 for(const throws of [false,true]){
  const env={APPLICATION:'shop',ALLOWED_ORIGINS:JSON.stringify([origin]),TWELVESPEC_STOREFRONT_MODE:'quote-pilot',TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'1',TWELVESPEC_CUSTOMER_DATA_APPROVED:'1',ASSETS:{fetch:async()=>new Response('Approved contact page')},RUNTIME:{fetch:async()=>{if(throws)throw Error('SYNTHETIC runtime unavailable');return new Response('Unavailable',{status:503});}}};
  const homepage=await commercialGatewayFetch(new Request(origin),env);expect(homepage.status).toBe(200);expect(homepage.headers.get('x-twelvespec-mode')).toBe('contact-only');expect(await homepage.text()).toBe('Approved contact page');
  for(const request of [new Request(origin+'/api/platform',{method:'POST',body:'{}'}),new Request(origin+'/api/health'),new Request(origin+'/private-company')])expect((await commercialGatewayFetch(request,env)).status).toBe(503);
  expect((await commercialGatewayFetch(new Request('https://attacker.example.test'),env)).status).toBe(421);
 }
});
it('preserves branded public email enquiries during a private synthetic pilot without waking its runtime',async()=>{
 let calls=0;const paths:string[]=[];
 const env={APPLICATION:'shop',ALLOWED_ORIGINS:JSON.stringify([origin]),TWELVESPEC_STOREFRONT_MODE:'synthetic-pilot',TWELVESPEC_SYNTHETIC_PILOT_APPROVED:'1',TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'0',TWELVESPEC_CUSTOMER_DATA_APPROVED:'0',ASSETS:{fetch:async(r:Request)=>{paths.push(new URL(r.url).pathname);return new Response('Approved email quote homepage');}},RUNTIME:{fetch:async()=>{calls++;return Response.json({privateSyntheticJourney:true});}}};
 for(const path of ['/','/index.html','/commercial-contact.css','/robots.txt']){const response=await commercialGatewayFetch(new Request(origin+path),env);expect(response.status).toBe(200);expect(response.headers.get('x-twelvespec-mode')).toBe('contact-only');expect(await response.text()).toBe('Approved email quote homepage');}
 expect(paths).toEqual(['/index.html','/index.html','/commercial-contact.css','/robots.txt']);expect(calls).toBe(0);
 expect((await commercialGatewayFetch(new Request(origin,{method:'POST',body:'{}'}),env)).status).toBe(405);
 for(const path of ['/synthetic-company','/join','/account','/cart','/api/health']){const response=await commercialGatewayFetch(new Request(origin+path),env);expect(response.status).toBe(200);expect(response.headers.get('x-twelvespec-mode')).toBe('synthetic-pilot');}
 expect(calls).toBe(5);expect((await commercialGatewayFetch(new Request(origin+'/api/inquiry',{method:'POST',body:'{}'}),env)).status).toBe(403);
});
it('keeps private journeys closed when synthetic approval is missing while preserving public contact assets',async()=>{
 let called=false;const env={APPLICATION:'shop',ALLOWED_ORIGINS:JSON.stringify([origin]),TWELVESPEC_STOREFRONT_MODE:'synthetic-pilot',TWELVESPEC_SYNTHETIC_PILOT_APPROVED:'0',ASSETS:{fetch:async()=>new Response('Approved contact page')},RUNTIME:{fetch:async()=>{called=true;return new Response('private');}}};
 expect(await(await commercialGatewayFetch(new Request(origin),env)).text()).toBe('Approved contact page');expect((await commercialGatewayFetch(new Request(origin+'/private-company'),env)).status).toBe(503);expect(called).toBe(false);
});
