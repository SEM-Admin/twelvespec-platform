import Workspace from '../components/workspace';
import {connection} from 'next/server';
export default async function Page(){await connection();return <Workspace module="today" commercial={process.env.TWELVESPEC_ENV==='production'}/>}
