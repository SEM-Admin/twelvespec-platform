/** Offline only: transforms a read-only zone snapshot into a reviewable change set.
 * There is deliberately no API client or apply mode in this command.
 */
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
const snapshotPath=process.argv[2];if(!snapshotPath)throw Error('Usage: prepare-commercial-domain-plan.ts <private DNS snapshot.json>');
const snapshot=JSON.parse(readFileSync(resolve(snapshotPath),'utf8'));
const domain='twelvespec.com',accountId='4ec2144c2d67567d5fed301d0db45ea8';
type RecordValue={id:string;type:string;name:string;content:string;ttl:number;proxied?:boolean;priority?:number;comment?:string;tags?:string[]};
const records=snapshot.records as RecordValue[];
if(!Array.isArray(records)||!snapshot.zoneId||records.some(row=>row.name!==domain&&!row.name.endsWith('.'+domain)))throw Error('ZONE_SNAPSHOT_INVALID');
const webHosts=[domain,'www.'+domain,'shop.'+domain,'os.'+domain];
const normalize=(record:RecordValue)=>({name:record.name,type:record.type,content:record.content,ttl:record.ttl,...(record.proxied===undefined?{}:{proxied:record.proxied}),...(record.priority===undefined?{}:{priority:record.priority}),...(record.comment?{comment:record.comment}:{}),...(record.tags?{tags:record.tags}:{})});
const protectedRecords=records.filter(record=>!webHosts.includes(record.name)||!['A','AAAA','CNAME'].includes(record.type));
const fingerprint=(values:RecordValue[])=>createHash('sha256').update(JSON.stringify(values.map(normalize).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))))).digest('hex');
const phase=(id:string,service:string,hosts:string[],gates:string[])=>({id,service,hosts,gates,
 before:records.filter(record=>hosts.includes(record.name)&&['A','AAAA','CNAME'].includes(record.type)).map(record=>({id:record.id,...normalize(record)})),
 operations:[
  {method:'PUT',path:`/accounts/${accountId}/workers/scripts/${service}`,body:'multipart: reviewed worker-metadata.json and immutable worker.mjs',approvalRequired:true},
  {method:'POST',path:`/accounts/${accountId}/workers/scripts/${service}/subdomain`,body:{enabled:false,previews_enabled:false}},
  ...records.filter(record=>hosts.includes(record.name)&&['A','AAAA','CNAME'].includes(record.type)).map(record=>({method:'DELETE',path:`/zones/${snapshot.zoneId}/dns_records/${record.id}`,precondition:normalize(record)})),
  ...hosts.map(hostname=>({method:'PUT',path:`/accounts/${accountId}/workers/domains`,body:{hostname,service,zone_id:snapshot.zoneId,enabled:true,previews_enabled:false}}))
 ],
 verify:['HTTPS certificate and correct allowed host','Expected homepage and health mode','No private APIs or original assets accessible','Protected DNS fingerprint unchanged'],
 rollback:{first:'Detach only the custom-domain IDs returned for this phase; do not delete the zone or other domains.',restore:records.filter(record=>hosts.includes(record.name)&&['A','AAAA','CNAME'].includes(record.type)).map(normalize),newHostsWithoutPriorRecord:hosts.filter(host=>!records.some(record=>record.name===host&&['A','AAAA','CNAME'].includes(record.type))),final:'Compare protected DNS fingerprint and verify routing. Keep previous Worker version/image and database snapshot available.'}
});
const plan={preparedAt:new Date().toISOString(),sourceSnapshotObservedAt:snapshot.observedAt,sourceSnapshotSha256:createHash('sha256').update(readFileSync(resolve(snapshotPath))).digest('hex'),accountId,zoneId:snapshot.zoneId,domain,applied:false,
 nameservers:'UNCHANGED',emailChanges:'NONE',protectedRecordsCount:protectedRecords.length,protectedRecordsFingerprint:fingerprint(protectedRecords),
 approvalRule:'Each phase requires explicit deployment/DNS approval after reviewing its artifact hash and current preconditions. Do not execute an unapproved phase.',
 tls:'Cloudflare Workers Custom Domains provision managed DNS and TLS; require the certificate to be active before declaring a hostname ready. No manual CNAME to workers.dev.',
 phases:[phase('1-shop-contact-only','twelvespec-commercial-shop',['shop.'+domain],['Owner approves this exact public contact-only deployment and new hostname.','Compiled Worker/browser/accessibility checks pass. No database, registration, customer intake or payment is enabled.']),
 phase('2-primary-website','twelvespec-commercial-web',[domain,'www.'+domain],['Owner approves replacing the legacy apex/www routes. ASI restoration is not a prerequisite.','Build contact assets with canonical origin https://twelvespec.com; set APPLICATION=web, both allowed origins and CANONICAL_ORIGIN=https://twelvespec.com.']),
 phase('3-protected-os','twelvespec-commercial-os',['os.'+domain],['Verified separate production runtime and isolated approved database; no synthetic seed or preview flags.','Create/verify Access application and owner allow policy for os.twelvespec.com before attaching its route. Signed JWT validation and application password auth remain mandatory.','Verify operator workflows and rollback before removing the existing Vercel record. Do not delete the Vercel project during DNS cutover.'])]};
const output=resolve('.local/launch-20261208/domain/approval-plan.json');mkdirSync(resolve(output,'..'),{recursive:true,mode:0o700});writeFileSync(output,JSON.stringify(plan,null,2)+'\n',{mode:0o600});
console.log(JSON.stringify({output,applied:false,phases:plan.phases.map(p=>({id:p.id,hosts:p.hosts,service:p.service,replacedRecords:p.before.length})),protectedRecordsCount:protectedRecords.length,protectedRecordsFingerprint:plan.protectedRecordsFingerprint}));
