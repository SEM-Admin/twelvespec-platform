/** Owner-only anonymous catalog menu extraction. No sessions, pricing, customer
 * data, orders or vendor images are copied into this option model.
 * Read actual tools/call result files saved locally; keep conditional entries
 * as advisory and preserve identities where present. */
import {readFileSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import type {SourceOptionSet,SourceGroup,SourceChoice} from '../apps/shop/print-catalog-preview/source-options';
const sources=[
 {id:'SLS_5',familyId:'stickers',url:'https://smartpress.com/offering/label-printing'},
 {id:'SLS_7',familyId:'booklets',url:'https://smartpress.com/offering/saddle-stitch-booklet-printing'},
 {id:'SLS_15',familyId:'vinyl-banners',url:'https://smartpress.com/offering/hanging-banners'},
];
function asObject(v:unknown):Record<string,unknown>{return v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{}}
function arr(v:unknown){return Array.isArray(v)?v.map(asObject):[]}
function display(v:unknown,max=250){return typeof v==='string'?v.trim().slice(0,max):''}
function id(v:unknown){return typeof v==='string'||typeof v==='number'?v:null}
export function readSmartpressMenus(root:string){
 const sets:SourceOptionSet[]=[],records:unknown[]=[];
 for(const source of sources){
  const path=resolve(root,'smartpress-config-'+source.id+'.json');if(!existsSync(path))continue;
  try{
   const raw=readFileSync(path,'utf8'),json=raw.startsWith('event:')?raw.split('\n').find(x=>x.startsWith('data: '))?.slice(6):raw;
   const result=JSON.parse(json??'{}'),data=asObject(JSON.parse(result.result.content[0].text)),o=asObject(data.availableOptions);
   if(data.productId!==source.id||!display(data.productName)||Object.keys(o).length===0)continue;
   const groups:SourceGroup[]=[];
   function add(name:string,choices:SourceChoice[],help?:string){const unique=new Map(choices.map(c=>[String(c.id),c]));if(name&&unique.size)groups.push({name,choices:[...unique.values()],...(help?{help}:{})});}
   function choices(list:unknown,condition=''):SourceChoice[]{return arr(list).flatMap(c=>{const key=id(c.id),name=display(c.label)||display(c.name);if(key===null||!name)return [];return [{id:key,name,...(c.disabled===true||condition?{conditional:display(c.disabledReason)||condition||'Depends on other selections'}:{})}];});}
   const dimensions=choices(o.presetDimensions);
   if(o.customDimensionsSupported===true)dimensions.push({id:'custom-dimensions',name:'Custom dimensions (describe in notes)'});
   const limits=asObject(o.customSizeLimits);const limitText=[limits.minWidth,limits.minHeight,limits.maxWidth,limits.maxHeight].every(v=>typeof v==='number')?`Listed size bounds: ${limits.minWidth} × ${limits.minHeight} to ${limits.maxWidth} × ${limits.maxHeight}.`:'';
   add('Finished size (inches)',dimensions,limitText);
   for(const [field,label] of [['pressSheets','Paper stock'],['coverPressSheets','Cover stock']] as const){
    const stocks:SourceChoice[]=[];
    for(const type of arr(o[field]))for(const weight of arr(type.weights))for(const color of arr(weight.colors)){
     const t=id(type.typeId),w=id(weight.weightId),c=id(color.colorId),name=[display(type.typeName),display(weight.weightName),display(color.colorName)].filter(Boolean).join(' / ');
     if(t!==null&&w!==null&&c!==null&&name)stocks.push({id:`${t}/${w}/${c}`,name,...(type.disabled===true||weight.disabled===true||color.disabled===true?{conditional:'Depends on other selections'}:{})});
    }
    add(label,stocks);
   }
   for(const [field,label] of [['side1Inks','Front ink'],['side2Inks','Back ink'],['coverSide1Inks','Cover front ink'],['coverSide2Inks','Cover back ink'],['interiorSide1AndSide2Inks','Interior ink'],['printSubstrates','Print substrate'],['turnaroundTypes','Production preference'],['proofTypes','Proof preference']] as const)add(label,choices(o[field]));
   if(Number.isSafeInteger(o.minPages)&&Number.isSafeInteger(o.maxPages)&&Number.isSafeInteger(o.pageQuantityIncrements)&&Number(o.pageQuantityIncrements)>0&&Number(o.maxPages)-Number(o.minPages)<=1000){
    const pages:SourceChoice[]=[];for(let n=Number(o.minPages);n<=Number(o.maxPages);n+=Number(o.pageQuantityIncrements))pages.push({id:'pages-'+n,name:String(n)});add('Page count',pages);
   }
   for(const op of Object.values(asObject(o.operations)).map(asObject)){const help=display(op.followUpQuestion);add(display(op.name),choices(op.items,op.disabled===true?display(op.disabledReason)||'Depends on other selections':''),help);}
   if(!groups.length)continue;
   const qty=typeof o.minQuantity==='number'&&typeof o.maxQuantity==='number'?`Listed quantity range: ${o.minQuantity} to ${o.maxQuantity}. `:'';
   const versions=typeof o.maxVersions==='number'?`Up to ${o.maxVersions} artwork versions listed; describe versions and finishing dimensions/placement in notes. `:'';
   sets.push({productId:source.id,familyId:source.familyId,name:display(data.productName),provider:'SMARTPRESS_PUBLIC_MENU',notes:qty+versions+'Conditional options require reconfiguration; no price or delivery promise.',groups});
   records.push({supplier:'Smartpress',externalId:source.id,title:display(data.productName),category:source.familyId==='vinyl-banners'?'SIGNAGE':'PRINT',sourceUrl:source.url,environment:'PUBLIC_CATALOG',observedAt:new Date().toISOString()});
  }catch{console.warn('Smartpress menu unavailable:',source.id);}
 }
 return {sets,records};
}
