// Build-time projection. Keep original source data and ID mapping off the storefront.
import {createHash} from 'node:crypto';
import type {SourceOptionSet} from '../apps/shop/print-catalog-preview/source-options';
import type {CustomerOptionSet} from '../apps/shop/print-catalog-preview/customer-options';
const opaque=(prefix:string,parts:unknown[])=>prefix+'-'+createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0,24);
const forbidden=/supplier|vendor|wholesale|smartpress|sinalite|4over|printograph|profit maximizer/i;
function clean(value:string){const out=value.replace(/\s*\(Profit Maximizer\)/gi,'').replace(/—/g,':').trim();if(forbidden.test(out))throw new Error('Non-customer-facing option text');return out;}
function groupName(name:string,family:string){
 const key=name.toLowerCase().trim();
 if(/^(qty|quantity|quantities)$/.test(key))return 'Quantity';
 if(key==='size')return 'Finished size';
 if(key==='stock')return family==='roll-labels'?'Label material':'Paper / material and printed sides';
 const labels:Record<string,string>={foodlabel:'Food label application',foodcontact:'Food contact',turnaround:'Production time preference',wind:'Roll direction'};
 return labels[key]??clean(name.charAt(0).toUpperCase()+name.slice(1));
}
export function projectCustomerOptions(sets:SourceOptionSet[]){
 const privateMap:Record<string,unknown>={};
 const customerSets:CustomerOptionSet[]=sets.map(set=>{
  const ref=[set.provider??'SINALITE_PUBLIC_SANDBOX',set.familyId,set.productId];
  const productId=opaque('TS-P',ref);
  const groups:Record<string,unknown>={};
  const projected:CustomerOptionSet={productId,familyId:set.familyId,name:clean(set.name),groups:set.groups.map(g=>{
   const name=groupName(g.name,set.familyId);
   if(Object.hasOwn(groups,name))throw Error('Duplicate customer group '+name);
   const choices:Record<string,unknown>={};
   const projectedChoices=g.choices.map(c=>{
    const id=opaque('TS-C',[...ref,g.name,c.id]);
    choices[id]={sourceChoiceId:c.id};
    const condition=c.conditional?clean(c.conditional):undefined;
    return {id,name:clean(c.name),...(condition?{condition}:{}),...(c.id==='custom-dimensions'?{requiresNotes:true}:{})};
   });
   groups[name]={sourceGroup:g.name,choices};
   return {name,choices:projectedChoices,...(g.manual?{manual:true}:{}),...(g.help?{help:clean(g.help)}:{})};
  })};
  privateMap[productId]={provider:ref[0],familyId:set.familyId,sourceProductId:set.productId,groups};
  return projected;
 });
 return {customerSets,privateMap};
}
