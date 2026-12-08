import {PREVIEW_PROJECT} from './database-targets';
/** Explicitly approved isolated data; never the synthetic preview project. */
export function approvedCommercialDatabase(env:Record<string,string|undefined>,url:URL){
 const project=env.TWELVESPEC_PRODUCTION_DATABASE_PROJECT;
 if(env.TWELVESPEC_PREVIEW==='1'||env.TWELVESPEC_COMMERCIAL_LIVE_APPROVED!=='1'||env.TWELVESPEC_CUSTOMER_DATA_APPROVED!=='1')throw Error('COMMERCIAL_DATABASE_APPROVAL_REQUIRED');
 if(!project||!/^[a-z]{20}$/.test(project)||project===PREVIEW_PROJECT)throw Error('ISOLATED_PRODUCTION_DATABASE_REQUIRED');
 const direct=url.hostname===`db.${project}.supabase.co`&&decodeURIComponent(url.username)==='ts_app_server';
 const pooled=/^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$/.test(url.hostname)&&decodeURIComponent(url.username)===`ts_app_server.${project}`;
 if((!direct&&!pooled)||url.pathname!=='/postgres'||url.port!=='5432'||!url.password||url.search)throw Error('UNAPPROVED_COMMERCIAL_DATABASE');
 return project;
}
export function validateCommercialRuntime(env:Record<string,string|undefined>){
 if(env.TWELVESPEC_ENV!=='production'||env.TWELVESPEC_PREVIEW==='1'||env.TWELVESPEC_STOREFRONT_MODE!=='quote-pilot')throw Error('EXPLICIT_COMMERCIAL_RUNTIME_REQUIRED');
 if(!env.DATABASE_URL)throw Error('PRODUCTION_DATABASE_REQUIRED');approvedCommercialDatabase(env,new URL(env.DATABASE_URL));
 for(const key of ['BETTER_AUTH_SECRET','ASSET_SIGNING_KEY','WEBHOOK_SIGNING_KEY'])if(!env[key]||env[key]!.length<32)throw Error('PRODUCTION_SECRET_REQUIRED');
 for(const [key,expected] of [['SHOP_ORIGIN','https://shop.twelvespec.com'],['OS_ORIGIN','https://os.twelvespec.com']])if(env[key]!==expected)throw Error('APPROVED_COMMERCIAL_ORIGIN_REQUIRED');
 for(const key of ['TWELVESPEC_PUBLIC_TENANT_ID','TWELVESPEC_PUBLIC_WORKSPACE_ID'])if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(env[key]??''))throw Error('PRODUCTION_WORKSPACE_REQUIRED');
 if(env.TWELVESPEC_PUBLIC_TENANT_ID?.startsWith('11111111-')||env.TWELVESPEC_PUBLIC_WORKSPACE_ID?.startsWith('22222222-'))throw Error('SYNTHETIC_WORKSPACE_BLOCKED');
 if(env.SEED_AUTH==='1'||env.TWELVESPEC_DEMO_PASSWORD)throw Error('PRODUCTION_SEED_BLOCKED');
}
