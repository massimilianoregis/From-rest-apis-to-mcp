import {startFixture} from './fixture.js';
import {verifyRead} from './client.js';
import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
import assert from 'node:assert/strict';
import {AssetOutput,InspectionOutput,Output} from './contracts.js';

async function verifyExpanded(origin:string,token:string){
  const transport=new StdioClientTransport({command:process.execPath,
    args:['--import','tsx','src/server.ts'],
    env:{FIELDOPS_LAB_TOKEN:token,FIELDOPS_ORIGIN:origin,FIELDOPS_CATALOG:'expanded'}});
  const client=new Client({name:'fieldops-expanded-test',version:'0.1.0'});
  try{
    await client.connect(transport);
    const {tools}=await client.listTools();
    assert.deepEqual(tools.map(t=>t.name).sort(),
      ['get_asset_summary','inspect_asset_status','list_active_asset_tickets']);
    const call=(name:string,assetId:string)=>client.callTool({name,arguments:{assetId}});
    const summary=await call('get_asset_summary','A-104');
    assert.notEqual(summary.isError,true);
    const asset=AssetOutput.parse(summary.structuredContent);
    assert.equal(asset.label,token==='lab-alpha'?'Refrigeration unit':'Beta equipment');
    const inspection=await call('inspect_asset_status','A-104');
    assert.notEqual(inspection.isError,true);
    const actual=InspectionOutput.parse(inspection.structuredContent);
    assert.deepEqual(actual.asset,asset);
    assert.equal(actual.activeTickets.state,'available');
    if(actual.activeTickets.state==='available'){
      assert.deepEqual(actual.activeTickets.value.tickets.map(t=>t.ticketId),
        token==='lab-alpha'?['T-1','T-2']:['T-B1']);
    }
    const foreign=token==='lab-alpha'?'A-999':'A-105';
    assert.equal((await call('get_asset_summary',foreign)).isError,true);
    assert.equal((await call('inspect_asset_status',foreign)).isError,true);
    if(token==='lab-alpha'){
      const empty=await call('list_active_asset_tickets','A-105');
      assert.notEqual(empty.isError,true);
      assert.deepEqual(Output.parse(empty.structuredContent),
        {assetId:'A-105',tickets:[],complete:true});
      const truncated=await call('list_active_asset_tickets','A-106');
      assert.notEqual(truncated.isError,true);
      const data=Output.parse(truncated.structuredContent);
      assert.equal(data.tickets.length,50);
      assert.equal(data.complete,false);
    }
  }finally{await client.close();}
}
const f=await startFixture();
try{
  await verifyRead(f.origin,'lab-alpha');
  await verifyRead(f.origin,'lab-beta');
  await verifyExpanded(f.origin,'lab-alpha');
  await verifyExpanded(f.origin,'lab-beta');
  console.log('Both tenant MCP smoke tests passed (read and expanded catalogs)');
}finally{await f.close();}
