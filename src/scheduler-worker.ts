import {DurableScheduler} from './durable-scheduler.js';
const [db,id,mode]=process.argv.slice(2);
const scheduler=new DurableScheduler(db,()=>true,()=>1000);
try{
  const result=scheduler.commit({tenantId:'alpha',actorId:'coordinator',permissions:new Set(['schedule.commit'])},id,1);
  // Simulate process loss after durable commit but before the caller receives a receipt.
  if(mode==='drop-receipt')process.exit(75);
  console.log(JSON.stringify({status:'COMMITTED',id:result.id}));
}catch(e){
  console.log(JSON.stringify({status:e instanceof Error?e.message:'FAILURE'}));
}finally{scheduler.close();}
