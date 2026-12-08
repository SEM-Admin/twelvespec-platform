import {expect,it} from 'vitest';
import {boundedJson,boundedText} from '../../packages/server/src/bounded-json';
it('cancels an oversized chunked upload even when its declared length is false',async()=>{
 let cancelled=false;const stream=new ReadableStream({start(c){c.enqueue(new Uint8Array(1025));},cancel(){cancelled=true;}});
 const request=new Request('http://localhost/upload',{method:'POST',headers:{'content-length':'1'},body:stream,duplex:'half'} as RequestInit&{duplex:'half'});
 await expect(boundedText(request,1024)).rejects.toThrow('REQUEST_TOO_LARGE');expect(cancelled).toBe(true);
});
it('preserves exact UTF-8 bytes and reports invalid JSON without an internal error',async()=>{
 const input=JSON.stringify({name:'SYNTHETIC café'});expect(await boundedText(new Request('http://localhost/upload',{method:'POST',body:input}),Buffer.byteLength(input))).toBe(input);
 await expect(boundedJson(new Request('http://localhost/upload',{method:'POST',body:'{'}),1024)).rejects.toThrow('INVALID_JSON');
});
