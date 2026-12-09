import {betterAuth} from 'better-auth';
import {pool,fail,type Actor} from '../../kernel/src';
import {loadEnv} from '../../../scripts/env';
import {authApplication,passwordAuthPolicy} from './auth-policy';
import {syntheticCustomerAllowed} from '../../kernel/src/commercial-scope.mjs';
loadEnv();
let instance:ReturnType<typeof createAuth>|undefined;
function createAuth(){
 const secret=process.env.BETTER_AUTH_SECRET;if(!secret||secret.length<32)fail('AUTH_CONFIGURATION_REQUIRED',503);
 const policy=passwordAuthPolicy(process.env),application=authApplication(process.env);
 return betterAuth({database:pool(),secret,baseURL:process.env.APP_ORIGIN??'http://localhost:3001',trustedOrigins:policy.trustedOrigins,emailAndPassword:{enabled:true,disableSignUp:policy.disableSignUp,minPasswordLength:12},advanced:{useSecureCookies:policy.useSecureCookies,cookiePrefix:'twelvespec-'+application,database:{generateId:()=>crypto.randomUUID()}},session:{expiresIn:60*60*8,updateAge:60*60},rateLimit:{enabled:true,storage:'database',window:60,max:60,customRules:{'/sign-in/email':{window:60,max:policy.useSecureCookies?5:60}}}});
}
export function getAuth(){return instance??=createAuth()}
export async function currentActor(headers:Headers):Promise<{actor:Actor;user:{id:string;name:string;email:string}}>{
 const s=await getAuth().api.getSession({headers});if(!s)fail('AUTHENTICATION_REQUIRED',401);
 const workspace=headers.get('x-workspace-id'),customerOnly=authApplication(process.env)==='shop';
 if(customerOnly&&!syntheticCustomerAllowed(process.env,s.user.email))fail('SYNTHETIC_CUSTOMER_REQUIRED',403);
 if(workspace&&!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(workspace))fail('WORKSPACE_INVALID',400);
 const result=await pool().query("select * from memberships where user_id=$1 and ($2::uuid is null or workspace_id=$2) and (not $3::boolean or role='customer') order by workspace_id limit 1",[s.user.id,workspace,customerOnly]);
 const m=result.rows[0];if(!m)fail(customerOnly?'CUSTOMER_ACCOUNT_REQUIRED':'MEMBERSHIP_REQUIRED',403);
 return {actor:{userId:s.user.id,tenantId:m.tenant_id,workspaceId:m.workspace_id,role:m.role,email:s.user.email},user:{id:s.user.id,name:s.user.name,email:s.user.email}};
}
