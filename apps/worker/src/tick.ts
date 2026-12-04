import {pool,transaction,get,update,create,type Actor,type Input} from '../../../packages/kernel/src';
import {processAutomationEvent} from '../../../packages/workflows/src';import {processMockupJob} from '../../../packages/creative/src';import {handleSupplier} from '../../../packages/supplier/src';
// The trusted login can read memberships, but forced RLS deliberately hides
// business rows until transaction() validates an actor and establishes scope.
// Discover one existing owner per workspace, then reuse the web apps' boundary.
export async function tick(){
 const owners=(await pool().query("select distinct on (tenant_id,workspace_id) user_id,tenant_id,workspace_id,role from public.memberships where role='owner' order by tenant_id,workspace_id,user_id")).rows;
 const totals={events:0,renders:0,syncs:0};
 for(const owner of owners){
  const actor:Actor={userId:owner.user_id,tenantId:owner.tenant_id,workspaceId:owner.workspace_id,role:owner.role};
  const counts=await tickWorkspace(actor);for(const key of ['events','renders','syncs'] as const)totals[key]+=counts[key];
 }
 return totals;
}
async function tickWorkspace(a:Actor){
 const scope=[a.tenantId,a.workspaceId];
 const pending=await transaction(a,async tx=>(await tx.query("select id from app.outbox_events where tenant_id=$1 and workspace_id=$2 and status in ('PENDING','RETRY') and (data->>'nextAttemptAt' is null or (data->>'nextAttemptAt')::timestamptz <= now()) order by created_at,id limit 25",scope)).rows);
 for(const item of pending){try{await transaction(a,async tx=>{const lease=await tx.query("select * from app.outbox_events where id=$1 and status in ('PENDING','RETRY') for update skip locked",[item.id]);if(!lease.rows.length)return;const row=lease.rows[0];await processAutomationEvent(tx,a,row);await update(tx,a,'outbox_events',row.id,{status:'COMPLETE',data:{...row.data,attempts:Number(row.data.attempts??0)+1,processedAt:new Date().toISOString()}});});}catch{await transaction(a,async tx=>{const row=await get(tx,a,'outbox_events',item.id,true);const attempts=Number(row.data.attempts??0)+1;const dead=attempts>=3;await update(tx,a,'outbox_events',row.id,{status:dead?'DEAD_LETTER':'RETRY',data:{...row.data,attempts,error:'PROCESSING_FAILED_REDACTED',nextAttemptAt:new Date(Date.now()+attempts*10000).toISOString()}});if(dead)await create(tx,a,'exceptions',{title:'Worker event needs review',status:'OPEN',data:{severity:'HIGH',eventId:row.id,nextAction:'Review inputs and retry only after resolving the recorded cause.'}});});}}
 const renders=await transaction(a,async tx=>(await tx.query("select id from app.render_jobs where tenant_id=$1 and workspace_id=$2 and status='PENDING' order by created_at,id limit 5",scope)).rows);
 for(const r of renders){try{await transaction(a,tx=>processMockupJob(tx,a,r.id));}catch{await transaction(a,async tx=>{const row=await get(tx,a,'render_jobs',r.id,true);await update(tx,a,'render_jobs',row.id,{status:'NEEDS_REVIEW',data:{...row.data,error:'RENDER_FAILED_REDACTED'}});});}}
 const due=await transaction(a,async tx=>(await tx.query("select id from app.connections where tenant_id=$1 and workspace_id=$2 and data->>'environment'='mock' and data->>'nextSyncAt' is not null and (data->>'nextSyncAt')::timestamptz<=now() and status<>'DISABLED' order by id limit 5",scope)).rows);
 for(const c of due){await transaction(a,async tx=>{const row=await get(tx,a,'connections',c.id,true);if(new Date(String(row.data.nextSyncAt)).getTime()>Date.now())return;try{await handleSupplier(tx,a,'sync_now',{id:c.id});}finally{const schedule=row.data.schedule as Input|undefined;const mins=Math.max(15,Number(schedule?.catalogMinutes??1440));const latest=await get(tx,a,'connections',c.id);await update(tx,a,'connections',c.id,{data:{...latest.data,nextSyncAt:new Date(Date.now()+mins*60000).toISOString()}});}});}
 return {events:pending.length,renders:renders.length,syncs:due.length};
}
