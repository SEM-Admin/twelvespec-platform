/**
 * One approval decision shared by the native applications and Workers.
 * A synthetic pilot requires both real-operation approvals explicitly off.
 * @param {Record<string,string|undefined>} env
 * @returns {'quote-pilot'|'synthetic-pilot'|null}
 */
export function approvedCommercialMode(env){
 if(env.TWELVESPEC_PREVIEW==='1')return null;
 if(env.TWELVESPEC_STOREFRONT_MODE==='synthetic-pilot'&&env.TWELVESPEC_SYNTHETIC_PILOT_APPROVED==='1'&&env.TWELVESPEC_COMMERCIAL_LIVE_APPROVED==='0'&&env.TWELVESPEC_CUSTOMER_DATA_APPROVED==='0')return 'synthetic-pilot';
 if(env.TWELVESPEC_STOREFRONT_MODE==='quote-pilot'&&env.TWELVESPEC_COMMERCIAL_LIVE_APPROVED==='1'&&env.TWELVESPEC_CUSTOMER_DATA_APPROVED==='1'&&env.TWELVESPEC_SYNTHETIC_PILOT_APPROVED!=='1')return 'quote-pilot';
 return null;
}
/** @param {Record<string,string|undefined>} env @param {string|undefined} email */
export function syntheticCustomerAllowed(env,email){
 return approvedCommercialMode(env)!=='synthetic-pilot'||!!email?.toLowerCase().endsWith('.test');
}
