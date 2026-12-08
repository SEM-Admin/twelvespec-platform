import {randomUUID} from 'node:crypto';
import {expect,it} from 'vitest';
import {verifyPassword} from 'better-auth/crypto';
import {pool} from '../../packages/kernel/src';
import {createInitialOperator} from '../../packages/server/src/initial-operator';
it('creates native operator credentials only once without resetting or elevating existing identities',async()=>{
 const tx=await pool().connect(),tenantId=randomUUID(),workspaceId=randomUUID(),email=randomUUID()+'@operator.example.test',password='Synthetic-Operator-Setup-2026!';
 try{await tx.query('begin');await tx.query('insert into tenants(id,name) values($1,$2)',[tenantId,'SYNTHETIC isolated operator setup']);await tx.query('insert into workspaces(id,tenant_id,name) values($1,$2,$3)',[workspaceId,tenantId,'SYNTHETIC operator workspace']);
  const result=await createInitialOperator(tx,{tenantId,workspaceId,email,name:'SYNTHETIC operator',password});
  const account=(await tx.query('select password from public.account where "userId"=$1',[result.userId])).rows[0];expect(await verifyPassword({hash:account.password,password})).toBe(true);
  expect((await tx.query('select role from memberships where user_id=$1',[result.userId])).rows[0].role).toBe('owner');
  await expect(createInitialOperator(tx,{tenantId,workspaceId,email,name:'SYNTHETIC reset attempt',password:'A-Different-Password-2026!'})).rejects.toThrow('INITIAL_OPERATOR_ALREADY_CONFIGURED');
 }finally{await tx.query('rollback');tx.release();}
});
