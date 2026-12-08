import {fail} from '../../kernel/src';
/** Stop at the actual byte bound, including chunked bodies or a false length. */
export async function boundedText(req:Request,maxBytes:number):Promise<string>{
 const length=req.headers.get('content-length');if(length&&(!/^\d+$/.test(length)||Number(length)>maxBytes))fail('REQUEST_TOO_LARGE',413);
 if(!req.body)fail('INVALID_JSON',400);const reader=req.body.getReader(),chunks:Uint8Array[]=[];let bytes=0;
 try{while(true){const next=await reader.read();if(next.done)break;bytes+=next.value.byteLength;if(bytes>maxBytes){await reader.cancel();fail('REQUEST_TOO_LARGE',413);}chunks.push(next.value);}}
 finally{reader.releaseLock();}
 return Buffer.concat(chunks).toString('utf8');
}
export async function boundedJson(req:Request,maxBytes:number):Promise<unknown>{
 const content=await boundedText(req,maxBytes);try{return JSON.parse(content) as unknown;}catch{fail('INVALID_JSON',400);}
}
