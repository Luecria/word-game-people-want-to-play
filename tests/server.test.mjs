import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { Writable } from 'node:stream';
import { syncBuiltinESMExports } from 'node:module';

test('unchanged server serves the actual game and JS with correct MIME types, rejects malformed and missing paths', async () => {
  // Capture its real request handler without binding a socket in restricted VMs.
  const original=http.createServer;
  let handler,address;
  http.createServer=callback=>{handler=callback;return {listen(port,host){address={port,host};}};};
  syncBuiltinESMExports();
  try {await import('../serve.ts?handler-verification=1');}
  finally {http.createServer=original;syncBuiltinESMExports();}
  assert.deepEqual(address,{port:8080,host:'127.0.0.1'});
  async function request(url){
    const chunks=[];let status,headers;
    const response=new Writable({write(chunk,encoding,callback){chunks.push(Buffer.from(chunk));callback();}});
    response.writeHead=(code,values)=>{status=code;headers=values;return response;};
    const finished=new Promise((resolve,reject)=>{response.on('finish',resolve);response.on('error',reject);});
    handler({url},response);await finished;
    return {status,headers,body:Buffer.concat(chunks).toString()};
  }
  const index=await request('/');assert.equal(index.status,200);assert.match(index.headers['content-type'],/text\/html/);assert.match(index.body,/<title>Word Cascade<\/title>/);
  const js=await request('/src/main.js');assert.equal(js.status,200);assert.match(js.headers['content-type'],/javascript/);assert.match(js.body,/stageShot/);
  assert.equal((await request('/missing-file')).status,404);
  assert.equal((await request('/%zz')).status,400);
});
