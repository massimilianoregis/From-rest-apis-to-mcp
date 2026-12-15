import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startFixture} from '../src/fixture.js';
import {FieldOpsAdapter,ToolFailure} from '../src/adapter.js';
test('real REST: concurrency, isolation, empty and truncated results',async()=>{
  const f=await startFixture();
  try{
    const a=new FieldOpsAdapter(f.origin);
    const [alpha,beta]=await Promise.all([a.listActiveTickets('A-104','lab-alpha'),a.listActiveTickets('A-104','lab-beta')]);
    assert.deepEqual(alpha.tickets.map(t=>t.ticketId),['T-1','T-2']);
    assert.deepEqual(beta.tickets.map(t=>t.ticketId),['T-B1']);
    await assert.rejects(a.listActiveTickets('A-999','lab-alpha'),{message:'ASSET_UNAVAILABLE'});
    assert.deepEqual(await a.listActiveTickets('A-105','lab-alpha'),{assetId:'A-105',tickets:[],complete:true});
    const truncated=await a.listActiveTickets('A-106','lab-alpha');
    assert.equal(truncated.tickets.length,50);assert.equal(truncated.complete,false);
    assert.equal(Object.hasOwn(alpha.tickets[0],'tenant'),false);
  }finally{await f.close();}
});
const json=(body:unknown)=>new Response(JSON.stringify(body),{headers:{'content-type':'application/json'}});
test('upstream failure and malformed evidence',async()=>{
  const a=new FieldOpsAdapter('http://127.0.0.1',async()=>{throw Error('offline');});
  await assert.rejects(a.listActiveTickets('A-104','lab-alpha'),{message:'SERVICE_UNAVAILABLE'});
  for(const tickets of [[{assetId:'A-104',ticketId:'T',status:'CLOSED'}],
    [{assetId:'A-999',ticketId:'T',status:'OPEN'}],
    [{assetId:'A-104',ticketId:'T',status:'OPEN'},{assetId:'A-104',ticketId:'T',status:'OPEN'}]]){
    const b=new FieldOpsAdapter('http://127.0.0.1',async()=>json({assetId:'A-104',complete:true,tickets}));
    await assert.rejects(b.listActiveTickets('A-104','lab-alpha'),{message:'INTEGRATION_FAILURE'});
  }
});
test('composite distinguishes optional outage from denial',async()=>{
  const a=new FieldOpsAdapter('http://127.0.0.1',async url=>{
    if(String(url).includes('/tickets')) return new Response('',{status:503});
    return json({assetId:'A-104',label:'Asset'});
  });
  const result=await a.inspectAsset('A-104','lab-alpha');
  assert.deepEqual(result.activeTickets,{state:'unavailable',code:'SERVICE_UNAVAILABLE'});
  const b=new FieldOpsAdapter('http://127.0.0.1',async url=>String(url).includes('/tickets')?
    new Response('',{status:403}):json({assetId:'A-104',label:'Asset'}));
  await assert.rejects(b.inspectAsset('A-104','lab-alpha'),(e:unknown)=>e instanceof ToolFailure&&e.code==='ASSET_UNAVAILABLE');
});
