/** Local-only Restic + PostgreSQL drill. No supplier, customer, cloud or mail calls. */
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync,mkdirSync,rmSync,chmodSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {spawn} from 'node:child_process';
import {Client} from 'pg';
import {loadEnv} from './env';
const root=loadEnv();
function run(command:string,args:string[],env:NodeJS.ProcessEnv){return new Promise<string>((ok,bad)=>{const child=spawn(command,args,{cwd:root,env,stdio:['ignore','pipe','pipe']}),out:Buffer[]=[],err:Buffer[]=[];child.stdout.on('data',b=>out.push(b));child.stderr.on('data',b=>err.push(b));child.on('error',bad);child.on('exit',code=>code===0?ok(Buffer.concat(out).toString()):bad(new Error('BACKUP_DRILL_COMMAND_FAILED: '+command+' '+Buffer.concat(err).toString().slice(0,1000))));});}
async function fingerprint(db:Client){const result:Record<string,string>={};const tables=(await db.query("select schemaname,tablename from pg_tables where schemaname in('public','app') order by schemaname,tablename")).rows;
 for(const t of tables){const q='"'+t.schemaname+'"."'+t.tablename+'"',rows=(await db.query(`select to_jsonb(r)::text encoded from ${q} r`)).rows;result[t.schemaname+'.'+t.tablename]=createHash('sha256').update(JSON.stringify(rows.map(r=>r.encoded).sort())).digest('hex');}return result;}
