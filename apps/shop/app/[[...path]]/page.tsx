import Storefront from '../../components/storefront';
import {notFound,redirect} from 'next/navigation';
import {publishedWebsite} from '../website-data';
import ContactLanding from '../../components/contact-landing';
import JoinStore from '../../components/join-store';
import RecoverAccount from '../../components/recover-account';
import {storefrontMode,publicContact} from '../../../../packages/server/src/commercial-release';
type Props={params:Promise<{path?:string[]}>;searchParams:Promise<Record<string,string|string[]|undefined>>};
const websitePath=(path:string[])=>path[0]==='stores'&&path[1]?{path:'/'+path.slice(2).join('/'),storeId:path[1]}:{path:'/'+path.join('/')};
export async function generateMetadata({params}:Props){if(storefrontMode()==='contact-only')return{title:'TwelveSpec — Print, apparel & merchandise',description:'Tell TwelveSpec about your branded apparel, merchandise or print project and request a reviewed quote.',robots:{index:true,follow:true}};const {path=[]}=await params;if(path.length===1&&path[0]==='recover')return {title:'Account recovery — TwelveSpec',robots:{index:false,follow:false},referrer:'no-referrer' as const};if(path.length===1&&path[0]==='join')return {title:'Your private company invitation — TwelveSpec',robots:{index:false,follow:false},referrer:'no-referrer' as const};const scope=websitePath(path),website=await publishedWebsite(scope.path,scope.storeId);return {title:website?.page?.seo.title??'TwelveSpec — Make it yours',description:website?.page?.seo.description??'Configure your project and request a reviewed quote.',robots:{index:false,follow:false}};}
export default async function Page({params,searchParams}:Props) {
 if(storefrontMode()==='contact-only')return <ContactLanding {...publicContact()}/>;
 const {path=[]}=await params;if(path.length===1&&path[0]==='recover')return <RecoverAccount/>;if(path.length===1&&path[0]==='join')return <JoinStore/>;const scope=websitePath(path),website=await publishedWebsite(scope.path,scope.storeId);
 if(website?.redirectTo)redirect(scope.storeId?`/stores/${scope.storeId}${website.redirectTo}`:website.redirectTo);
 if(path.length===1&&!['products','create','cart','account','bundles','stores','coming-soon','catalog','collections','inquiry'].includes(path[0])&&!website?.page)return <Storefront path={['stores']} companySlug={path[0]} synthetic={storefrontMode()!=='quote-pilot'}/>;
 if(path[0]&&!['products','create','cart','account','bundles','stores','coming-soon','catalog','collections','inquiry'].includes(path[0])&&!website?.page)notFound();
 const query=Object.fromEntries(Object.entries(await searchParams).flatMap(([key,value])=>typeof value==='string'?[[key,value]]:[]));
 return <Storefront path={path} synthetic={storefrontMode()!=='quote-pilot'} initialWebsite={website} catalogQuery={query}/>;
}
