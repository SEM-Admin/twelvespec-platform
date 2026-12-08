import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import sharp from 'sharp';
import {authorize,event,fail,get,hash,text,type Actor,type Input,type Row,type Tx} from '../../kernel/src';
import {ASSET_STORAGE,createStoredAsset,readStoredAssetBytes} from '../../kernel/src/asset-bytes';

const folder=(a:Actor)=>resolve(process.env.TWELVESPEC_ROOT??process.cwd(),'.local','catalog-media',a.tenantId,a.workspaceId);
export async function saveCatalogImage(tx:Tx,a:Actor,input:Input){
 const product=await get(tx,a,'products',input.productId);
 if(product.status==='ARCHIVED')fail('ARCHIVED_PRODUCT_READ_ONLY');
 let variantId:string|undefined;if(input.variantId){const variant=await get(tx,a,'variants',input.variantId);if(variant.product_id!==product.id)fail('VARIANT_PRODUCT_MISMATCH');variantId=variant.id;}
 const {bytes,derivative,mimeType}=await prepareCatalogRaster(input);
 const title=text(input.fileName??'Reviewed catalog photo',200),rights={rightsConfirmedBy:a.userId,rightsConfirmedAt:new Date().toISOString(),synthetic:product.data.synthetic===true};
 const original=await createStoredAsset(tx,a,{title,status:'PRIVATE_ORIGINAL',product_id:product.id,...(variantId?{variant_id:variantId}:{}),data:{kind:'CATALOG_ORIGINAL',mimeType,private:true,...rights}},bytes);
 const asset=await createStoredAsset(tx,a,{title,status:'PRIVATE_DRAFT',product_id:product.id,...(variantId?{variant_id:variantId}:{}),original_asset_id:original.id,data:{kind:'CATALOG_DERIVATIVE',mimeType:'image/webp',originalMetadataRemoved:true,...rights}},derivative);
 await event(tx,a,'catalog.image_staged',asset.id,{productId:product.id,publicationStatus:'PRIVATE_DRAFT'});
 return {id:asset.id,imagePath:`/api/catalog/images/${asset.id}`,publicationStatus:'PRIVATE_DRAFT'};
}

/** Shared bounded raster preparation; domain callers must bind and authorize its assets. */
export async function prepareCatalogRaster(input:Input){
 if(input.rightsConfirmed!==true)fail('CATALOG_IMAGE_RIGHTS_REVIEW_REQUIRED',400);
 if(typeof input.content!=='string'||input.content.length>7*1024*1024||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(input.content))fail('CATALOG_IMAGE_INVALID',400);
 const bytes=Buffer.from(input.content.slice(input.content.indexOf(',')+1),'base64');
 if(!bytes.length||bytes.length>5*1024*1024)fail('CATALOG_IMAGE_TOO_LARGE',400);
 let derivative:Buffer;
 try{
  const image=sharp(bytes,{limitInputPixels:40000000,animated:false}),metadata=await image.metadata();
  if(!['png','jpeg','webp'].includes(String(metadata.format))||(metadata.pages??1)>1||input.content.slice(5,input.content.indexOf(';'))!==`image/${metadata.format}`)fail('CATALOG_IMAGE_FORMAT_UNSUPPORTED',400);
  derivative=await image.rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).webp({quality:90}).toBuffer();
 }catch{return fail('CATALOG_IMAGE_INVALID',400);}
 return {bytes,derivative,mimeType:input.content.slice(5,input.content.indexOf(';'))};
}

export async function readCatalogImage(tx:Tx,a:Actor,id:string){
 const asset=(await tx.query('select id,product_id,data from app.assets where tenant_id=$1 and workspace_id=$2 and id=$3',[a.tenantId,a.workspaceId,text(id)])).rows[0] as Row|undefined;if(!asset)fail('NOT_FOUND',404);
 if(asset.data.kind!=='CATALOG_DERIVATIVE'||!asset.product_id)fail('NOT_FOUND',404);
 const product=await get(tx,a,'products',asset.product_id);
 if(a.role!=='customer')authorize(a,'catalog','read');
 else{
 if(product.status!=='PUBLISHED')fail('NOT_FOUND',404);
 const snapshot=product.data.publicSnapshot as Input|undefined,path=`/api/catalog/images/${asset.id}`;
 const wrapped=snapshot?.product&&typeof snapshot.product==='object'?snapshot.product as Input:snapshot??{};
 const variants=Array.isArray(snapshot?.variants)?snapshot.variants as Row[]:[];
 if(wrapped.image!==path&&!variants.some(v=>((v.data&&typeof v.data==='object'?v.data:v) as Input).image===path))fail('NOT_FOUND',404);
 }
 if(asset.data.storage===ASSET_STORAGE)return {bytes:await readStoredAssetBytes(tx,a,asset.id),mimeType:'image/webp'};
 const digest=String(asset.data.contentHash);if(!/^[a-f0-9]{64}$/.test(digest))fail('NOT_FOUND',404);
 let bytes:Buffer;try{bytes=readFileSync(resolve(folder(a),digest+'.webp'));}catch{return fail('CATALOG_IMAGE_STORAGE_UNAVAILABLE',503);}
 if(hash(bytes.toString('base64'))!==digest)fail('ASSET_INTEGRITY_FAILED',503);
 return {bytes,mimeType:'image/webp'};
}
