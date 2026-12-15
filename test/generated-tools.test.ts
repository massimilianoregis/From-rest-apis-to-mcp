import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Client,InMemoryTransport} from '@modelcontextprotocol/client';
import {McpServer} from '@modelcontextprotocol/server';
import {startFixture} from '../src/fixture.js';
import {FieldOpsAdapter} from '../src/adapter.js';
import {generateTools,registerGenerated} from '../src/openapi-tools.js';
import {AssetOutput,Output} from '../src/contracts.js';
const document=()=>readFile('openapi/fieldops.json','utf8').then(s=>JSON.parse(s));

test('OpenAPI JSON generates callable MCP definitions; changes fail closed',async()=>{
  const doc=await document();
  const added=structuredClone(doc);
  added.paths['/admin']={post:{operationId:'adminWrite'}};
  assert.equal(generateTools(added).length,2);
  const drift=structuredClone(doc);
  drift.paths['/assets/{assetId}/tickets'].get.parameters[1].schema.enum=['all'];
  assert.throws(()=>generateTools(drift));
  const ref=structuredClone(doc);
  ref.paths['/assets/{assetId}'].get.parameters=[{$ref:'#/components/parameters/Asset'}];
  assert.throws(()=>generateTools(ref));
  const missing=structuredClone(doc);delete missing.paths['/assets/{assetId}'];
  assert.throws(()=>generateTools(missing));
  const fixture=await startFixture();
  const server=new McpServer({name:'generated',version:'1'});
  registerGenerated(server,doc,new FieldOpsAdapter(fixture.origin),'lab-alpha');
  const client=new Client({name:'test',version:'1'});
  const [ct,st]=InMemoryTransport.createLinkedPair();
  try{
    await server.connect(st);await client.connect(ct);
    const {tools}=await client.listTools();
    assert.deepEqual(tools.map(t=>t.name).sort(),['get_asset_summary','list_active_asset_tickets']);
    const call=(name:string,assetId:string)=>client.callTool({name,arguments:{assetId}});
    const asset=await call('get_asset_summary','A-104');
    assert.equal(AssetOutput.parse(asset.structuredContent).label,'Refrigeration unit');
    const tickets=await call('list_active_asset_tickets','A-104');
    assert.equal(Output.parse(tickets.structuredContent).tickets.length,2);
    assert.equal((await call('get_asset_summary','A-999')).isError,true);
    const malformed=await client.callTool({name:'get_asset_summary',arguments:{assetId:'A-104',tenant:'beta'}});
    assert.equal(malformed.isError,true);
  }finally{await client.close();await server.close();await fixture.close();}
});