async function main(){
 const url=new URL(process.env.DATABASE_URL??'');if(!['127.0.0.1','localhost'].includes(url.hostname))throw Error('LOCAL_BACKUP_DRILL_ONLY');
 const restic=process.env.RESTIC_BIN??'restic',dump=process.env.PG_DUMP_BIN??'pg_dump',restore=process.env.PG_RESTORE_BIN??'pg_restore';
 const id=randomUUID().replaceAll('-',''),sourceDb='twelvespec_backup_'+id,targetDb='twelvespec_restore_'+id,role='ts_backup_test_'+id;
 const dir=resolve(root,'.local/backup-drill-'+id);mkdirSync(dir,{mode:0o700});const admin=new Client({connectionString:url.toString()});await admin.connect();let source:Client|undefined,target:Client|undefined;
 try{
  await admin.query(`create database ${sourceDb}`);await admin.query(`create database ${targetDb}`);url.pathname='/'+sourceDb;
  const env={...process.env,DATABASE_URL:url.toString(),TWELVESPEC_ENV:'test',BETTER_AUTH_SECRET:randomBytes(48).toString('base64url'),ASSET_SIGNING_KEY:randomBytes(32).toString('hex'),WEBHOOK_SIGNING_KEY:randomBytes(32).toString('hex')};for(const s of ['scripts/migrate.ts','scripts/seed.ts'])await run(process.execPath,['--import','tsx',s],env);
  source=new Client({connectionString:url.toString()});await source.connect();await source.query("set timezone='UTC'");
  const owner=(await source.query("select user_id,tenant_id,workspace_id from public.memberships where role='owner' order by workspace_id limit 1")).rows[0],bytes=Buffer.from('SYNTHETIC-PRIVATE-ARTWORK-NEVER-PLAINTEXT-IN-BACKUP-0123456789');
  await source.query("insert into app.assets(id,tenant_id,workspace_id,owner_id,title,status,data,web_bytes)values($1,$2,$3,$4,'SYNTHETIC encrypted recovery asset','QUARANTINED',$5,$6)",[randomUUID(),owner.tenant_id,owner.workspace_id,owner.user_id,{kind:'CREATIVE_ORIGINAL',mimeType:'image/png',storage:'POSTGRES_BYTEA_V1',bytes:bytes.length,contentHash:createHash('sha256').update(bytes).digest('hex')},bytes]);
  await source.query(readFileSync(resolve(root,'infra/backup/reader-role.sql'),'utf8').replaceAll('ts_backup_reader',role));const readerPassword=randomBytes(32).toString('base64url');await admin.query(`alter role ${role} login password '${readerPassword}'`);
  const readUrl=new URL(url);readUrl.username=role;readUrl.password=readerPassword;const reader=new Client({connectionString:readUrl.toString()});await reader.connect();
  try{await reader.query('set default_transaction_read_only=off');let denied=false;try{await reader.query("insert into public.\"user\"(id,name,email)values('forbidden-backup-write','forbidden','forbidden@test.test')");}catch(e){denied=(e as {code?:string}).code==='42501';}if(!denied)throw Error('BACKUP_ROLE_WRITE_NOT_DENIED');const r=(await reader.query('select count(*)::int n from app.assets')).rows[0];if(r.n<1)throw Error('BACKUP_RLS_READ_EMPTY');
   const policyCheck=readFileSync('infra/backup/verify-reader.sql','utf8').replaceAll('ts_backup_reader',role);await reader.query(policyCheck);
   await source.query('drop policy backup_read_only on app.products');let missingPolicy=false;try{await reader.query(policyCheck);}catch(e){missingPolicy=(e as Error).message==='BACKUP_ROW_COVERAGE_POLICY_REQUIRED';}finally{await source.query(`create policy backup_read_only on app.products for select to ${role} using(true)`);}if(!missingPolicy)throw Error('MISSING_BACKUP_POLICY_NOT_DETECTED');await reader.query(policyCheck);
  }finally{await reader.end();}
  const before=await fingerprint(source),repo=join(dir,'encrypted-repository'),backupEnv={...env,PGHOST:url.hostname,PGPORT:url.port,PGUSER:role,PGDATABASE:sourceDb,PGSSLMODE:'disable',PGPASSWORD:readerPassword,RESTIC_REPOSITORY:repo,RESTIC_PASSWORD:randomBytes(48).toString('base64url'),RESTIC_CACHE_DIR:join(dir,'cache')};
  await run(restic,['init','--repository-version','2','--quiet'],backupEnv);
  const args=['backup','--quiet','--host','twelvespec-local-drill','--tag','daily','--stdin-filename','platform.dump','--stdin-from-command'];
  const pgargs=[dump,'--no-password','--format=custom','--no-owner','--no-privileges','--schema=public','--schema=app','--strict-names','--enable-row-security'];
  const old=new Date(Date.now()-40*86400000).toISOString().slice(0,19).replace('T',' ');await run(restic,[...args,'--time',old,'--',...pgargs],backupEnv);await run(restic,[...args,'--',...pgargs],backupEnv);
  const snapshots=async()=>JSON.parse(await run(restic,['snapshots','--json'],backupEnv));const count=(await snapshots()).length;
  let failed=false;try{await run(restic,[...args,'--',dump,'--not-a-valid-option'],backupEnv);}catch{failed=true;}if(!failed||(await snapshots()).length!==count)throw Error('FAILED_EXPORT_CREATED_SNAPSHOT');
  let wrongKey=false;try{await run(restic,['check','--read-data'],{...backupEnv,RESTIC_PASSWORD:randomBytes(48).toString('base64url')});}catch{wrongKey=true;}if(!wrongKey)throw Error('WRONG_BACKUP_KEY_ACCEPTED');
  await run(restic,['check','--read-data','--quiet'],backupEnv);
  url.pathname='/'+targetDb;target=new Client({connectionString:url.toString()});await target.connect();await target.query('drop schema public');
  const targetEnv={...backupEnv,PGUSER:new URL(process.env.DATABASE_URL!).username,PGPASSWORD:new URL(process.env.DATABASE_URL!).password,PGDATABASE:targetDb};
  await new Promise<void>((ok,bad)=>{
   const producer=spawn(restic,['dump','latest','/platform.dump'],{cwd:root,env:backupEnv,stdio:['ignore','pipe','pipe']}),consumer=spawn(restore,['--no-password','--dbname',targetDb,'--no-owner','--no-privileges','--exit-on-error','--single-transaction'],{cwd:root,env:targetEnv,stdio:['pipe','ignore','pipe']});
   let a:number|undefined,b:number|undefined,settled=false;const errors:Buffer[]=[];
   const timer=setTimeout(()=>abort(new Error('LOCAL_RESTORE_TIMEOUT')),60000);
   function abort(e:Error){if(settled)return;settled=true;clearTimeout(timer);producer.stdout.unpipe(consumer.stdin);producer.stdout.destroy();consumer.stdin.destroy();producer.kill('SIGKILL');consumer.kill('SIGKILL');bad(e);}
   function done(){if(a===undefined||b===undefined||settled)return;if(a!==0||b!==0){abort(new Error('ENCRYPTED_RESTORE_PIPELINE_FAILED: '+Buffer.concat(errors).toString().slice(0,1600)));return;}settled=true;clearTimeout(timer);ok();}
   producer.stderr.on('data',v=>errors.push(v));consumer.stderr.on('data',v=>errors.push(v));producer.stdout.pipe(consumer.stdin);
   producer.on('error',abort);consumer.on('error',abort);consumer.stdin.on('error',abort);
   producer.on('exit',c=>{a=c??1;if(a!==0)abort(new Error('RESTIC_STREAM_FAILED'));else done();});consumer.on('exit',c=>{b=c??1;if(b!==0)abort(new Error('POSTGRESQL_RESTORE_FAILED: '+Buffer.concat(errors).toString().slice(0,1600)));else done();});
  });
  await target.query("set timezone='UTC'");if(JSON.stringify(before)!==JSON.stringify(await fingerprint(target)))throw Error('RESTORED_CONTENT_HASH_MISMATCH');await target.query(readFileSync('infra/backup/verify-restored.sql','utf8'));
  await run(restic,['forget','--host','twelvespec-local-drill','--tag','daily','--group-by','host,paths','--keep-within','30d','--prune','--quiet'],backupEnv);if((await snapshots()).length!==1)throw Error('THIRTY_DAY_RETENTION_FAILED');
  const data=join(repo,'data'),folder=readdirSync(data).find(n=>readdirSync(join(data,n)).length)!;const pack=join(data,folder,readdirSync(join(data,folder))[0]),original=readFileSync(pack),corrupt=Buffer.from(original);chmodSync(pack,0o600);corrupt[Math.floor(corrupt.length/2)]^=1;writeFileSync(pack,corrupt);let detected=false;try{await run(restic,['check','--read-data'],backupEnv);}catch{detected=true;}finally{writeFileSync(pack,original);}if(!detected)throw Error('CORRUPTED_ARCHIVE_NOT_DETECTED');
  const fks=(await target.query("select count(*)::int n from pg_constraint c join pg_class t on t.oid=c.conrelid join pg_namespace n on n.oid=t.relnamespace where c.contype='f' and n.nspname in('app','public')")).rows[0].n;
  const report={scope:'LOCAL_SYNTHETIC_RESTIC_POSTGRESQL_DRILL',cloudStorageActivated:false,hostedDatabaseModified:false,emailSent:false,readOnlyRoleWriteDenied:true,missingRowCoveragePolicyRejected:true,allTableContentHashesMatched:true,tables:Object.keys(before).length,foreignKeysValidated:fks,binaryMediaVerified:true,partialExportRejected:true,wrongEncryptionPasswordRejected:true,corruptionDetected:true,thirtyDayRetentionVerified:true,plaintextDumpWritten:false,resticVersion:(await run(restic,['version'],backupEnv)).trim()};writeFileSync('.local/backup-restic-drill.json',JSON.stringify(report,null,2)+'\n',{mode:0o600});console.log(JSON.stringify(report));
 }finally{await source?.end();await target?.end();await admin.query(`drop database if exists ${targetDb} with(force)`);await admin.query(`drop database if exists ${sourceDb} with(force)`);await admin.query(`revoke all privileges on database postgres from ${role}`).catch(()=>{});await admin.query(`drop role if exists ${role}`);await admin.end();rmSync(dir,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e instanceof Error?e.message:'BACKUP_DRILL_FAILED');process.exitCode=1;});
