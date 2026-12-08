import {lstatSync,readFileSync} from 'node:fs';
import {Client} from 'pg';
import {validateCommercialRuntime} from '../packages/kernel/src/commercial-config';
import {databaseConfig} from '../packages/kernel/src/database-config';
import {createInitialOperator} from '../packages/server/src/initial-operator';
/** No .env fallback, generated password, SMTP or public owner-registration route. */
async function main(){
 validateCommercialRuntime(process.env);
 if(process.env.TWELVESPEC_INITIAL_OPERATOR_APPROVED!=='1')throw Error('INITIAL_OPERATOR_APPROVAL_REQUIRED');
 const file=process.argv[2];if(!file||process.argv.length!==3)throw Error('PRIVATE_OPERATOR_CONFIGURATION_FILE_REQUIRED');
 const stat=lstatSync(file);if(!stat.isFile()||stat.isSymbolicLink()||(stat.mode&0o077)!==0||stat.size>4096)throw Error('OPERATOR_CONFIGURATION_REQUIRES_PRIVATE_0600_FILE');
 const config=JSON.parse(readFileSync(file,'utf8'));const client=new Client(databaseConfig(process.env));await client.connect();
 try{await client.query('begin');const role=(await client.query('select current_user as name,rolsuper,rolbypassrls from pg_roles where rolname=current_user')).rows[0];if(role?.name!=='ts_app_server'||role.rolsuper||role.rolbypassrls)throw Error('RESTRICTED_DATABASE_ROLE_REQUIRED');
  await createInitialOperator(client,{tenantId:process.env.TWELVESPEC_PUBLIC_TENANT_ID!,workspaceId:process.env.TWELVESPEC_PUBLIC_WORKSPACE_ID!,email:config.email,name:config.name,password:config.password});await client.query('commit');console.log('Initial operator created. No credentials were printed or sent. OS still requires Cloudflare Access.');
 }catch(error){await client.query('rollback');throw error;}finally{await client.end();}
}
main().catch(error=>{console.error(error instanceof Error?error.message:'OPERATOR_PROVISIONING_FAILED');process.exitCode=1;});
