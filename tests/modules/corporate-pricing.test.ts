import {it,expect} from 'vitest';
import {reviewedCostWorksheet} from '../../packages/sales/src/manual-costing';
import {hash} from '../../packages/kernel/src';
const line={productId:'product',variantId:'variant',quantity:10,method:'embroidery',location:'left_chest'};
function worksheet(storeId?:string){const selection={...line,...(storeId?{storeId}:{})};return reviewedCostWorksheet({currency:'USD',targetMargin:'0.40',costReference:'Synthetic reviewed quantity/stitch/location supplier contract',observedAt:new Date().toISOString(),validUntil:new Date(Date.now()+3600000).toISOString(),commercialReview:{productOptionsConfirmed:true,availabilityConfirmed:true,deliveryConfirmed:true,deliveryNote:'Synthetic reviewed delivery',taxTreatment:'EXCLUDED'},lineCosts:[{configurationHash:hash(selection),components:{material_cost:'100',decoration_run_cost:'20',setup:'10',prepress:'0',outsourced_labor:'0',packaging:'0',allocated_freight:'12',other_direct_cost:'0'}}]},[selection]);}
it('applies the 40% target to goods/decoration/setup and passes freight through without markup for new corporate quotes',()=>{
 const result=worksheet('store');expect(result.costs[0]).toMatchObject({landedCost:'142.00',sellTotal:'228.67',freightSell:'12.00',pricingRule:'CORPORATE_FREIGHT_PASS_THROUGH_V1'});expect(result.commercialAssumptions).toMatchObject({freightTreatment:'PASS_THROUGH_V1',taxTreatment:'EXCLUDED'});
});
it('preserves the existing worksheet calculation for unscoped quotes',()=>{
 const result=worksheet();expect(result.costs[0].sellTotal).toBe('236.67');expect(result.commercialAssumptions).not.toHaveProperty('freightTreatment');
});
