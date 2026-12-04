import {it,expect} from 'vitest';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID} from 'node:crypto';
import sharp from 'sharp';
import {pool,transaction,create,type Actor,type Row} from '../../packages/kernel/src';
import {handleCreative} from '../../packages/creative/src';
import {handleWorkflow} from '../../packages/workflows/src';

it('processes isolated workspace queues with the restricted login and retains RLS, mock-only sync and replay safety',async()=>{
 const url=new URL(process.env.DATABASE_URL!);expect(['localhost','127.0.0.1']).toContain(url.hostname);
 const role='ts_worker_test_'+randomUUID().replaceAll('-',''),password=randomUUID();
 const actors:Actor[]=[];
 const fixtures:Array<{actor:Actor;eventId:string;jobId:string;projectId:string;connectionId:string;blockedConnectionIds:string[];taskTitle:string}>=[];
 const image=await sharp({create:{width:16,height:16,channels:4,background:'#123456'}}).png().toBuffer();
 // Use separate workspaces so other domain fixtures cannot satisfy assertions.
 for(let index=0;index<2;index++){
  const actor:Actor={userId:randomUUID(),tenantId:randomUUID(),workspaceId:randomUUID(),role:'owner'};actors.push(actor);
  await pool().query('insert into public.tenants(id,name) values($1,$2)',[actor.tenantId,'Synthetic worker tenant']);
  await pool().query('insert into public.workspaces(id,tenant_id,name) values($1,$2,$3)',[actor.workspaceId,actor.tenantId,'Synthetic worker workspace']);
  await pool().query('insert into public."user"(id,name,email) values($1,$2,$3)',[actor.userId,'Synthetic worker owner',`worker-${actor.userId}@example.invalid`]);
  await pool().query('insert into public.memberships(user_id,tenant_id,workspace_id,role) values($1,$2,$3,$4)',[actor.userId,actor.tenantId,actor.workspaceId,actor.role]);
  const fixture=await transaction(actor,async tx=>{
   const taskTitle='Scoped worker task '+randomUUID();
   const rule=await handleWorkflow(tx,actor,'create',{title:'Synthetic worker rule',eventType:'proof.approved',condition:{op:'eq',field:'status',value:'READY'},action:{type:'create_task',title:taskTitle}}) as Row;
   await handleWorkflow(tx,actor,'publish_rule',{id:rule.id,fixture:{status:'READY'}});
   const emitted=await create(tx,actor,'outbox_events',{title:'proof.approved',status:'PENDING',data:{status:'READY',synthetic:true}});
   const product=await create(tx,actor,'products',{title:'Synthetic worker product',status:'PUBLISHED',data:{methods:['screen_print'],locations:['front'],synthetic:true}});
   const variant=await create(tx,actor,'variants',{title:'Ink',product_id:product.id,status:'ACTIVE',data:{color:'Ink',hex:'#123456'}});
   const asset=await handleCreative(tx,actor,'upload_asset',{fileName:'synthetic-worker.png',mimeType:'image/png',base64:image.toString('base64'),rightsConfirmed:true}) as Row;
   const project=await handleCreative(tx,actor,'create',{title:'Synthetic worker design',productId:product.id,variantId:variant.id}) as Row;
   await handleCreative(tx,actor,'save_design_version',{id:project.id,layers:[{id:'image',type:'image',assetId:asset.id,x:0,y:0,width:1000,height:1000}],placement:{xMm:0,yMm:0,widthMm:100,heightMm:100,location:'front'},physicalWidthMm:100,physicalHeightMm:100,method:'screen_print'});
   const batch=await handleCreative(tx,actor,'render_mockup',{id:project.id,idempotencyKey:randomUUID()}) as {jobs:Row[]};
   const connections=[];
   for(const[environment,status]of[['mock','READY'],['sandbox','READY'],['mock','DISABLED']])connections.push(await create(tx,actor,'connections',{title:'Synthetic scheduled '+environment,status,data:{environment,providerType:'PROMOSTANDARDS',nextSyncAt:'2020-01-01T00:00:00Z',schedule:{catalogMinutes:60}}}));
   return{actor,eventId:emitted.id,jobId:batch.jobs[0].id,projectId:project.id,connectionId:connections[0].id,blockedConnectionIds:connections.slice(1).map(c=>c.id),taskTitle};
  });fixtures.push(fixture);
 }
 // Duplicate owners must not produce a second dispatch for the workspace.
 await pool().query('insert into public.memberships(user_id,tenant_id,workspace_id,role) values($1,$2,$3,$4)',[actors[1].userId,actors[0].tenantId,actors[0].workspaceId,'owner']);
 let createdRole=false;
 try{
  await pool().query(`create role ${role} login inherit nosuperuser nobypassrls nocreatedb nocreaterole password '${password}'`);createdRole=true;
  await pool().query(`grant ts_runtime to ${role}`);
  await pool().query(`grant usage on schema public to ${role}`);
  await pool().query(`grant select on public.memberships to ${role}`);
  // Match the production server's bootstrap membership read policy; business
  // tables still have forced RLS and this role cannot bypass it.
  await pool().query(`create policy ${role}_bootstrap on public.memberships for select to ${role} using(true)`);
  url.username=role;url.password=password;
  const script=`const {tick}=require('./apps/worker/src/tick.ts');const {pool,transaction}=require('./packages/kernel/src/index.ts');
(async()=>{try{
 const flags=(await pool().query('select rolsuper,rolbypassrls from pg_roles where rolname=current_user')).rows[0];
 const hidden=(await pool().query('select id from app.render_jobs')).rows.length;
 const actors=JSON.parse(process.env.WORKER_TEST_ACTORS);
 const scoped=await transaction(actors[0],async tx=>(await tx.query('select distinct workspace_id from app.render_jobs')).rows.map(r=>r.workspace_id));
 const first=await tick();const second=await tick();console.log(JSON.stringify({flags,hidden,scoped,first,second}));
}finally{await pool().end();}})().catch(error=>{console.error('Restricted worker verification failed: '+(error.code??'UNKNOWN')+' '+String(error.message).slice(0,200));process.exitCode=1;});`;
  const child=await promisify(execFile)(process.execPath,['--import','tsx','-e',script],{cwd:process.cwd(),env:{...process.env,DATABASE_URL:url.toString(),WORKER_TEST_ACTORS:JSON.stringify(actors)},timeout:60000,maxBuffer:1024*1024});
  const result=JSON.parse(child.stdout.trim());
  expect(result.flags).toEqual({rolsuper:false,rolbypassrls:false});expect(result.hidden).toBe(0);expect(result.scoped).toEqual([actors[0].workspaceId]);expect(result.first.renders).toBeGreaterThanOrEqual(2);
  for(const f of fixtures){
   await transaction(f.actor,async tx=>{
    expect((await tx.query('select status from app.outbox_events where id=$1',[f.eventId])).rows[0].status).toBe('COMPLETE');
    expect((await tx.query('select count(*)::int n from app.work_items where title=$1',[f.taskTitle])).rows[0].n).toBe(1);
    const job=(await tx.query('select status,data from app.render_jobs where id=$1',[f.jobId])).rows[0];expect(job.status).toBe('COMPLETE');
    const asset=(await tx.query('select data,web_bytes from app.assets where id=$1',[job.data.assetId])).rows[0];expect(asset.web_bytes.length).toBeGreaterThan(0);expect(asset.data).toMatchObject({kind:'MOCKUP',storage:'POSTGRES_BYTEA_V1',productionReadiness:'BLOCKED',verification:'MOCKED'});
    expect((await tx.query("select count(*)::int n from app.assets where project_id=$1 and data->>'kind'='MOCKUP'",[f.projectId])).rows[0].n).toBe(1);
    const runs=(await tx.query('select connection_id,data from app.sync_runs where tenant_id=$1 and workspace_id=$2',[f.actor.tenantId,f.actor.workspaceId])).rows;expect(runs).toHaveLength(1);expect(runs[0].connection_id).toBe(f.connectionId);expect(runs[0].data.verification).toBe('MOCKED');
    expect(new Date((await tx.query('select data from app.connections where id=$1',[f.connectionId])).rows[0].data.nextSyncAt).getTime()).toBeGreaterThan(Date.now());
    expect((await tx.query('select id from app.sync_runs where connection_id=any($1::uuid[])',[f.blockedConnectionIds])).rows).toHaveLength(0);
   });
  }
 }finally{
  if(createdRole){await pool().query(`drop policy if exists ${role}_bootstrap on public.memberships`);await pool().query(`drop owned by ${role}`);await pool().query(`drop role ${role}`);}
 }
},90000);
