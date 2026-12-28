// Owner-review only. The sandbox option list is not proof that all cross-group
// combinations are valid, or that a production supplier can fulfill an item.
import {findFamily,type Line} from './catalog';
export type SourceChoice={id:number|string;name:string;conditional?:string};
export type SourceGroup={name:string;choices:SourceChoice[];help?:string;manual?:boolean};
export type SourceOptionSet={productId:number|string;familyId:string;name:string;groups:SourceGroup[];provider?:"SINALITE_PUBLIC_SANDBOX"|"SMARTPRESS_PUBLIC_MENU"|"4OVER_PUBLIC_SPEC";notes?:string};
export type SourceSelection={productId:number|string;choices:Record<string,number|string>;details?:Record<string,string>};
export type ConfiguredLine=Line&{sourceSelection?:SourceSelection};
export function isQuantityGroup(name:string){return /^(qty|quantity|quantities)$/i.test(name.trim())}
export function numericQuantity(value:string){const n=Number(value.replaceAll(',','').trim());return Number.isSafeInteger(n)&&n>=1&&n<=100000?n:null}
export function groupLabel(name:string){const n=name.trim();if(isQuantityGroup(n))return 'Quantity';if(n.toLowerCase()==='size')return 'Size (supplier units)';if(n.toLowerCase()==='stock')return 'Stock / printed sides';return n.charAt(0).toUpperCase()+n.slice(1)}
export function validateSourceLine(line:ConfiguredLine,sets:SourceOptionSet[]){
 const choice=line.sourceSelection, f=findFamily(line.familyId);
 if(!choice||!f||!Number.isSafeInteger(line.quantity)||line.quantity<1||line.quantity>100000||typeof line.notes!=='string'||line.notes.length>2000)return false;
 const set=sets.find(s=>s.familyId===line.familyId&&s.productId===choice.productId);
 if(!set)return false;
 if(!Object.entries(choice.details??{}).every(([g,v])=>set.groups.some(x=>x.name===g&&x.manual)&&typeof v==='string'&&v.length<=80))return false;
 if(Object.values(choice.choices).includes('custom-dimensions')&&!line.notes.trim())return false;
 return Object.entries(choice.choices).every(([g,id])=>{const group=set.groups.find(x=>x.name===g),option=group?.choices.find(x=>x.id===id);if(!option)return false;return !isQuantityGroup(g)||numericQuantity(option.name)===line.quantity;});
}
export function summarizeSourceLine(line:ConfiguredLine,sets:SourceOptionSet[]){
 if(!validateSourceLine(line,sets))throw Error('INVALID_SOURCE_SELECTION');
 const set=sets.find(s=>s.familyId===line.familyId&&s.productId===line.sourceSelection!.productId)!;
 const options=set.groups.map(g=>({group:g.name,option:g.choices.find(c=>c.id===line.sourceSelection!.choices[g.name])??null,requestedValue:g.manual?(line.sourceSelection!.details?.[g.name]??''):undefined}));
 return {product:findFamily(line.familyId)!.name,quantity:line.quantity,requestedSpecifications:Object.fromEntries(options.map(x=>[groupLabel(x.group),x.requestedValue||x.option?.name||'Not sure'])),notes:line.notes,reviewRequired:true,sourceEvidence:{environment:set.provider??'SINALITE_PUBLIC_SANDBOX',...(set.provider===undefined||set.provider==='SINALITE_PUBLIC_SANDBOX'?{storeCode:9}:{}),productId:set.productId,productName:set.name,options,exactCombinationVerified:false,livePricingVerified:false}};
}
