import {randomUUID} from 'node:crypto';
import {beforeAll,describe,it,expect} from 'vitest';
import sharp from 'sharp';
import {actors} from '../helpers';
import {create,get,hash,pool,transaction,update,type Actor,type Input,type Row} from '../../packages/kernel/src';
import {handleStores} from '../../packages/stores/src';
import {privateCompanyStore} from '../../packages/stores/src/corporate';
import {handleCommerce} from '../../packages/commerce/src';
import {handleSales,publicQuote,publicRequest,safeLines} from '../../packages/sales/src';
import {saveCatalogImage,readCatalogImage} from '../../packages/catalog/src/media';
import {withWebsiteReader,publicCatalogPage} from '../../packages/marketing/src/website/repository';
let owner:Actor,otherOwner:Actor;
beforeAll(async()=>({owner,otherOwner}=await actors()));
async function fixture(){
 const id=randomUUID(),outsiderId=randomUUID();
 for(const user of [id,outsiderId]){await pool().query('insert into "user"(id,name,email)values($1,$2,$3)',[user,'SYNTHETIC company buyer',`${user}@example.test`]);await pool().query('insert into memberships(user_id,tenant_id,workspace_id,role)values($1,$2,$3,$4)',[user,owner.tenantId,owner.workspaceId,'customer']);}
 const buyer={...owner,userId:id,role:'customer'} as Actor,outsider={...buyer,userId:outsiderId};
 return transaction(owner,async tx=>{
  const store=await create(tx,owner,'stores',{title:'SYNTHETIC Northwind team',status:'ACTIVE',data:{slug:'northwind-'+id,visibility:'PRIVATE',synthetic:true,ordering:'HUMAN_REVIEWED_REQUEST'}});
  const second=await create(tx,owner,'stores',{title:'SYNTHETIC Contoso team',status:'ACTIVE',data:{slug:'contoso-'+id,visibility:'PRIVATE',synthetic:true}});
  const membership=await handleStores(tx,owner,'add_member',{storeId:store.id,userId:id,name:'SYNTHETIC buyer'}) as Row;
  const product=await create(tx,owner,'products',{title:'SYNTHETIC private polo '+id,status:'PUBLISHED',data:{visibility:'STORE_ONLY',sku:'PRIVATE-'+id,brand:'Example apparel',category:'APPAREL',description:'Synthetic test fabric specification',minimumQuantity:1,methods:['none'],locations:['front'],synthetic:true}});
  const variant=await create(tx,owner,'variants',{title:'Navy / M',status:'ACTIVE',product_id:product.id,data:{sku:'SYN-M',color:'Navy',size:'M',hex:'#123456'}});
  const excluded=await create(tx,owner,'variants',{title:'Navy / L',status:'ACTIVE',product_id:product.id,data:{color:'Navy',size:'L'}});
  await handleStores(tx,owner,'assign_product',{storeId:store.id,productId:product.id,department:'Men',variantIds:[variant.id]});
  const line={productId:product.id,variantId:variant.id,quantity:2,method:'none',location:'front',storeId:store.id,catalogRevision:1};
  return {buyer,outsider,store,second,membership,product,variant,excluded,line};
 });
}
describe('bounded private company-store launch',()=>{
 it('requires a valid active membership for the slug, rows, variants, public search and image bytes',async()=>{
  const f=await fixture(),identity={tenantId:owner.tenantId,workspaceId:owner.workspaceId};
  const view=await transaction(f.buyer,tx=>privateCompanyStore(tx,f.buyer,f.store.data.slug));expect(view.store.id).toBe(f.store.id);expect(view.products[0].variants).toHaveLength(1);expect(JSON.stringify(view)).not.toMatch(/wholesale|landedCost|margin|supplier_offers/);
  await expect(transaction(f.outsider,tx=>privateCompanyStore(tx,f.outsider,f.store.data.slug))).rejects.toThrow('NOT_FOUND');
  await expect(transaction(f.buyer,tx=>privateCompanyStore(tx,f.buyer,f.second.data.slug))).rejects.toThrow('NOT_FOUND');
  await expect(transaction(otherOwner,tx=>privateCompanyStore(tx,otherOwner,f.store.data.slug))).rejects.toThrow('NOT_FOUND');
  const anonymous=await withWebsiteReader(identity,tx=>publicCatalogPage(tx,identity,{productId:f.product.id}));expect(anonymous.total).toBe(0);expect(anonymous.facets.brands).not.toContain('Example apparel');
  const member={...identity,userId:f.buyer.userId};expect((await withWebsiteReader(member,tx=>publicCatalogPage(tx,member,{productId:f.product.id}))).total).toBe(1);
  const bytes=await sharp({create:{width:8,height:8,channels:3,background:'#123456'}}).png().toBuffer();
  const image=await transaction(owner,async tx=>{const image=await saveCatalogImage(tx,owner,{productId:f.product.id,content:'data:image/png;base64,'+bytes.toString('base64'),rightsConfirmed:true,fileName:'Synthetic private photo'});await update(tx,owner,'products',f.product.id,{data:{...f.product.data,publicSnapshot:{title:f.product.title,catalogRevision:1,product:{...f.product.data,image:image.imagePath},variants:[f.variant,f.excluded]}}});return image;});
  expect((await transaction(f.buyer,tx=>readCatalogImage(tx,f.buyer,image.id))).bytes.length).toBeGreaterThan(0);
  await transaction(owner,async tx=>{const product=await get(tx,owner,'products',f.product.id);await update(tx,owner,'products',product.id,{data:{...product.data,visibility:'PUBLIC'}});});
  expect((await withWebsiteReader(identity,tx=>publicCatalogPage(tx,identity,{productId:f.product.id}))).total).toBe(0);
  await expect(transaction(f.buyer,tx=>handleCommerce(tx,f.buyer,'create',{lines:[{...f.line,storeId:undefined}]}))).rejects.toThrow('STORE_CONTEXT_REQUIRED');
  await expect(transaction(f.outsider,tx=>readCatalogImage(tx,f.outsider,image.id))).rejects.toThrow('NOT_FOUND');
  await expect(withWebsiteReader(identity,tx=>readCatalogImage(tx,{...f.buyer,userId:''},image.id))).rejects.toThrow('NOT_FOUND');
  await transaction(owner,tx=>handleStores(tx,owner,'revoke_member',{id:f.membership.id}));
  await expect(transaction(f.buyer,tx=>privateCompanyStore(tx,f.buyer,f.store.data.slug))).rejects.toThrow('NOT_FOUND');
  await expect(transaction(f.buyer,tx=>readCatalogImage(tx,f.buyer,image.id))).rejects.toThrow('NOT_FOUND');
 });
 it('rejects forged, missing and mixed store authority, and an unassigned exact variant',async()=>{
  const f=await fixture(),command=(line:Input)=>transaction(f.buyer,tx=>handleCommerce(tx,f.buyer,'create',{lines:[line]}));
  await expect(command({...f.line,storeId:undefined})).rejects.toThrow('STORE_CONTEXT_REQUIRED');
  await expect(command({...f.line,storeId:f.second.id})).rejects.toThrow('NOT_FOUND');
  await expect(command({...f.line,variantId:f.excluded.id})).rejects.toThrow('VARIANT_NOT_IN_STORE');
  await expect(command({...f.line,brandKitId:randomUUID()})).rejects.toThrow('STORE_BRAND_KIT_REQUIRED');
  await expect(transaction(f.buyer,tx=>handleCommerce(tx,f.buyer,'create',{lines:[f.line,{...f.line,storeId:undefined}]}))).rejects.toThrow('MIXED_STORE_CART');
  await expect(transaction(f.buyer,tx=>create(tx,f.buyer,'store_memberships',{title:'Self join',store_id:f.second.id,owner_id:f.buyer.userId,status:'ACTIVE',data:{userId:f.buyer.userId,eligible:true}}))).rejects.toMatchObject({code:'42501'});
  const budget=await transaction(owner,tx=>handleStores(tx,owner,'set_budget',{storeId:f.store.id,userId:f.buyer.userId,limit:'100'})) as Row;
  await expect(transaction(f.buyer,tx=>update(tx,f.buyer,'spending_budgets',budget.id,{data:{limit:'99999',spent:'0',reserved:'0'}}))).rejects.toThrow('NOT_FOUND');
 });
 it('persists one exact request on concurrent retries, reuses Sales and preserves store context',async()=>{
  const f=await fixture(),cart=await transaction(f.buyer,tx=>handleCommerce(tx,f.buyer,'create',{lines:[{...f.line,unitCost:'0.01',sellTotal:'0.01'}]})) as Row;
  const input={id:cart.id,key:randomUUID(),brief:{projectName:'SYNTHETIC employee apparel',deliveryCountry:'US',deliveryPostalCode:'60601',artworkStatus:'NEED_HELP'}};
  const results=await Promise.all([1,2,3].map(()=>transaction(f.buyer,tx=>handleCommerce(tx,f.buyer,'submit_request',input)))) as Row[];
  expect(new Set(results.map(r=>r.id)).size).toBe(1);const request=results[0];expect(request.store_id).toBe(f.store.id);expect(request.data.kind).toBe('COMPANY_ORDER_REQUEST');expect(JSON.stringify(request)).not.toContain('unitCost');
  const readback=await transaction(owner,tx=>get(tx,owner,'requests',request.id));expect(readback.owner_id).toBe(f.buyer.userId);expect(publicRequest(readback).data.storeId).toBe(f.store.id);
  const lines=await transaction(owner,tx=>tx.query('select * from app.request_lines where request_id=$1',[request.id]));expect(lines.rowCount).toBe(1);expect(lines.rows[0]).toMatchObject({store_id:f.store.id,variant_id:f.variant.id,data:{storeId:f.store.id,snapshot:{size:'M',color:'Navy'}}});
  const quote=await transaction(owner,tx=>handleSales(tx,owner,'create',{requestId:request.id})) as Row;expect(quote.store_id).toBe(f.store.id);expect(safeLines(quote.data.lines)[0].storeId).toBe(f.store.id);
  await expect(transaction(owner,tx=>create(tx,owner,'request_lines',{title:'Invalid parent store',owner_id:f.buyer.userId,request_id:request.id,product_id:f.product.id,variant_id:f.variant.id,store_id:f.second.id,data:{}}))).rejects.toMatchObject({code:'23503'});
  await expect(transaction(f.outsider,tx=>get(tx,f.outsider,'requests',request.id))).rejects.toThrow('NOT_FOUND');
  await expect(transaction(f.buyer,tx=>handleCommerce(tx,f.buyer,'submit_request',{...input,note:'Altered'}))).rejects.toThrow('IDEMPOTENCY_CONFLICT');
 });
 it('preserves the margin approval floor, prepaid terms and store linkage through a reviewed issued quote and accepted order',async()=>{
  const f=await fixture(),cart=await transaction(f.buyer,tx=>handleCommerce(tx,f.buyer,'create',{lines:[f.line]})) as Row;
  const request=await transaction(f.buyer,tx=>handleCommerce(tx,f.buyer,'submit_request',{id:cart.id,key:randomUUID()})) as Row;
  const sales=(action:string,input:Input)=>transaction(owner,tx=>handleSales(tx,owner,action,input)) as Promise<Row>,quote=await sales('create',{requestId:request.id});
  await expect(sales('cost_quote',{id:quote.id})).rejects.toThrow('CORPORATE_REVIEWED_COST_WORKSHEET_REQUIRED');
  const input={id:quote.id,currency:'USD',targetMargin:'0.40',costReference:'SYNTHETIC reviewed cost reference',observedAt:new Date().toISOString(),validUntil:new Date(Date.now()+3600000).toISOString(),commercialReview:{productOptionsConfirmed:true,availabilityConfirmed:true,deliveryConfirmed:true,deliveryNote:'Synthetic reviewed freight destination',taxTreatment:'EXCLUDED'},lineCosts:[{configurationHash:hash(safeLines(quote.data.lines)[0]),components:{material_cost:'100',decoration_run_cost:'0',setup:'0',prepress:'0',outsourced_labor:'0',packaging:'0',allocated_freight:'200',other_direct_cost:'0'}}]};
  await expect(sales('cost_quote',{...input,sellTotal:'999'})).rejects.toThrow('CORPORATE_FREIGHT_OVERRIDE_NOT_ALLOWED');
  const costed=await sales('cost_quote',input);expect(costed.data.total).toBe('366.67');expect(costed.status).toBe('APPROVAL_REQUIRED');await expect(sales('issue_quote',{id:quote.id,key:randomUUID()})).rejects.toThrow('QUOTE_NOT_READY');
  await sales('approve_margin',{id:quote.id,reason:'SYNTHETIC explicit approval of freight-diluted gross margin'});
  const issued=await sales('issue_quote',{id:quote.id,key:randomUUID()});expect(issued.store_id).toBe(f.store.id);expect(issued.data.terms).toBe('PREPAID');expect(JSON.stringify(publicQuote(issued))).not.toMatch(/landedCost|margin|costReference|components|freightSell/);
  const order=await transaction(f.buyer,tx=>handleSales(tx,f.buyer,'accept_quote',{id:issued.id,key:randomUUID(),termsAccepted:true})) as Row;
  expect(order.status).toBe('AWAITING_PAYMENT');const stored=await transaction(owner,tx=>get(tx,owner,'orders',order.id));expect(stored.store_id).toBe(f.store.id);expect(stored.data.paymentStatus).toBe('PENDING');expect((stored.data.lines as Input[])[0].storeId).toBe(f.store.id);
 });
 it('revalidates membership at submit and quote acceptance; never spends an allowance or creates payment',async()=>{
  const f=await fixture(),cart=await transaction(f.buyer,tx=>handleCommerce(tx,f.buyer,'create',{lines:[f.line]})) as Row;
  const revision=await transaction(owner,async tx=>{
   const quote=await create(tx,owner,'quotes',{title:'SYNTHETIC issued quote',status:'ISSUED',owner_id:f.buyer.userId,store_id:f.store.id,data:{lines:[f.line],validUntil:new Date(Date.now()+3600000).toISOString()}});
   const revision=await create(tx,owner,'quote_revisions',{title:'SYNTHETIC issued revision',status:'ISSUED',quote_id:quote.id,store_id:f.store.id,owner_id:f.buyer.userId,data:{lines:[f.line],terms:'PREPAID'}});
   await update(tx,owner,'quotes',quote.id,{data:{...quote.data,revisionId:revision.id}});return quote;
  });
  await transaction(owner,tx=>handleStores(tx,owner,'revoke_member',{id:f.membership.id}));
  await expect(transaction(f.buyer,tx=>handleCommerce(tx,f.buyer,'submit_request',{id:cart.id,key:randomUUID()}))).rejects.toThrow('NOT_FOUND');
  await expect(transaction(f.buyer,tx=>handleSales(tx,f.buyer,'accept_quote',{id:revision.id,key:randomUUID(),termsAccepted:true}))).rejects.toThrow('NOT_FOUND');
  const result=await transaction(owner,tx=>tx.query('select id from app.orders where quote_id=$1',[revision.id]));expect(result.rowCount).toBe(0);
 });
 it('serializes authenticated request capacity across concurrent submissions without blocking bulk line selection',async()=>{
  const f=await fixture();await transaction(owner,async tx=>{for(let i=0;i<98;i++)await create(tx,owner,'requests',{title:'SYNTHETIC capacity fixture',owner_id:f.buyer.userId,status:'CLOSED',data:{intakeSource:'AUTHENTICATED_STOREFRONT'}});});
  const carts=[];for(let i=0;i<4;i++)carts.push(await transaction(f.buyer,tx=>handleCommerce(tx,f.buyer,'create',{lines:[f.line]})) as Row);
  const results=await Promise.allSettled(carts.map(cart=>transaction(f.buyer,tx=>handleCommerce(tx,f.buyer,'submit_request',{id:cart.id,key:randomUUID()}))));
  expect(results.filter(result=>result.status==='fulfilled')).toHaveLength(2);expect(results.filter(result=>result.status==='rejected').map(result=>(result as PromiseRejectedResult).reason.code)).toEqual(['REQUEST_RATE_LIMIT','REQUEST_RATE_LIMIT']);
 });
 it('scopes the operator buyer picker under provider auth-table RLS without exposing account credentials or other workspaces',async()=>{
  const f=await fixture(),adminId=randomUUID();await pool().query('insert into "user"(id,name,email)values($1,$2,$3)',[adminId,'SYNTHETIC store administrator',adminId+'@example.test']);await pool().query('insert into memberships(user_id,tenant_id,workspace_id,role)values($1,$2,$3,$4)',[adminId,owner.tenantId,owner.workspaceId,'store_admin']);const db=await pool().connect();try{
   await db.query('begin');await db.query('alter table public."user" enable row level security');await db.query('set local role ts_runtime');
   await db.query("select set_config('ts.tenant',$1,true),set_config('ts.workspace',$2,true),set_config('ts.user',$3,true),set_config('ts.role','store_admin',true)",[owner.tenantId,owner.workspaceId,adminId]);
   const rows=(await db.query('select u.id,u.name,u.email from public.memberships m join public."user" u on u.id=m.user_id where m.role=$1',['customer'])).rows;expect(rows.some(row=>row.id===f.buyer.userId)).toBe(true);
   expect((await db.query('select id from public."user" where id=$1',[otherOwner.userId])).rowCount).toBe(0);
   await db.query("select set_config('ts.role','customer',true),set_config('ts.user',$1,true)",[f.buyer.userId]);expect((await db.query('select id from public."user" where id=$1',[f.outsider.userId])).rowCount).toBe(0);
  }finally{await db.query('rollback');db.release();}
 });
});
