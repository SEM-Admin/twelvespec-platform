import {it,expect} from 'vitest';
import {storeRestricted} from '../../packages/catalog/src/visibility';
it('restricts draft changes immediately but never exposes a private publication before republishing',()=>{
 expect(storeRestricted({})).toBe(false);expect(storeRestricted({visibility:'PUBLIC'})).toBe(false);
 expect(storeRestricted({visibility:'STORE_ONLY',publicSnapshot:{product:{visibility:'PUBLIC'}}})).toBe(true);
 expect(storeRestricted({visibility:'PUBLIC',publicSnapshot:{product:{visibility:'STORE_ONLY'}}})).toBe(true);
 expect(storeRestricted({visibility:'PUBLIC',publicSnapshot:{visibility:'STORE_ONLY'}})).toBe(true);
 expect(storeRestricted({visibility:'UNKNOWN'})).toBe(true);
 expect(storeRestricted({visibility:'PUBLIC',publicSnapshot:{product:{visibility:'PUBLIC'}}})).toBe(false);
});
