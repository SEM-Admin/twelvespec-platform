import {readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawn,type ChildProcess} from 'node:child_process';
import {Client} from 'pg';
import {validateCommercialRuntime} from '../packages/kernel/src/commercial-config';
import {databaseConfig} from '../packages/kernel/src/database-config';
/** No local env-file fallback, seed, migrations, registration or demo identities. */
async function main(){
 validateCommercialRuntime(process.env);const root=process.env.TWELVESPEC_ROOT??process.cwd(),db=new Client(databaseConfig(process.env));
 try{
  await db.connect();const privilege=(await db.query('select rolsuper,rolbypassrls from pg_roles where rolname=current_user')).rows[0];
  if(privilege?.rolsuper||privilege?.rolbypassrls)throw Error('RESTRICTED_DATABASE_ROLE_REQUIRED');
  const applied=(await db.query('select name from public._migrations')).rows;
  if(!readdirSync(resolve(root,'database/migrations')).filter(name=>name.endsWith('.sql')).every(name=>applied.some(row=>row.name===name)))throw Error('PRODUCTION_MIGRATIONS_INCOMPLETE');
  const workspace=await db.query('select id from public.workspaces where tenant_id=$1 and id=$2',[process.env.TWELVESPEC_PUBLIC_TENANT_ID,process.env.TWELVESPEC_PUBLIC_WORKSPACE_ID]);if(workspace.rowCount!==1)throw Error('APPROVED_WORKSPACE_NOT_FOUND');
 }finally{await db.end();}
 const children:ChildProcess[]=[];let stopping=false;
 const stop=(code:number)=>{if(stopping)return;stopping=true;for(const child of children)child.kill('SIGTERM');process.exitCode=code;};
 for(const app of ['shop','os'])children.push(spawn(process.execPath,[resolve(root,'node_modules/next/dist/bin/next'),'start','-p',app==='shop'?'3000':'3001','-H','0.0.0.0'],{cwd:resolve(root,'apps',app),env:{...process.env,TWELVESPEC_APP:app,APP_ORIGIN:app==='shop'?process.env.SHOP_ORIGIN:process.env.OS_ORIGIN,NEXT_TELEMETRY_DISABLED:'1'},stdio:'inherit'}));
 children.push(spawn(process.execPath,['--import','tsx','apps/worker/src/index.ts'],{cwd:root,env:process.env,stdio:'inherit'}));
 for(const child of children){child.on('error',()=>stop(1));child.on('exit',()=>{if(!stopping)stop(1);});}
 process.on('SIGINT',()=>stop(0));process.on('SIGTERM',()=>stop(0));console.log('Commercial runtime started; synthetic seeding and automatic migration are disabled.');
}
if(process.argv[1]?.endsWith('commercial-runtime.ts'))main().catch(error=>{console.error(error instanceof Error?error.message:'COMMERCIAL_RUNTIME_FAILED');process.exitCode=1;});
