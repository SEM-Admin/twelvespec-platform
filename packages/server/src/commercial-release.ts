import {approvedCommercialMode} from '../../kernel/src/commercial-scope.mjs';
/** Public release selection is explicit; an unapproved production build is contact-only. */
export type StorefrontMode='development'|'synthetic-pilot'|'quote-pilot'|'contact-only';
export function storefrontMode(env:NodeJS.ProcessEnv=process.env):StorefrontMode{
 const requested=env.TWELVESPEC_STOREFRONT_MODE;
 if(requested==='contact-only')return requested;
 if(env.TWELVESPEC_ENV==='production')return approvedCommercialMode(env)??'contact-only';
 if(requested==='synthetic-pilot')return 'synthetic-pilot';
 if(requested&&requested!=='development')return 'contact-only';
 return 'development';
}
export function publicContact(env:NodeJS.ProcessEnv=process.env){
 const value=env.TWELVESPEC_PUBLIC_CONTACT_EMAIL??'hello@twelvespec.com';
 if(!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(value)||value.length>254)throw Error('PUBLIC_CONTACT_EMAIL_INVALID');
 return {email:value,subject:'TwelveSpec project enquiry'};
}
export function contactOnlyRequest(path:string,method:string,env:NodeJS.ProcessEnv=process.env):Response|null{
 if(storefrontMode(env)==='synthetic-pilot'&&path==='/api/inquiry'&&!['GET','HEAD'].includes(method))return Response.json({code:'SYNTHETIC_PILOT_PRIVATE_ONLY',error:'This synthetic pilot accepts invited test accounts only. Please email hello@twelvespec.com for a real project.'},{status:403,headers:{'Cache-Control':'no-store','X-TwelveSpec-Mode':'synthetic-pilot'}});
 if(storefrontMode(env)!=='contact-only')return null;
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-TwelveSpec-Mode':'contact-only'};
 if(path==='/api/health'&&['GET','HEAD'].includes(method))return Response.json({status:'ok',mode:'contact-only',transactionsEnabled:false,databaseRequired:false},{headers});
 if(path.startsWith('/api/'))return Response.json({code:'COMMERCIAL_TRANSACTIONS_DISABLED',error:'Please email your project enquiry. Online requests are not open yet.'},{status:503,headers});
 if(!['GET','HEAD'].includes(method))return new Response('Method not allowed',{status:405,headers:{...headers,Allow:'GET, HEAD'}});
 if(path==='/'||path==='/favicon.ico'||path==='/robots.txt'||path.startsWith('/_next/static/'))return null;
 return new Response('This page is not available. Visit the homepage to contact TwelveSpec.',{status:404,headers});
}
