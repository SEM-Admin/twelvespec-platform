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

import {projectCustomerOptions} from '../../scripts/project-print-customer-options';
import {validateStyleLine,summarizeStyleLine} from '../../apps/shop/print-catalog-preview/customer-options';
describe('white-label customer catalog projection',()=>{
 it('preserves choices and customer detail while removing internal IDs and provenance from the browser and quote',()=>{
  const input:SourceOptionSet[]=[{productId:17,familyId:'business-cards',name:'Business cards 14pt (Profit Maximizer)',provider:'SINALITE_PUBLIC_SANDBOX',notes:'Internal supplier note',groups:[{name:'qty',choices:[{id:10,name:'250'}]},{name:'size',choices:[{id:'custom-dimensions',name:'Custom dimensions (describe in notes)'},{id:39,name:'3.5 x 2'}]},{name:'Stock',choices:[{id:20,name:'16 pt'}]}]}];
  const {customerSets,privateMap}=projectCustomerOptions(input),set=customerSets[0];
  expect(set.name).toBe('Business cards 14pt');
  expect(set.groups.map(g=>g.choices.length)).toEqual([1,2,1]);
  const line={...item(),styleSelection:{productId:set.productId,choices:{Quantity:set.groups[0].choices[0].id,'Finished size':set.groups[1].choices[1].id,'Paper / material and printed sides':set.groups[2].choices[0].id}}};
  expect(validateStyleLine(line,customerSets)).toBe(true);
  const quote=summarizeStyleLine(line,customerSets);
  expect(quote.requestedSpecifications['Print style']).toBe('Business cards 14pt');
  expect(quote.requestedSpecifications['Finished size']).toBe('3.5 x 2');
  expect(JSON.stringify({customerSets,quote})).not.toMatch(/supplier|sinalite|profit maximizer|sourceEvidence|sourceProductId|provider/i);
  expect(JSON.stringify(privateMap)).toContain('SINALITE_PUBLIC_SANDBOX');
  const custom={...line,styleSelection:{...line.styleSelection,choices:{...line.styleSelection.choices,'Finished size':set.groups[1].choices[0].id}}};
  expect(validateStyleLine(custom,customerSets)).toBe(false);
  expect(validateStyleLine({...custom,notes:'2 x 3 in'},customerSets)).toBe(true);
 });
});
