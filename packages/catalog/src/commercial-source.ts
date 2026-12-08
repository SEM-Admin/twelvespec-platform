/** Private supplier evidence. Importing a price never makes it an approved sell price. */
import {fail,text,type Input} from '../../kernel/src';

const optional=(v:unknown,max=200)=>v===undefined||v===null||v===''?null:text(v,max);
function amount(v:unknown){const s=optional(v,32);if(s===null)return null;if(!/^\d{1,9}(\.\d{1,4})?$/.test(s))fail('SOURCE_PRICE_INVALID',400);return s;}
function count(v:unknown){if(v===undefined||v===null||v==='')return null;const n=Number(v);if(!Number.isSafeInteger(n)||n<0||n>1000000000)fail('SOURCE_QUANTITY_INVALID',400);return n;}
export function commercialEvidence(value:unknown):Input|null{
 if(value===undefined||value===null)return null;
 if(typeof value!=='object'||Array.isArray(value))fail('SOURCE_COMMERCIAL_EVIDENCE_INVALID',400);
 const v=value as Input;if(!Array.isArray(v.rows)||!v.rows.length||v.rows.length>500)fail('SOURCE_VARIANT_LIMIT',400);
 const rows=v.rows.map(value=>{
  if(!value||typeof value!=='object'||Array.isArray(value))fail('SOURCE_COMMERCIAL_EVIDENCE_INVALID',400);const r=value as Input;
  const currency=optional(r.currency,3);if(currency&&!/^[A-Z]{3}$/.test(currency))fail('SOURCE_CURRENCY_INVALID',400);
  return {supplierVariantId:optional(r.supplierVariantId),sku:optional(r.sku),color:optional(r.color,100),size:optional(r.size,100),pattern:optional(r.pattern),unitCost:amount(r.unitCost),msrp:amount(r.msrp),currency,minimumQuantity:count(r.minimumQuantity),quantityBreak:count(r.quantityBreak),inventory:count(r.inventory)};
 });
 return {manufacturer:optional(v.manufacturer),specifications:optional(v.specifications,10000),decorationRestrictions:optional(v.decorationRestrictions,4000),leadTimeDays:count(v.leadTimeDays),rows,verification:'UNVERIFIED',pricingUse:'OPERATOR_REVIEW_ONLY'};
}

/** Combine variant/quantity-break rows by supplier identity, never by title similarity. */
export function groupSourceFileRows(records:Input[]):Input[]{
 const groups=new Map<string,Input>();
 for(const r of records){
  const evidence=r.commercialEvidence as Input|null,key=JSON.stringify([r.supplier,r.externalId]);
  const old=groups.get(key);
  if(!old){groups.set(key,r);continue;}
  for(const field of ['title','brand','model','description','category'])if(old[field]!==r[field])fail('SOURCE_PRODUCT_ROWS_CONFLICT',400);
  if(!evidence&&!old.commercialEvidence)continue;
  const previous=old.commercialEvidence as Input|null;
  for(const field of ['manufacturer','specifications','decorationRestrictions','leadTimeDays'])if(previous?.[field]!==null&&previous?.[field]!==undefined&&evidence?.[field]!==null&&evidence?.[field]!==undefined&&JSON.stringify(previous[field])!==JSON.stringify(evidence[field]))fail('SOURCE_PRODUCT_ROWS_CONFLICT',400);
  const merged={...(previous??evidence),rows:[...(previous?.rows as Input[]??[]),...(evidence?.rows as Input[]??[])]};
  old.commercialEvidence=commercialEvidence(merged);
 }
 return [...groups.values()];
}
