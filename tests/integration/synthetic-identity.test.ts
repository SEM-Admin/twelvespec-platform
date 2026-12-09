import {randomUUID} from 'node:crypto';
import {hashPassword} from 'better-auth/crypto';
import {it,expect,vi} from 'vitest';
import {actors} from '../helpers';
import {pool} from '../../packages/kernel/src';
import {getAuth,currentActor} from '../../packages/server/src/auth';

it('enforces reserved test identities at the actual authenticated storefront boundary',async()=>{
 const {owner}=await actors(),password='Synthetic-Identity-Only-2026!';
 vi.stubEnv('TWELVESPEC_APP','shop');vi.stubEnv('TWELVESPEC_STOREFRONT_MODE','synthetic-pilot');vi.stubEnv('TWELVESPEC_SYNTHETIC_PILOT_APPROVED','1');vi.stubEnv('TWELVESPEC_COMMERCIAL_LIVE_APPROVED','0');vi.stubEnv('TWELVESPEC_CUSTOMER_DATA_APPROVED','0');
 try{
  for(const synthetic of [true,false]){
   const id=randomUUID(),email=id+(synthetic?'@identity.example.test':'@identity.example.com');
   await pool().query('insert into public."user"(id,name,email) values($1,$2,$3)',[id,'SYNTHETIC identity boundary',email]);
   await pool().query('insert into public.account(id,"accountId","providerId","userId",password) values($1,$2,\'credential\',$2,$3)',[randomUUID(),id,await hashPassword(password)]);
   await pool().query('insert into public.memberships(user_id,tenant_id,workspace_id,role)values($1,$2,$3,\'customer\')',[id,owner.tenantId,owner.workspaceId]);
   const signed=await getAuth().api.signInEmail({body:{email,password},headers:new Headers({origin:process.env.APP_ORIGIN??'http://localhost:3001'}),asResponse:true});expect(signed.status).toBe(200);
   const cookie=signed.headers.getSetCookie().map(value=>value.split(';')[0]).join('; '),headers=new Headers({cookie});
   if(synthetic)expect((await currentActor(headers)).actor).toMatchObject({userId:id,role:'customer'});
   else await expect(currentActor(headers)).rejects.toThrow('SYNTHETIC_CUSTOMER_REQUIRED');
  }
 }finally{vi.unstubAllEnvs();}
});
