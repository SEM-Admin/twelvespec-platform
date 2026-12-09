import {expect,it} from 'vitest';
import {catalogPublicationEnvironment,syntheticPublicationIssues} from '../../packages/catalog/src/publication-policy';
it('keeps production publication disabled until all commercial and catalog approvals are explicit',()=>{
 const env={TWELVESPEC_ENV:'production',TWELVESPEC_STOREFRONT_MODE:'quote-pilot',TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'1',TWELVESPEC_CUSTOMER_DATA_APPROVED:'1',TWELVESPEC_CATALOG_PUBLICATION_APPROVED:'1'};
 expect(catalogPublicationEnvironment(env)).toBe('COMMERCIAL_REVIEWED_QUOTE_ONLY');
 for(const key of Object.keys(env))expect(()=>catalogPublicationEnvironment({...env,[key]:'0'})).toThrow('EXTERNAL_PUBLICATION_REQUIRES_APPROVAL');
 expect(()=>catalogPublicationEnvironment({...env,TWELVESPEC_PREVIEW:'1'})).toThrow('EXTERNAL_PUBLICATION_REQUIRES_APPROVAL');
 expect(catalogPublicationEnvironment({TWELVESPEC_ENV:'test'})).toBe('LOCAL_SYNTHETIC_PREVIEW');
});
it('restricts hosted synthetic publication to clearly labeled, store-only test products',()=>{
 const env={TWELVESPEC_ENV:'production',TWELVESPEC_STOREFRONT_MODE:'synthetic-pilot',TWELVESPEC_SYNTHETIC_PILOT_APPROVED:'1',TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'0',TWELVESPEC_CUSTOMER_DATA_APPROVED:'0',TWELVESPEC_CATALOG_PUBLICATION_APPROVED:'1'};
 const scope=catalogPublicationEnvironment(env);expect(scope).toBe('HOSTED_SYNTHETIC_REVIEW_ONLY');
 expect(syntheticPublicationIssues({title:'SYNTHETIC test polo',data:{visibility:'STORE_ONLY'}},scope)).toEqual([]);
 for(const row of [{title:'Actual customer product',data:{visibility:'STORE_ONLY'}},{title:'SYNTHETIC test polo',data:{visibility:'PUBLIC'}},{title:'SYNTHETIC test polo',data:{}}])expect(syntheticPublicationIssues(row,scope)).toContain('SYNTHETIC_STORE_ONLY_PUBLICATION_REQUIRED');
 expect(()=>catalogPublicationEnvironment({...env,TWELVESPEC_CUSTOMER_DATA_APPROVED:'1'})).toThrow();
});
