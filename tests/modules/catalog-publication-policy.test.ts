import {expect,it} from 'vitest';
import {catalogPublicationEnvironment} from '../../packages/catalog/src/publication-policy';
it('keeps production publication disabled until all commercial and catalog approvals are explicit',()=>{
 const env={TWELVESPEC_ENV:'production',TWELVESPEC_STOREFRONT_MODE:'quote-pilot',TWELVESPEC_COMMERCIAL_LIVE_APPROVED:'1',TWELVESPEC_CUSTOMER_DATA_APPROVED:'1',TWELVESPEC_CATALOG_PUBLICATION_APPROVED:'1'};
 expect(catalogPublicationEnvironment(env)).toBe('COMMERCIAL_REVIEWED_QUOTE_ONLY');
 for(const key of Object.keys(env))expect(()=>catalogPublicationEnvironment({...env,[key]:'0'})).toThrow('EXTERNAL_PUBLICATION_REQUIRES_APPROVAL');
 expect(()=>catalogPublicationEnvironment({...env,TWELVESPEC_PREVIEW:'1'})).toThrow('EXTERNAL_PUBLICATION_REQUIRES_APPROVAL');
 expect(catalogPublicationEnvironment({TWELVESPEC_ENV:'test'})).toBe('LOCAL_SYNTHETIC_PREVIEW');
});
