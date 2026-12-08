import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const directory=resolve('.local/commercial-contact');
const manifest=JSON.parse(readFileSync(resolve(directory,'manifest.json'),'utf8'));
if(createHash('sha256').update(readFileSync(resolve(directory,'worker.mjs'))).digest('hex')!==manifest.worker.sha256)throw Error('CONTACT_BUILD_INTEGRITY_FAILED');
const {default:worker}=await import(pathToFileURL(resolve(directory,'worker.mjs')).href);
const metadata=JSON.parse(readFileSync(resolve(directory,'worker-metadata.json'),'utf8'));
const env=Object.fromEntries(metadata.bindings.map(binding=>[binding.name,binding.text]));
const port=Number(process.env.CONTACT_PREVIEW_PORT??3002);
const server=createServer(async(req,res)=>{try{
 const request=new Request(new URL(req.url,manifest.canonicalOrigin),{method:req.method,headers:req.headers});
 const response=await worker.fetch(request,env);res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
}catch{res.writeHead(503);res.end('Preview unavailable');}});
server.listen(port,'0.0.0.0',()=>console.log(`Contact-only candidate listening on ${port}`));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));
