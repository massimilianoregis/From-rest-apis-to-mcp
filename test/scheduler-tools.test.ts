import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Client,InMemoryTransport} from '@modelcontextprotocol/client';
import {McpServer} from '@modelcontextprotocol/server';
import {DurableScheduler} from '../src/durable-scheduler.js';
import {registerSchedulerTools} from '../src/scheduler-tools.js';

test('MCP writes require independent approval and recover original receipt',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'fieldops-tools-'));
  const scheduler=new DurableScheduler(join(dir,'scheduler.db'),()=>true,()=>1000);
  const actor={tenantId:'alpha',actorId:'coordinator',permissions:new Set(['schedule.propose','schedule.commit'])};
  const manager={tenantId:'alpha',actorId:'manager',permissions:new Set(['schedule.approve'])};
  const foreign={...actor,tenantId:'beta'};
  const connections:{client:Client;server:McpServer}[]=[];
  const connect=async(p:typeof actor)=>{
    const server=new McpServer({name:'scheduler',version:'1'});
    registerSchedulerTools(server,scheduler,p);
    const client=new Client({name:'test',version:'1'});
    connections.push({client,server});
    const [ct,st]=InMemoryTransport.createLinkedPair();
    await server.connect(st);await client.connect(ct);return client;
  };
  try{
    const c=await connect(actor),b=await connect(foreign);
    assert.deepEqual((await c.listTools()).tools.map(t=>t.name).sort(),
      ['commit_maintenance_visit','propose_maintenance_visit']);
    const proposed=await c.callTool({name:'propose_maintenance_visit',arguments:{
      assetId:'A-104',engineerId:'E-1',start:2000,end:3000}});
    assert.notEqual(proposed.isError,true);
    const p=proposed.structuredContent as {proposalId:string;revision:number;status:string};
    assert.equal(p.status,'PROPOSED');assert.equal(scheduler.count(actor),0);
    const commit=(client:Client,revision=p.revision)=>client.callTool({name:'commit_maintenance_visit',
      arguments:{proposalId:p.proposalId,revision}});
    assert.equal((await commit(c)).isError,true);
    assert.equal((await commit(b)).isError,true);
    assert.equal(scheduler.count(actor),0);
    // Simulates independent, already-authenticated human approval.
    scheduler.approve(manager,p.proposalId,p.revision);
    assert.equal((await commit(c,p.revision+1)).isError,true);
    const receipt=await commit(c);
    assert.notEqual(receipt.isError,true);
    assert.equal((receipt.structuredContent as {status?:string}|undefined)?.status,'COMMITTED');
    assert.deepEqual((await commit(c)).structuredContent,receipt.structuredContent);
    assert.equal(scheduler.count(actor),1);assert.equal(scheduler.count(foreign),0);
  }finally{
    await Promise.allSettled(connections.map(async({client,server})=>{await client.close();await server.close();}));
    scheduler.close();await rm(dir,{recursive:true,force:true});
  }
});
