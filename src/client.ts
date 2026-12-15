import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
import assert from 'node:assert/strict';
import {Output} from './contracts.js';

export async function verifyRead(origin='http://127.0.0.1:4101',token='lab-alpha'){
  const transport=new StdioClientTransport({command:process.execPath,
    args:['--import','tsx','src/server.ts'],
    env:{FIELDOPS_LAB_TOKEN:token,FIELDOPS_ORIGIN:origin,FIELDOPS_CATALOG:'read'}});
  const client=new Client({name:'fieldops-test',version:'0.1.0'});
  try{
    await client.connect(transport);
    const {tools}=await client.listTools();
    assert.deepEqual(tools.map(t=>t.name),['list_active_asset_tickets']);
    const call=(assetId:string)=>client.callTool({name:'list_active_asset_tickets',arguments:{assetId}});
    const result=await call('A-104');
    assert.notEqual(result.isError,true);
    const actual=Output.parse(result.structuredContent);
    assert.deepEqual(actual.tickets,token==='lab-alpha'?
      [{ticketId:'T-1',status:'OPEN'},{ticketId:'T-2',status:'ASSIGNED'}]:
      [{ticketId:'T-B1',status:'OPEN'}]);
    assert.equal(actual.complete,true);
    const denied=await call(token==='lab-alpha'?'A-999':'A-105');
    assert.equal(denied.isError,true);
  }finally{await client.close();}
}
if(process.argv[1]?.endsWith('/client.ts')||process.argv[1]?.endsWith('\\client.ts')){
  await verifyRead();console.log('Read and isolation smoke assertions passed');
}
