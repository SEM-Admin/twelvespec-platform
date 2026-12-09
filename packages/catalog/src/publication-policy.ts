import {fail,type Row} from '../../kernel/src';
import {approvedCommercialMode} from '../../kernel/src/commercial-scope.mjs';
/** Operator publication is independent of payment, supplier writes and data activation. */
export function catalogPublicationEnvironment(env:Record<string,string|undefined>=process.env){
 if(!env.TWELVESPEC_ENV||['local','test','preview'].includes(env.TWELVESPEC_ENV))return 'LOCAL_SYNTHETIC_PREVIEW';
 if(env.TWELVESPEC_ENV==='production'&&env.TWELVESPEC_CATALOG_PUBLICATION_APPROVED==='1'){
  const mode=approvedCommercialMode(env);
  if(mode==='synthetic-pilot')return 'HOSTED_SYNTHETIC_REVIEW_ONLY';
  if(mode==='quote-pilot')return 'COMMERCIAL_REVIEWED_QUOTE_ONLY';
 }
 return fail('EXTERNAL_PUBLICATION_REQUIRES_APPROVAL',403);
}
export function syntheticPublicationIssues(row:Pick<Row,'title'|'data'>,environment:string){
 return environment==='HOSTED_SYNTHETIC_REVIEW_ONLY'&&(!/^SYNTHETIC(?:\s|$)/.test(row.title)||row.data.visibility!=='STORE_ONLY')?['SYNTHETIC_STORE_ONLY_PUBLICATION_REQUIRED']:[];
}
