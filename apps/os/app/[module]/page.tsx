import Workspace from '../../components/workspace';
import {connection} from 'next/server';
export default async function Page({params}:{params:Promise<{module:string}>}){await connection();const {module}=await params;return <Workspace module={module} commercial={process.env.TWELVESPEC_ENV==='production'}/>}
