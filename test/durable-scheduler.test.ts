import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {DurableScheduler} from '../src/durable-scheduler.js';
const exec=promisify(execFile);
const actor=(tenantId:string,actorId:string,...permissions:string[])=>({tenantId,actorId,permissions:new Set(permissions)});
const coordinator=actor('alpha','coordinator','schedule.propose','schedule.commit','schedule.approve');
const manager=actor('alpha','manager','schedule.approve');
const beta=actor('beta','other','schedule.commit');
const terms={assetId:'A-104',engineerId:'E-1',start:2000,end:3000};

test('durable approval, restart receipt, revocation and tenant isolation',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'fieldops-'));const path=join(dir,'scheduler.db');
  let s:DurableScheduler|undefined;
  try{
    s=new DurableScheduler(path,()=>true,()=>1000);
    const p=s.propose(coordinator,terms);
    assert.throws(()=>s!.commit(coordinator,p.id,1),/APPROVAL_REQUIRED/);
    assert.throws(()=>s!.approve(coordinator,p.id,1),/APPROVAL_DENIED/);
    assert.throws(()=>s!.commit(beta,p.id,1),/PROPOSAL_UNAVAILABLE/);
    s.approve(manager,p.id,1);s.close();s=undefined;
    s=new DurableScheduler(path,()=>true,()=>1000);
    const receipt=s.commit(coordinator,p.id,1);
    s.close();s=undefined;
    s=new DurableScheduler(path,()=>true,()=>1000);
    assert.deepEqual(s.commit(coordinator,p.id,1),receipt);
    assert.equal(s.count(coordinator),1);assert.equal(s.count(beta),0);
    const q=s.propose(coordinator,{...terms,start:4000,end:5000});
    s.approve(manager,q.id,1);s.revoke(manager,q.id);
    assert.throws(()=>s!.commit(coordinator,q.id,1),/APPROVAL_REQUIRED/);
    assert.equal(s.count(coordinator),1);
  }finally{s?.close();await rm(dir,{recursive:true,force:true});}
});

test('two processes cannot reserve overlapping intervals; retry returns original receipt',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'fieldops-'));const path=join(dir,'scheduler.db');
  let s:DurableScheduler|undefined;
  try{
    s=new DurableScheduler(path,()=>true,()=>1000);
    const p=s.propose(coordinator,terms),q=s.propose(coordinator,{...terms,start:2500,end:3500});
    s.approve(manager,p.id,1);s.approve(manager,q.id,1);
    s.close();s=undefined;
    const commit=async(id:string)=>{
      const result=await exec(process.execPath,['--import','tsx','src/scheduler-worker.ts',path,id],{timeout:15000});
      return JSON.parse(result.stdout) as {status:string;id?:string};
    };
    const [a,b]=await Promise.all([commit(p.id),commit(q.id)]);
    assert.deepEqual([a.status,b.status].sort(),['COMMITTED','SLOT_CONFLICT']);
    const winner=a.status==='COMMITTED'?p:q;
    const replay=await commit(winner.id);
    assert.equal(replay.id,a.id??b.id);
    s=new DurableScheduler(path,()=>true,()=>1000);
    assert.equal(s.count(coordinator),1);
  }finally{s?.close();await rm(dir,{recursive:true,force:true});}
});

test('post-commit process loss: persistent receipt reconciles an unknown outcome',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'fieldops-'));const path=join(dir,'scheduler.db');
  let s:DurableScheduler|undefined;
  try{
    s=new DurableScheduler(path,()=>true,()=>1000);
    const p=s.propose(coordinator,terms);
    s.approve(manager,p.id,1);s.close();s=undefined;
    await assert.rejects(exec(process.execPath,['--import','tsx','src/scheduler-worker.ts',
      path,p.id,'drop-receipt'],{timeout:15000}),
      (e:unknown)=>typeof e==='object'&&e!==null&&'code' in e&&e.code===75);
    s=new DurableScheduler(path,()=>true,()=>1000);
    assert.equal(s.count(coordinator),1);
    const receipt=s.commit(coordinator,p.id,1);
    assert.equal(receipt.proposalId,p.id);
    assert.deepEqual(s.commit(coordinator,p.id,1),receipt);
    assert.equal(s.count(coordinator),1);
  }finally{s?.close();await rm(dir,{recursive:true,force:true});}
});
