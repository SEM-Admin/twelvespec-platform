import {it,expect} from 'vitest';
import {validateCommercialRuntime} from '../../packages/kernel/src/commercial-config';
import {databaseConfig} from '../../packages/kernel/src/database-config';
const project='abcdefghijklmnopqrst';
const env={NODE_ENV:'production' as const,TWELVESPEC_ENV:'production',TWELVESPEC_PREVIEW:'0',TWELVESPEC_STOREFRONT_MODE:'quote-pilot',TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'1',TWELVESPEC_CUSTOMER_DATA_APPROVED:'1',DATABASE_URL:`postgresql://ts_app_server.${project}:test-not-a-real-password@aws-0-us-east-1.pooler.supabase.com:5432/postgres`,TWELVESPEC_PRODUCTION_DATABASE_PROJECT:project,TWELVESPEC_PUBLIC_TENANT_ID:'6bf90793-d81e-4e80-a15d-08751d8d96a9',TWELVESPEC_PUBLIC_WORKSPACE_ID:'ee0114d3-cea1-4acd-8d95-6f73c2757783',SHOP_ORIGIN:'https://shop.twelvespec.com',OS_ORIGIN:'https://os.twelvespec.com',BETTER_AUTH_SECRET:'x'.repeat(40),ASSET_SIGNING_KEY:'a'.repeat(40),WEBHOOK_SIGNING_KEY:'w'.repeat(40)};
it('validates an explicit approved production configuration with verified TLS and no seed capability',()=>{
 expect(()=>validateCommercialRuntime(env)).not.toThrow();const config=databaseConfig(env);expect(config.ssl).toMatchObject({rejectUnauthorized:true});expect((config.ssl as {ca:string}).ca).toContain('CERTIFICATE');
 for(const change of [{TWELVESPEC_PREVIEW:'1'},{TWELVESPEC_CUSTOMER_DATA_APPROVED:'0'},{TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'0'},{TWELVESPEC_PRODUCTION_DATABASE_PROJECT:'mtihnarlkprmyahbxlrl'},{SEED_AUTH:'1'},{TWELVESPEC_DEMO_PASSWORD:'not-permitted'},{SHOP_ORIGIN:'https://preview.workers.dev'},{DATABASE_URL:'postgresql://postgres:admin@localhost:5432/postgres'},{TWELVESPEC_PUBLIC_TENANT_ID:'11111111-1111-4111-8111-111111111111'}])expect(()=>validateCommercialRuntime({...env,...change})).toThrow();
});
it('does not fall back to local or unrestricted administrator credentials in production',()=>{
 expect(()=>databaseConfig({NODE_ENV:'production',TWELVESPEC_ENV:'production'})).toThrow('PRODUCTION_DATABASE_REQUIRED');
 expect(()=>databaseConfig({...env,DATABASE_URL:env.DATABASE_URL.replace(`ts_app_server.${project}`,'postgres')})).toThrow('UNAPPROVED_COMMERCIAL_DATABASE');
 expect(()=>databaseConfig({...env,DATABASE_URL:env.DATABASE_URL+'?sslmode=disable'})).toThrow('UNAPPROVED_COMMERCIAL_DATABASE');
});
it('permits verified-TLS synthetic runtime only while real-data and live-customer approvals remain off',()=>{
 const synthetic={...env,TWELVESPEC_STOREFRONT_MODE:'synthetic-pilot',TWELVESPEC_SYNTHETIC_PILOT_APPROVED:'1',TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'0',TWELVESPEC_CUSTOMER_DATA_APPROVED:'0'};
 expect(()=>validateCommercialRuntime(synthetic)).not.toThrow();expect(databaseConfig(synthetic).ssl).toMatchObject({rejectUnauthorized:true});
 for(const change of [{TWELVESPEC_SYNTHETIC_PILOT_APPROVED:'0'},{TWELVESPEC_CUSTOMER_DATA_APPROVED:'1'},{TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'1'},{SEED_AUTH:'1'},{TWELVESPEC_PRODUCTION_DATABASE_PROJECT:'mtihnarlkprmyahbxlrl'}])expect(()=>validateCommercialRuntime({...synthetic,...change})).toThrow();
});
