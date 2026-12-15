import {DurableScheduler} from './durable-scheduler.js';
const [db,id]=process.argv.slice(2);
const scheduler=new DurableScheduler(db,()=>true,()=>1000);
try{
  const result=scheduler.commit({tenantId:'alpha',actorId:'coordinator',permissions:new Set(['schedule.commit'])},id,1);
  console.log(JSON.stringify({status:'COMMITTED',id:result.id}));
}catch(e){
  console.log(JSON.stringify({status:e instanceof Error?e.message:'FAILURE'}));
}finally{scheduler.close();}
