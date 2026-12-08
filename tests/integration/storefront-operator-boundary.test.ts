import {randomUUID} from 'node:crypto';
import {afterAll,afterEach,beforeAll,expect,it,vi} from 'vitest';
import {hashPassword} from 'better-auth/crypto';
import {actors} from '../helpers';
import {DEMO,pool,type Actor} from '../../packages/kernel/src';
import {authApplication} from '../../packages/server/src/auth-policy';
import {currentActor,getAuth} from '../../packages/server/src/auth';
import {platformGET,platformPOST,shopGET} from '../../packages/server/src';
import {websiteIdentity} from '../../packages/server/src/website';
let owner:Actor,customer:Actor,ownerHeaders:Headers,customerHeaders:Headers,mixedHeaders:Headers;
const mixedId=randomUUID(),password='Synthetic-Boundary-Only-2026!';
async function signIn(email:string,value=process.env.TWELVESPEC_DEMO_PASSWORD??'TwelveSpec-Demo-2026!'){
 const response=await getAuth().api.signInEmail({body:{email,password:value},asResponse:true});expect(response.status).toBe(200);
 return new Headers({cookie:response.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ')});
}
beforeAll(async()=>{
 ({owner,customer}=await actors());ownerHeaders=await signIn(owner.email!);customerHeaders=await signIn(customer.email!);
 const email=mixedId+'@boundary.example.test';await pool().query('insert into public."user"(id,name,email)values($1,$2,$3)',[mixedId,'SYNTHETIC mixed-scope member',email]);
 await pool().query('insert into public."account"(id,"accountId","providerId","userId",password)values($1,$2,\'credential\',$2,$3)',[randomUUID(),mixedId,await hashPassword(password)]);
 await pool().query('insert into public.memberships(user_id,tenant_id,workspace_id,role)values($1,$2,$3,\'owner\'),($1,$4,$5,\'customer\')',[mixedId,DEMO.tenant,DEMO.workspace,DEMO.otherTenant,DEMO.otherWorkspace]);mixedHeaders=await signIn(email,password);
});
afterEach(()=>vi.unstubAllEnvs());
afterAll(async()=>{await pool().query('delete from public.memberships where user_id=$1',[mixedId]);await pool().query('delete from public."user" where id=$1',[mixedId]);});
it('requires an explicit trusted application setting in production',()=>{
 expect(authApplication({TWELVESPEC_ENV:'production',TWELVESPEC_APP:'shop'})).toBe('shop');
 expect(()=>authApplication({TWELVESPEC_ENV:'production',APP_ORIGIN:'https://shop.twelvespec.com'})).toThrow('AUTH_APPLICATION_REQUIRED');
 expect(()=>authApplication({TWELVESPEC_APP:'anything'})).toThrow('AUTH_APPLICATION_REQUIRED');
 expect(authApplication({APP_ORIGIN:'http://localhost:3000'})).toBe('shop');
});
it('keeps operator roles available only on the OS application',async()=>{
 vi.stubEnv('TWELVESPEC_APP','os');expect((await currentActor(ownerHeaders)).actor.role).toBe('owner');
 vi.stubEnv('TWELVESPEC_APP','shop');await expect(currentActor(ownerHeaders)).rejects.toThrow('CUSTOMER_ACCOUNT_REQUIRED');
 expect((await currentActor(customerHeaders)).actor.role).toBe('customer');
 const forged=new Headers(ownerHeaders);forged.set('x-twelvespec-application','os');forged.set('x-forwarded-host','os.twelvespec.com');await expect(currentActor(forged)).rejects.toThrow('CUSTOMER_ACCOUNT_REQUIRED');
});
it('prevents privileged storefront RPCs from bypassing the protected OS gateway',async()=>{
 vi.stubEnv('TWELVESPEC_APP','shop');
 const read=await platformGET(new Request('http://localhost:3000/api/platform?module=catalog',{headers:ownerHeaders}));expect(read.status).toBe(403);expect((await read.json()).code).toBe('CUSTOMER_ACCOUNT_REQUIRED');
 const writeHeaders=new Headers(ownerHeaders);writeHeaders.set('origin',new URL(process.env.APP_ORIGIN??'http://localhost:3000').origin);writeHeaders.set('content-type','application/json');
 const write=await platformPOST(new Request('http://localhost:3000/api/platform',{method:'POST',headers:writeHeaders,body:JSON.stringify({module:'foundation',action:'create_workspace',input:{name:'SYNTHETIC must not be created'}})}));expect(write.status).toBe(403);expect((await write.json()).code).toBe('CUSTOMER_ACCOUNT_REQUIRED');
});
it('selects a genuine customer workspace and never substitutes another role',async()=>{
 vi.stubEnv('TWELVESPEC_APP','shop');const actor=(await currentActor(mixedHeaders)).actor;expect(actor).toMatchObject({workspaceId:DEMO.otherWorkspace,role:'customer'});
 const forbidden=new Headers(mixedHeaders);forbidden.set('x-workspace-id',DEMO.workspace);await expect(currentActor(forbidden)).rejects.toThrow('CUSTOMER_ACCOUNT_REQUIRED');
 const bad=new Headers(customerHeaders);bad.set('x-workspace-id','not-a-uuid');await expect(currentActor(bad)).rejects.toThrow('WORKSPACE_INVALID');
});
it('gives public readers no operator identity while keeping actual customer reads working',async()=>{
 vi.stubEnv('TWELVESPEC_APP','shop');const anonymous=await websiteIdentity(ownerHeaders);expect(anonymous).toEqual({tenantId:DEMO.tenant,workspaceId:DEMO.workspace});
 expect((await websiteIdentity(customerHeaders)).userId).toBe(customer.userId);
 const operator=await shopGET(new Request('http://localhost:3000/api/shop',{headers:ownerHeaders}));expect(operator.status).toBe(200);expect(JSON.stringify(await operator.json())).not.toMatch(/unitCost|supplier_offers|landedCost/);
 const buyer=await shopGET(new Request('http://localhost:3000/api/shop',{headers:customerHeaders}));expect(buyer.status).toBe(200);
});
