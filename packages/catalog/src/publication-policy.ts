import {fail} from '../../kernel/src';
/** Operator publication is independent of payment, supplier writes and data activation. */
export function catalogPublicationEnvironment(env:Record<string,string|undefined>=process.env){
 if(!env.TWELVESPEC_ENV||['local','test','preview'].includes(env.TWELVESPEC_ENV))return 'LOCAL_SYNTHETIC_PREVIEW';
 if(env.TWELVESPEC_ENV==='production'&&env.TWELVESPEC_PREVIEW!=='1'&&env.TWELVESPEC_COMMERCIAL_LIVE_APPROVED==='1'&&env.TWELVESPEC_CUSTOMER_DATA_APPROVED==='1'&&env.TWELVESPEC_CATALOG_PUBLICATION_APPROVED==='1'&&env.TWELVESPEC_STOREFRONT_MODE==='quote-pilot')return 'COMMERCIAL_REVIEWED_QUOTE_ONLY';
 return fail('EXTERNAL_PUBLICATION_REQUIRES_APPROVAL',403);
}
