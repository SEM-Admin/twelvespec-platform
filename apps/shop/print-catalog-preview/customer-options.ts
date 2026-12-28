// Only customer-facing catalog data is permitted in this browser module.
import {findFamily,type Line} from './catalog';
export type CustomerChoice={id:string;name:string;condition?:string;requiresNotes?:boolean};
export type CustomerGroup={name:string;choices:CustomerChoice[];help?:string;manual?:boolean};
export type CustomerOptionSet={productId:string;familyId:string;name:string;groups:CustomerGroup[]};
export type StyleSelection={productId:string;choices:Record<string,string>;details?:Record<string,string>};
export type ConfiguredLine=Line&{styleSelection?:StyleSelection};
export function isQuantityGroup(name:string){return name==='Quantity'}
export function numericQuantity(value:string){const n=Number(value.replaceAll(',','').trim());return Number.isSafeInteger(n)&&n>=1&&n<=100000?n:null}
export function validateStyleLine(line:ConfiguredLine,sets:CustomerOptionSet[]){
 const choice=line.styleSelection,f=findFamily(line.familyId);
 if(!choice||!f||!Number.isSafeInteger(line.quantity)||line.quantity<1||line.quantity>100000||typeof line.notes!=='string'||line.notes.length>2000)return false;
 const set=sets.find(s=>s.familyId===line.familyId&&s.productId===choice.productId);
 if(!set)return false;
 if(!Object.entries(choice.details??{}).every(([g,v])=>set.groups.some(x=>x.name===g&&x.manual)&&typeof v==='string'&&v.length<=80))return false;
 return Object.entries(choice.choices).every(([g,id])=>{const group=set.groups.find(x=>x.name===g),option=group?.choices.find(x=>x.id===id);if(!option||option.requiresNotes&&!line.notes.trim())return false;return !isQuantityGroup(g)||numericQuantity(option.name)===line.quantity;});
}
export type CustomerQuoteLine={product:string;quantity:number;requestedSpecifications:Record<string,string>;notes:string;reviewRequired:boolean};
export function summarizeStyleLine(line:ConfiguredLine,sets:CustomerOptionSet[]):CustomerQuoteLine{
 if(!validateStyleLine(line,sets))throw Error('INVALID_PRINT_CONFIGURATION');
 const set=sets.find(s=>s.familyId===line.familyId&&s.productId===line.styleSelection!.productId)!;
 return {product:findFamily(line.familyId)!.name,quantity:line.quantity,requestedSpecifications:{'Print style':set.name,...Object.fromEntries(set.groups.map(g=>[g.name,g.manual?(line.styleSelection!.details?.[g.name]||'Not sure'):(g.choices.find(c=>c.id===line.styleSelection!.choices[g.name])?.name??'Not sure')]))},notes:line.notes,reviewRequired:true};
}
