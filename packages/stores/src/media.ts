import {authorize,event,fail,get,number,text,type Actor,type Input,type Tx} from '../../kernel/src';
import {createStoredAsset,readStoredAssetBytes} from '../../kernel/src/asset-bytes';
import {prepareCatalogRaster} from '../../catalog/src/media';
import {lockStorePolicy,requireStoreBuyer} from './corporate';

export async function saveStoreLogo(tx:Tx,a:Actor,input:Input){
 authorize(a,'stores','save_logo');if(a.role==='customer')fail('STORE_ADMIN_REQUIRED',403);
 const store=await get(tx,a,'stores',input.storeId);await lockStorePolicy(tx,a,store.id);
 if(store.status==='ARCHIVED')fail('ARCHIVED_STORE_READ_ONLY');
 const expected=number(input.expectedRevision,1);if(store.revision!==expected)fail('REVISION_CONFLICT');
 const {bytes,derivative,mimeType}=await prepareCatalogRaster(input),title=text(input.fileName??'Approved company logo',200);
 const data={purpose:'COMPANY_STORE_LOGO',rightsConfirmedBy:a.userId,rightsConfirmedAt:new Date().toISOString(),synthetic:store.data.synthetic===true};
 const original=await createStoredAsset(tx,a,{title,status:'PRIVATE_ORIGINAL',store_id:store.id,data:{...data,kind:'CATALOG_ORIGINAL',mimeType,private:true}},bytes);
 const asset=await createStoredAsset(tx,a,{title,status:'PRIVATE_DRAFT',store_id:store.id,original_asset_id:original.id,data:{...data,kind:'CATALOG_DERIVATIVE',mimeType:'image/webp',originalMetadataRemoved:true}},derivative);
 const updated=await tx.query('update app.stores set logo_asset_id=$1,revision=revision+1,updated_at=now() where tenant_id=$2 and workspace_id=$3 and id=$4 and revision=$5 returning id',[asset.id,a.tenantId,a.workspaceId,store.id,expected]);if(!updated.rowCount)fail('REVISION_CONFLICT');
 await event(tx,a,'stores.logo_reviewed',store.id,{assetId:asset.id,originalPrivate:true});return {id:asset.id,logoUrl:`/api/company-store/logo?storeId=${store.id}`};
}
export async function readStoreLogo(tx:Tx,a:Actor,storeId:unknown){
 authorize(a,'stores');const store=await get(tx,a,'stores',storeId);
 if(a.role==='customer')await requireStoreBuyer(tx,a,store.id,a.userId);
 if(!store.logo_asset_id)fail('NOT_FOUND',404);
 const asset=(await tx.query('select id,store_id,data from app.assets where tenant_id=$1 and workspace_id=$2 and id=$3',[a.tenantId,a.workspaceId,store.logo_asset_id])).rows[0];
 if(!asset||asset.store_id!==store.id||asset.data.kind!=='CATALOG_DERIVATIVE'||asset.data.purpose!=='COMPANY_STORE_LOGO')fail('NOT_FOUND',404);
 return {bytes:await readStoredAssetBytes(tx,a,asset.id),mimeType:'image/webp'};
}
