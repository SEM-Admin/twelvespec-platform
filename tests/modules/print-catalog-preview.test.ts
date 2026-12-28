import {describe,expect,it} from 'vitest';
import {categories,families,validateLine,summarize,type Line} from '../../apps/shop/print-catalog-preview/catalog';
const item=(id='business-cards'):Line=>{const f=families.find(f=>f.id===id)!;return {id:'sample',familyId:id,quantity:250,preferences:Object.fromEntries(f.fields.map(x=>[x.key,'Not sure'])),notes:''};};
describe('print family owner preview',()=>{
 it('has sixteen unique families and photos, each with request fields',()=>{expect(families).toHaveLength(16);expect(new Set(families.map(f=>f.id)).size).toBe(16);expect(new Set(families.map(f=>f.image)).size).toBe(16);for(const f of families){expect(categories).toContain(f.category);expect(f.fields.length).toBeGreaterThan(3);expect(validateLine(item(f.id))).toBe(true);expect(summarize(item(f.id)).reviewRequired).toBe(true);}});
 it('rejects invented field values, unknown fields and invalid quantities',()=>{const l=item();expect(validateLine({...l,quantity:0})).toBe(false);expect(validateLine({...l,quantity:1.5})).toBe(false);expect(validateLine({...l,preferences:{...l.preferences,finish:'Guaranteed overnight'}})).toBe(false);expect(validateLine({...l,preferences:{...l.preferences,price:'1'}})).toBe(false);});
 it('requires the dimensions for a custom size preference',()=>{const l=item();l.preferences.size='Custom size';expect(validateLine(l)).toBe(false);l.notes='2.25 × 3.75 in';expect(validateLine(l)).toBe(true);});
});

import {validateSourceLine,summarizeSourceLine,type SourceOptionSet} from '../../apps/shop/print-catalog-preview/source-options';
describe('supplier option set review',()=>{
 const sets:SourceOptionSet[]=[{productId:17,familyId:'business-cards',name:'Sample',groups:[{name:'qty',choices:[{id:10,name:'250'}]},{name:'Stock',choices:[{id:20,name:'16 pt'}]}]}];
 it('keeps exact IDs, rejects forged and mismatched selections, and never claims a validated combination',()=>{const line={...item(),sourceSelection:{productId:17,choices:{qty:10,Stock:20}}};expect(validateSourceLine(line,sets)).toBe(true);expect(validateSourceLine({...line,quantity:500},sets)).toBe(false);expect(validateSourceLine({...line,sourceSelection:{productId:17,choices:{Stock:21}}},sets)).toBe(false);expect(summarizeSourceLine(line,sets).sourceEvidence.exactCombinationVerified).toBe(false);});
});
