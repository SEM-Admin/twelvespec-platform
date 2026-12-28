/** Offline preparation only: consume already retrieved public sandbox snapshots.
 * Do not turn source rows into published SKUs. Never import price hashes/markup.
 * Raw supplier evidence stays in ignored .local storage.
 */
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {normalizeSinaliteCatalog,normalizeSinaliteOptions} from '../packages/providers/src/native-catalogs';
import {families} from '../apps/shop/print-catalog-preview/catalog';
import {readSmartpressMenus} from './normalize-smartpress-preview';
import {publicReferences} from '../apps/shop/print-catalog-preview/public-reference';
import type {SourceOptionSet} from '../apps/shop/print-catalog-preview/source-options';
const root=resolve('.local'),out=resolve(root,'print-catalog-preview');mkdirSync(out,{recursive:true});
const familyProducts:Record<string,number[]>={
 'business-cards':[1,7,9,13,17,7567],
 'postcards':[18,20,34],
 'flyers':[37,39,40],
 'brochures':[43,45],
 'booklets':[54,55],
 'folders':[58,59],
 'stationery':[80,81],
 'notepads':[82,83],
 'roll-labels':[7028,7029,7030],
 'stickers':[96],
 'hang-tags':[],
 'vinyl-banners':[101,102],
 'retractable-banners':[103,202],
 'yard-signs':[97,98],
 'rigid-signs':[100,110],
 'posters':[105],
};
const all=normalizeSinaliteCatalog(JSON.parse(readFileSync(resolve(root,'sinalite-catalog-current.json'),'utf8')));
const observedAt=new Date().toISOString(),sets:SourceOptionSet[]=[],sources:unknown[]=[],unavailable:number[]=[];
for(const f of families)for(const productId of familyProducts[f.id]??[]){
 const row=all.find(x=>x.id===productId&&x.enabled===true);if(!row){unavailable.push(productId);continue;}
 sources.push({supplier:'SinaLite',externalId:String(productId),title:row.name,model:row.sku,category:f.category==='Signs & displays'?'SIGNAGE':'PRINT',sourceCategory:row.category,sourceEnabled:true,sourceUrl:'https://api.sinaliteuppy.com/product/'+productId,environment:'STAGING',observedAt});
 const file=resolve(root,'sinalite-options-'+productId+'.json');if(!existsSync(file)){unavailable.push(productId);continue;}
 try{
   const raw=JSON.parse(readFileSync(file,'utf8'));
   if(f.id==='roll-labels'){
     // Roll-label API menus have a separate option_id / opt_val_id schema.
     // Keep this research-only parser out of the production pricing connector.
     if(!Array.isArray(raw)||raw.length!==3||!Array.isArray(raw[0])||raw[0].length>500)throw Error('Roll label menu schema');
     const groups=new Map<string,SourceOptionSet['groups'][number]>();
     for(const item of raw[0]){
       if(!item||typeof item.name!=='string'||!Number.isSafeInteger(item.option_id)||item.name.length>100)throw Error('Roll label option schema');
       const group:SourceOptionSet["groups"][number]=groups.get(item.name)??{name:item.name,choices:[]};
       if(item.opt_val_id===null&&item.option_val===null&&item.html_type==='input'){group.manual=true;group.help='Provide dimensions and units if this value applies to your label shape.';}
       else if(Number.isSafeInteger(item.opt_val_id)&&typeof item.option_val==='string'&&item.option_val.length<=250&&!/^please select/i.test(item.option_val)){
        if(group.choices.some(c=>c.id===item.opt_val_id))throw Error('Duplicate option value');group.choices.push({id:item.opt_val_id,name:item.option_val});
       }
       groups.set(item.name,group);
     }
     sets.push({productId,familyId:f.id,name:String(row.name),notes:'Roll label menu uses a distinct option schema. Shape, dimensions, food-contact suitability and all combinations require review.',groups:[...groups.values()].filter(g=>g.manual||g.choices.length)});continue;
   }
   const {options}=normalizeSinaliteOptions(raw),groups=new Map<string,SourceOptionSet['groups'][number]>();
   for(const option of options){if(option.hidden)continue;const group=groups.get(option.group)??{name:option.group,choices:[]};group.choices.push({id:option.id,name:option.name});groups.set(option.group,group);}
   if(groups.size===0)throw Error('Empty visible options');
   sets.push({productId,familyId:f.id,name:String(row.name),groups:[...groups.values()]});
 }catch{unavailable.push(productId);}
}
const smartpress=readSmartpressMenus(root);sets.push(...smartpress.sets);sources.push(...smartpress.records);
for(const r of publicReferences){sets.push(r);sources.push({supplier:'4over',externalId:r.productId,title:r.name,category:'PRINT',sourceUrl:'https://4over.com/'+r.productId,environment:'PUBLIC_CATALOG',observedAt});}
const evidence={environment:'OWNER_REVIEW_MIXED_PUBLIC_SOURCES',sinaliteStoreCode:9,observedAt,catalogCount:all.length,enabledCount:all.filter(x=>x.enabled).length,sourceCandidates:sources.length,optionSets:sets.length,sinaliteOptionSets:sets.filter(s=>!s.provider).length,smartpressOptionSets:smartpress.sets.length,public4overOptionSets:publicReferences.length,visibleOptionCount:sets.reduce((n,s)=>n+s.groups.reduce((m,g)=>m+g.choices.length,0),0),familyCount:new Set(sets.map(s=>s.familyId)).size,unavailable,livePricingVerified:false,exactCombinationsVerified:false,publicDisplayRightsVerified:false,ordersSubmitted:0};
writeFileSync(resolve(out,'private-options.json'),JSON.stringify({evidence,sets},null,2));
writeFileSync(resolve(out,'TwelveSpec-Print-Source-Candidates.json'),JSON.stringify({sources},null,2));
writeFileSync(resolve(out,'TwelveSpec-Print-Configuration-Evidence.json'),JSON.stringify({evidence,sets},null,2));
console.log(JSON.stringify(evidence,null,2));
