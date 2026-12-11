import {get,fail,text,type Actor,type Input,type Row,type Tx} from '../../kernel/src';
import {publicProduct} from '../../catalog/src';
import {storeRestricted} from '../../catalog/src/visibility';
import type {ConfigLine} from '../../sales/src/line-input';

const reserved=new Set(['api','products','create','cart','account','bundles','stores','coming-soon','catalog','collections','inquiry','join','recover','login','admin','_next','favicon','robots']);
export function companySlug(value:unknown){const slug=text(value,80);if(!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(slug)||reserved.has(slug))fail('STORE_SLUG_INVALID',400);return slug;}
export function storeScope(lines:ConfigLine[]):string|null{
 const scopes=new Set(lines.map(line=>line.storeId??null));if(scopes.size!==1)fail('MIXED_STORE_CART',400);return [...scopes][0] as string|null;
}
export function checkStoreWindow(store:Row,now=Date.now()){
 if(store.status!=='ACTIVE')fail('STORE_NOT_ACTIVE');
 for(const field of ['startsAt','closesAt'])if(store.data[field]&&!Number.isFinite(Date.parse(String(store.data[field]))))fail('INVALID_CAMPAIGN_WINDOW');
 if(store.data.startsAt&&now<Date.parse(String(store.data.startsAt)))fail('CAMPAIGN_NOT_STARTED');
 if(store.data.closesAt&&now>=Date.parse(String(store.data.closesAt)))fail('CAMPAIGN_CLOSED');
}
export async function lockStorePolicy(tx:Tx,a:Actor,storeId:string){await tx.query('select pg_advisory_xact_lock(hashtextextended($1,0))',[`${a.tenantId}/${a.workspaceId}/store-policy/${storeId}`]);}
export async function requireStoreBuyer(tx:Tx,a:Actor,storeId:string,buyerId:string,lock=false){
 // Customers cannot SELECT FOR UPDATE an administrator-owned store under RLS.
 // Serialize acceptance with operator policy/revocation commands without granting writes.
 if(lock)await lockStorePolicy(tx,a,storeId);
 const store=await get(tx,a,'stores',storeId);checkStoreWindow(store);
 const member=(await tx.query("select id from app.store_memberships where tenant_id=$1 and workspace_id=$2 and store_id=$3 and owner_id=$4 and status='ACTIVE' and data->>'eligible'='true'",[a.tenantId,a.workspaceId,store.id,buyerId])).rows[0];
 if(!member)fail('STORE_BUYER_NOT_ELIGIBLE',403);return store;
}
/** Recheck at every commitment boundary, using the quote owner for staff actions. */
export async function validateStoreLine(tx:Tx,a:Actor,line:ConfigLine,buyerId?:string){
 if(line.brandKitId&&!line.storeId)fail('STORE_CONTEXT_REQUIRED',400);
 const product=await get(tx,a,'products',line.productId);
 if(!line.storeId){if(storeRestricted(product.data))fail('STORE_CONTEXT_REQUIRED',403);return;}
 const store=buyerId?await requireStoreBuyer(tx,a,line.storeId,buyerId):await get(tx,a,'stores',line.storeId);checkStoreWindow(store);
 if((store.data.brandKitId??null)!==(line.brandKitId??null))fail('STORE_BRAND_KIT_REQUIRED',403);
 const assignment=(await tx.query("select data from app.store_products where tenant_id=$1 and workspace_id=$2 and store_id=$3 and product_id=$4 and status='ACTIVE'",[a.tenantId,a.workspaceId,store.id,product.id])).rows[0];
 if(!assignment)fail('PRODUCT_NOT_IN_STORE',403);
 if(Array.isArray(assignment.data.variantIds)&&(!line.variantId||!assignment.data.variantIds.includes(line.variantId)))fail('VARIANT_NOT_IN_STORE',403);
 if(!line.variantId)fail('VARIANT_REQUIRED',400);
 // Budget/manager automation is not part of the human-reviewed pilot. Fail closed
 // at quote acceptance instead of pretending an arbitrary customer amount reserves funds.
}
export async function validateStoreLines(tx:Tx,a:Actor,lines:ConfigLine[],buyerId=a.userId){
 const storeId=storeScope(lines);if(storeId)await requireStoreBuyer(tx,a,storeId,buyerId,true);for(const line of lines)await validateStoreLine(tx,a,line,buyerId);return storeId;
}
export async function privateCompanyStore(tx:Tx,a:Actor,slugValue:unknown){
 const slug=companySlug(slugValue),store=(await tx.query("select * from app.stores where tenant_id=$1 and workspace_id=$2 and data->>'slug'=$3 and status='ACTIVE'",[a.tenantId,a.workspaceId,slug])).rows[0] as Row|undefined;
 if(!store)fail('NOT_FOUND',404);if(a.role==='customer')await requireStoreBuyer(tx,a,store.id,a.userId);else checkStoreWindow(store);
 const assignments=(await tx.query("select * from app.store_products where tenant_id=$1 and workspace_id=$2 and store_id=$3 and status='ACTIVE' order by created_at,id limit 501",[a.tenantId,a.workspaceId,store.id])).rows as Row[];
 if(assignments.length>500)fail('STORE_ASSORTMENT_REVIEW_REQUIRED');
 const productIds=assignments.map(row=>row.product_id);
 const products=(await tx.query("select * from app.products where tenant_id=$1 and workspace_id=$2 and id=any($3::uuid[]) and status='PUBLISHED' order by title,id",[a.tenantId,a.workspaceId,productIds])).rows as Row[];
 const variants=(await tx.query("select * from app.variants where tenant_id=$1 and workspace_id=$2 and product_id=any($3::uuid[]) and status<>'ARCHIVED' order by title,id",[a.tenantId,a.workspaceId,productIds])).rows as Row[];
 const brand=store.data.branding&&typeof store.data.branding==='object'?store.data.branding as Input:{};
 const color=typeof brand.color==='string'&&/^#[a-f0-9]{6}$/i.test(brand.color)?brand.color:'#233b30';
 return {store:{id:store.id,title:store.title,slug,brandKitId:store.data.brandKitId??null,description:String(store.data.description??''),logoUrl:store.logo_asset_id?`/api/company-store/logo?storeId=${store.id}`:null,branding:{color,headline:String(brand.headline??'Your team. Your collection.')},ordering:'HUMAN_REVIEWED_REQUEST',synthetic:store.data.synthetic===true},products:products.map((row):Input=>{
  const assignment=assignments.find(item=>item.product_id===row.id)!,view=publicProduct(row,variants.filter(item=>item.product_id===row.id));
  if(Array.isArray(assignment.data.variantIds))view.variants=(view.variants as Input[]).filter(item=>(assignment.data.variantIds as unknown[]).includes(item.id));
  return {...view,department:String(assignment.data.department??'All departments'),priceLabel:'Reviewed quote required'};
 })};
}
