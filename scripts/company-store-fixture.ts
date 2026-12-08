import {randomUUID} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
import sharp from 'sharp';
import {loadEnv} from './env';
import {pool,transaction,create,type Actor,type Input,type Row} from '../packages/kernel/src';
import {handleStores} from '../packages/stores/src';
import {handleCatalog} from '../packages/catalog/src';
import {saveCatalogImage} from '../packages/catalog/src/media';
/** Synthetic browser fixture only; never use this command with a remote database. */
async function main(){loadEnv();if(!['localhost','127.0.0.1'].includes(new URL(process.env.DATABASE_URL!).hostname))throw Error('SYNTHETIC_FIXTURE_REQUIRES_LOCAL_DATABASE');
 const people=(await pool().query('select u.id,u.email,m.* from "user" u join memberships m on m.user_id=u.id')).rows;
 const ownerRow=people.find(row=>row.email==='owner@demo.twelvespec.test'),buyer=people.find(row=>row.email==='customer@demo.twelvespec.test');if(!ownerRow||!buyer)throw Error('SEED_REQUIRED');
 const actor:Actor={userId:ownerRow.user_id,tenantId:ownerRow.tenant_id,workspaceId:ownerRow.workspace_id,role:'owner'},slug='example-team-'+randomUUID().slice(0,8);
 const result=await transaction(actor,async tx=>{
  let store=await handleStores(tx,actor,'create_store',{name:'SYNTHETIC Northwind Team',type:'CORPORATE_ON_GOING',approvalRequired:false}) as Row;
  store=await handleStores(tx,actor,'configure_storefront',{id:store.id,expectedRevision:store.revision,slug,description:'Synthetic apparel collection for browser acceptance. No real products, customer data or purchasing.',color:'#233b30',headline:'Made for the people behind your work.'}) as Row;
  // Mark fixture identity explicitly; all authorized product images below are generated test art.
  await tx.query("update app.stores set data=data||'{\"synthetic\":true}'::jsonb where id=$1",[store.id]);
  await handleStores(tx,actor,'add_member',{storeId:store.id,userId:buyer.user_id,name:'SYNTHETIC invited member'});
  const products=[];
  for(const [index,department]of ['Men','Women'].entries()){
   const product=await create(tx,actor,'products',{title:`SYNTHETIC ${department} Performance Polo`,data:{visibility:'STORE_ONLY',sku:`SYN-COMPANY-${index}`,category:'APPAREL',brand:'Example Apparel',description:'Generated demonstration product. Synthetic performance fabric specification.',minimumQuantity:1,methods:['none','embroidery'],locations:['left_chest'],licenseApproved:true,synthetic:true}});
   const variants=[];for(const color of ['Navy','Forest'])for(const size of ['S','M','L','XL'])variants.push(await create(tx,actor,'variants',{title:`${color} / ${size}`,status:'ACTIVE',product_id:product.id,data:{sku:`SYN-${index}-${color}-${size}`,color,size,hex:color==='Navy'?'#123456':'#233b30'}}));
   const svg=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="#f3f2e8"/><path d="M275 120l70-30q55 30 110 0l70 30 95 90-75 70-35-30 15 265H275l15-265-35 30-75-70z" fill="#233b30"/><text x="400" y="350" text-anchor="middle" font-family="sans-serif" font-size="22" fill="white">SYNTHETIC FIXTURE</text></svg>`);
   const bytes=await sharp(svg).png().toBuffer(),image=await saveCatalogImage(tx,actor,{productId:product.id,content:'data:image/png;base64,'+bytes.toString('base64'),fileName:'Generated synthetic fixture.png',rightsConfirmed:true});
   await handleCatalog(tx,actor,'update',{id:product.id,data:{image:image.imagePath}});
   const preview=await handleCatalog(tx,actor,'publish',{ids:[product.id]}) as Input;
   await handleCatalog(tx,actor,'publish',{ids:[product.id],dryRun:false,previewHash:preview.previewHash,approvalReason:'Generated synthetic image; fictitious product and variants for local browser test.',idempotencyKey:randomUUID()});
   await handleStores(tx,actor,'assign_product',{storeId:store.id,productId:product.id,department});products.push({id:product.id,title:product.title,variantIds:variants.map(variant=>variant.id)});
  }
  await handleStores(tx,actor,'approve',{id:store.id});return{slug,storeId:store.id,products,synthetic:true};
 });
 mkdirSync('.local',{recursive:true});writeFileSync('.local/company-store-fixture.json',JSON.stringify(result,null,2)+'\n',{mode:0o600});console.log(JSON.stringify({slug:result.slug,products:result.products.length,synthetic:true}));await pool().end();
}
main().catch(error=>{console.error(error instanceof Error?error.message:'FIXTURE_FAILED');process.exitCode=1;});
