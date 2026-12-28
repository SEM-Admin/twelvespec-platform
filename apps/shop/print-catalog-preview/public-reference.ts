import type {SourceOptionSet,SourceGroup} from './source-options';
const group=(name:string,values:string[]):SourceGroup=>({name,choices:values.map((name,i)=>({id:'ref-'+i,name}))});
const inches=(xs:string[])=>xs.map(v=>v+' in');
const standardSizes=inches(['1.5 × 3.5','1.75 × 3.5','2 × 2','2 × 3.5','2 × 4','2 × 5','2 × 6','2 × 7','2.5 × 2.5','2.5 × 7','2.5 × 8.5','3 × 3','3 × 8.5','3.5 × 3.5','4 × 6']);
const premiumSizes=inches(['1.5 × 3.5','1.75 × 3.5','2 × 2','2 × 3.5','2 × 4','2 × 6','2.125 × 5','3 × 3','3.5 × 3.5','4 × 6']);
const sides=group('Ink coverage',['Full color front','Full color front / one-color back','Full color both sides']);
const holes=group('Drill hole',['1/8 in drill hole','No drill hole']);
const shape=group('Shape',['Rectangle','Square']);
const meta={familyId:'hang-tags',provider:'4OVER_PUBLIC_SPEC' as const,notes:'Public trade product specifications, not a complete authenticated SKU matrix. Strings/fasteners are not included by default; request these in notes.'};
export const publicReferences:SourceOptionSet[]=[
 {...meta,productId:'regular-hang-tags',name:'Standard hang tags',groups:[group('Size',standardSizes),group('Shape',['Square','Rounded corners','Rectangle']),group('Stock',['14 pt C2S','14 pt uncoated','16 pt C2S','18 pt C1S']),group('Corner radius',['1/4 in','1/8 in']),sides,group('Coating',['Front UV only','Matte','Spot UV','UV on color side','No coating','Aqueous']),group('Spot UV sides',['Front','None']),holes,group('Production preference',['4 business days','7 business days'])]},
 {...meta,productId:'silk-hang-tags',name:'Silk laminated hang tags',groups:[group('Size',premiumSizes),shape,group('Stock',['16 pt C2S']),sides,group('Coating',['No coating','Spot UV']),group('Product style',['Regular','Bottle neck']),group('Spot UV sides',['Front','Both sides','Back with full front UV']),group('Lamination',['Silk']),group('Die cut',['Bottle neck']),holes,group('Production preference',['4 business days'])]},
 {...meta,productId:'foil-worx-hang-tags',name:'Foil hang tags',groups:[group('Size',premiumSizes),shape,group('Stock',['16 pt C2S']),group('Ink coverage',['Full color with foil both sides','Full color front and foil front','Full color both sides and foil front','Full color front / one-color back with foil front']),group('Coating',['Spot UV','No coating']),group('Product style',['Regular','Bottle neck']),group('Spot UV sides',['Front','Both sides','Back with full front UV']),group('Lamination',['Silk']),group('Foil color',['Copper','Rose gold','Gold','Black','Blue','Red','Silver']),group('Die cut',['Bottle neck']),holes,group('Production preference',['7 business days'])]},
];
