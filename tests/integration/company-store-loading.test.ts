import {randomUUID} from 'node:crypto';
import {beforeAll,expect,it} from 'vitest';
import sharp from 'sharp';
import {actors} from '../helpers';
import {create,get,transaction,type Actor,type Input,type Row} from '../../packages/kernel/src';
import {readStoredAssetBytes} from '../../packages/kernel/src/asset-bytes';
import {handleCatalog,publicProduct} from '../../packages/catalog/src';
import {handleStores} from '../../packages/stores/src';
import {readStoreLogo} from '../../packages/stores/src/media';
import {privateCompanyStore} from '../../packages/stores/src/corporate';
import {handleCreative} from '../../packages/creative/src';
let owner:Actor,customer:Actor,otherOwner:Actor;
beforeAll(async()=>({owner,customer,otherOwner}=await actors()));
const content=async()=>`data:image/png;base64,${(await sharp({create:{width:12,height:12,channels:4,background:'#ff3f1a'}}).png().toBuffer()).toString('base64')}`;
const catalog=(action:string,input:Input)=>transaction(owner,tx=>handleCatalog(tx,owner,action,input));
async function storeFixture(){return transaction(owner,tx=>create(tx,owner,'stores',{title:'SYNTHETIC private collection',status:'ACTIVE',data:{slug:'media-'+randomUUID(),visibility:'PRIVATE',synthetic:true}}));}

it('imports exact variant and quantity-break evidence privately, without invented publication facts or active prices',async()=>{
 const externalId=randomUUID(),header='supplier,externalId,title,brand,color,size,variantSku,unitCost,msrp,currency,inventory,quantityBreak,minimumQuantity\n';
 const file=header+`Authorized example,${externalId},SYNTHETIC polo,Example,Navy,M,PM,20.25,55,USD,42,1,12\nAuthorized example,${externalId},SYNTHETIC polo,Example,Navy,L,PL,21.25,55,USD,18,1,12\nAuthorized example,${externalId},SYNTHETIC polo,Example,Navy,L,PL,19.25,55,USD,18,48,12`;
 const staged=await catalog('stage_source_file',{format:'CSV',content:file}) as Input;expect(staged.created).toBe(1);expect(staged.autoPublished).toBe(0);
 const repeat=await catalog('stage_source_file',{format:'CSV',content:file}) as Input;expect(repeat).toEqual(staged);
 const library=await catalog('source_library',{search:externalId}) as {items:Row[]};expect(library.items).toHaveLength(1);const product=await catalog('create_from_source',{id:library.items[0].id}) as Row;
 const loaded=await catalog('read_product',{id:product.id}) as {product:Row;variants:Row[];issues:string[]};expect(loaded.variants).toHaveLength(2);expect(loaded.variants.every(v=>v.status==='DRAFT'&&v.data.hex===null)).toBe(true);expect(loaded.issues).toContain('MOQ_REQUIRED');
 const offers=await transaction(owner,tx=>tx.query('select status,data from app.supplier_offers where product_id=$1',[product.id]));expect(offers.rows[0].status).toBe('DRAFT');expect(offers.rows[0].data.commercialEvidence.rows).toHaveLength(3);expect(offers.rows[0].data.commercialEvidence.rows[0].unitCost).toBe('20.25');expect(offers.rows[0].data.pricingUse).toBe('OPERATOR_REVIEW_ONLY');
 expect(JSON.stringify(publicProduct(product,loaded.variants))).not.toMatch(/"(?:unitCost|commercialEvidence)"\s*:/);
 await expect(transaction(customer,tx=>handleCatalog(tx,customer,'source_library',{}))).rejects.toThrow('PERMISSION_DENIED');
 await expect(transaction(otherOwner,tx=>get(tx,otherOwner,'products',product.id))).rejects.toThrow('NOT_FOUND');
});
it('rejects conflicting product rows and malformed commercial evidence atomically',async()=>{
 const id=randomUUID();await expect(catalog('stage_source_file',{format:'CSV',content:`supplier,externalId,title,unitCost\nExample,${id},First,2\nExample,${id},Different,3`})).rejects.toThrow('SOURCE_PRODUCT_ROWS_CONFLICT');
 await expect(catalog('stage_source_file',{format:'CSV',content:`supplier,externalId,title,unitCost\nExample,${id},First,NaN`})).rejects.toThrow('SOURCE_PRICE_INVALID');
});
it('serves only a selected sanitized company logo to eligible buyers and revokes it immediately',async()=>{
 const store=await storeFixture(),input={storeId:store.id,expectedRevision:store.revision,content:await content(),fileName:'synthetic-logo.png',rightsConfirmed:true};
 await expect(transaction(customer,tx=>handleStores(tx,customer,'save_logo',input))).rejects.toThrow('PERMISSION_DENIED');
 await expect(transaction(otherOwner,tx=>handleStores(tx,otherOwner,'save_logo',input))).rejects.toThrow('NOT_FOUND');
 await transaction(owner,tx=>handleStores(tx,owner,'save_logo',input));
 await expect(transaction(customer,tx=>readStoreLogo(tx,customer,store.id))).rejects.toThrow('NOT_FOUND');
 const member=await transaction(owner,tx=>handleStores(tx,owner,'add_member',{storeId:store.id,userId:customer.userId})) as Row;
 const read=await transaction(customer,tx=>readStoreLogo(tx,customer,store.id));expect((await sharp(read.bytes).metadata()).format).toBe('webp');
 const view=await transaction(customer,tx=>privateCompanyStore(tx,customer,store.data.slug));expect(view.store.logoUrl).toContain(store.id);
 const original=await transaction(owner,tx=>tx.query("select id from app.assets where store_id=$1 and data->>'kind'='CATALOG_ORIGINAL'",[store.id]));
 await expect(transaction(customer,tx=>readStoredAssetBytes(tx,customer,original.rows[0].id))).rejects.toThrow('NOT_FOUND');
 const another=await storeFixture();await expect(transaction(owner,tx=>tx.query('update app.stores set logo_asset_id=(select logo_asset_id from app.stores where id=$1) where id=$2',[store.id,another.id]))).rejects.toMatchObject({code:'23503'});
 await expect(transaction(owner,tx=>tx.query('update app.assets set store_id=$1 where id=$2',[another.id,original.rows[0].id]))).rejects.toThrow('IMMUTABLE_ASSET_BYTES');
 await transaction(owner,tx=>handleStores(tx,owner,'revoke_member',{id:member.id}));await expect(transaction(customer,tx=>readStoreLogo(tx,customer,store.id))).rejects.toThrow('NOT_FOUND');
});
it('binds uploaded private artwork to the company without exposing originals to its buyers',async()=>{
 const store=await storeFixture(),encoded=(await content()).split(',')[1],input={storeId:store.id,fileName:'synthetic-artwork.png',mimeType:'image/png',base64:encoded,rightsConfirmed:true};
 const result=await transaction(owner,tx=>handleCreative(tx,owner,'upload_asset',input)) as {id:string};const asset=await transaction(owner,async tx=>(await tx.query('select store_id,status from app.assets where id=$1',[result.id])).rows[0]);expect(asset.store_id).toBe(store.id);expect(asset.status).toBe('QUARANTINED');
 await transaction(owner,tx=>handleStores(tx,owner,'add_member',{storeId:store.id,userId:customer.userId}));await expect(transaction(customer,tx=>readStoredAssetBytes(tx,customer,result.id))).rejects.toThrow('NOT_FOUND');
 await expect(transaction(customer,tx=>handleCreative(tx,customer,'upload_asset',input))).rejects.toThrow('STORE_ADMIN_REQUIRED');
});
