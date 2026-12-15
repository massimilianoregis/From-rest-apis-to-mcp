import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Client,InMemoryTransport} from '@modelcontextprotocol/client';
import {McpServer} from '@modelcontextprotocol/server';

test('legacy connection refreshes live catalog; disabled tool cannot execute',async()=>{
  const server=new McpServer({name:'catalog-evolution',version:'1'});
  let executions=0;
  server.registerTool('base_read',{description:'Always available'},async()=>({content:[{type:'text',text:'ok'}]}));
  const report=server.registerTool('extra_read',{description:'Optional read'},async()=>{
    executions++;return {content:[{type:'text',text:'report'}]};
  });
  const client=new Client({name:'test',version:'1'});
  const [ct,st]=InMemoryTransport.createLinkedPair();
  const names=async()=> (await client.listTools()).tools.map(t=>t.name).sort();
  try{
    await server.connect(st);await client.connect(ct);
    assert.deepEqual(await names(),['base_read','extra_read']);
    await client.callTool({name:'extra_read'});assert.equal(executions,1);
    // Administrative server-side change, not a tool exposed to the caller.
    report.disable();
    assert.deepEqual(await names(),['base_read']);
    let denied=false;
    try{const r=await client.callTool({name:'extra_read'});denied=r.isError===true;}
    catch(e){assert.ok(e instanceof Error);denied=true;}
    assert.equal(denied,true);
    assert.equal(executions,1);
    report.enable();
    assert.deepEqual(await names(),['base_read','extra_read']);
    await client.callTool({name:'extra_read'});assert.equal(executions,2);
    report.remove();
    assert.deepEqual(await names(),['base_read']);
  }finally{await client.close();await server.close();}
});
