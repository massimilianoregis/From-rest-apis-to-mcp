import {McpServer} from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import {DurableScheduler,type Principal} from './durable-scheduler.js';
import {AssetId} from './contracts.js';

const Terms=z.strictObject({assetId:AssetId,engineerId:z.string().regex(/^E-[0-9]{1,12}$/),
  start:z.number().int().nonnegative(),end:z.number().int().nonnegative()});
const ProposalOutput=z.strictObject({proposalId:z.string().uuid(),revision:z.number().int().positive(),
  expiresAt:z.number().int(),status:z.literal('PROPOSED')});
const CommitInput=z.strictObject({proposalId:z.string().uuid(),revision:z.number().int().positive()});
const CommitOutput=z.strictObject({proposalId:z.string().uuid(),revision:z.number().int().positive(),
  visitId:z.string().uuid(),status:z.literal('COMMITTED')});
const errors=new Set(['FORBIDDEN','INVALID_TERMS','PROPOSAL_UNAVAILABLE','APPROVAL_MISMATCH','APPROVAL_REQUIRED','SLOT_CONFLICT']);
function failure(e:unknown){
  return {isError:true,content:[{type:'text' as const,
    text:e instanceof Error&&errors.has(e.message)?e.message:'INTEGRATION_FAILURE'}]};
}
function result<T extends Record<string,unknown>>(value:T){
  return {structuredContent:value,content:[{type:'text' as const,text:JSON.stringify(value)}]};
}

// Local trusted wiring: principal is established outside MCP. Never register
// approval or permission management as a model-callable tool.
export function registerSchedulerTools(server:McpServer,scheduler:DurableScheduler,principal:Principal){
  const actor={tenantId:principal.tenantId,actorId:principal.actorId,permissions:new Set(principal.permissions)};
  server.registerTool('propose_maintenance_visit',{
    description:'Record a proposal only. No engineer reservation or approval.',
    inputSchema:Terms,outputSchema:ProposalOutput,annotations:{readOnlyHint:false,destructiveHint:false}
  },async terms=>{
    try{const p=scheduler.propose(actor,terms);
      return result({proposalId:p.id,revision:p.revision,expiresAt:p.expiresAt,status:'PROPOSED' as const});
    }catch(e){return failure(e);}
  });
  server.registerTool('commit_maintenance_visit',{
    description:'Commit the exact independently approved proposal revision; repeat returns the original receipt.',
    inputSchema:CommitInput,outputSchema:CommitOutput,annotations:{readOnlyHint:false,idempotentHint:true}
  },async({proposalId,revision})=>{
    try{const visit=scheduler.commit(actor,proposalId,revision);
      return result({proposalId,revision,visitId:visit.id,status:'COMMITTED' as const});
    }catch(e){return failure(e);}
  });
}
