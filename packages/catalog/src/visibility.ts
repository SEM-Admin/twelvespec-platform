import type {Input} from '../../kernel/src';
const object=(value:unknown):Input=>value&&typeof value==='object'&&!Array.isArray(value)?value as Input:{};
/** Restrict immediately; widening a private publication requires a reviewed publish. */
export function storeRestricted(data:Input){
 const snapshot=object(data.publicSnapshot),published=object(snapshot.product),visibility=Object.keys(published).length?published.visibility:snapshot.visibility;
 const publicValue=(value:unknown)=>value===undefined||value===null||value==='PUBLIC';
 return !publicValue(data.visibility)||!publicValue(visibility);
}
