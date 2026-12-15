import {McpServer,fromJsonSchema} from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import {FieldOpsAdapter,ToolFailure} from './adapter.js';
import {AssetOutput,Output} from './contracts.js';

// Supported subset: OpenAPI 3.1 JSON, GET, inline required scalar string
// parameters, one approved asset path and optional fixed active query.
// Domain authority and output projection remain in reviewed adapter methods.
const Scalar=z.strictObject({type:z.literal('string'),
  pattern:z.literal('^A-[0-9]{1,12}$').optional(),
  maxLength:z.literal(14).optional(),enum:z.tuple([z.literal('active')]).optional()});
const Parameter=z.strictObject({name:z.enum(['assetId','status']),
  in:z.enum(['path','query']),required:z.literal(true),schema:Scalar});
const Operation=z.object({operationId:z.string().min(1),parameters:z.array(Parameter),
  responses:z.record(z.string(),z.unknown())});
const Doc=z.object({openapi:z.string().regex(/^3\.1\.\d+$/),
  info:z.object({title:z.string(),version:z.string()}),
  paths:z.record(z.string(),z.record(z.string(),z.unknown()))});
type Entry={operationId:string;toolName:string;path:string;kind:'asset'|'tickets'};
export const approved:readonly Entry[]=[
  {operationId:'getAsset',toolName:'get_asset_summary',path:'/assets/{assetId}',kind:'asset'},
  {operationId:'listAssetTickets',toolName:'list_active_asset_tickets',path:'/assets/{assetId}/tickets',kind:'tickets'}
];

export function generateTools(raw:unknown,manifest:readonly Entry[]=approved){
  const doc=Doc.parse(raw);
  const names=new Set<string>(),ids=new Set<string>();
  const inventory:{id:string;method:string;path:string;raw:unknown}[]=[];
  for(const [path,item] of Object.entries(doc.paths)){
    for(const [method,value] of Object.entries(item)){
      if(!['get','post','put','patch','delete','head','options','trace'].includes(method))continue;
      if(value&&typeof value==='object'&&'operationId' in value&&typeof value.operationId==='string'){
        if(ids.has(value.operationId))throw Error('Duplicate operationId');
        ids.add(value.operationId);inventory.push({id:value.operationId,method,path,raw:value});
      }
    }
  }
  return manifest.map(entry=>{
    if(names.has(entry.toolName))throw Error('Duplicate tool name');
    names.add(entry.toolName);
    const expected=entry.kind==='asset'?'/assets/{assetId}':'/assets/{assetId}/tickets';
    const match=inventory.find(o=>o.id===entry.operationId);
    if(!match||match.method!=='get'||match.path!==entry.path||entry.path!==expected)
      throw Error('Unapproved operation mapping');
    const item=doc.paths[match.path];
    if(Object.keys(item).some(k=>!['get','post','put','patch','delete','head','options','trace'].includes(k)))
      throw Error('Unsupported path-level metadata');
    if(!match.raw||typeof match.raw!=='object'||
       Object.keys(match.raw).some(k=>!['operationId','parameters','responses','summary','description'].includes(k)))
      throw Error('Unsupported operation construct');
    const op=Operation.parse(match.raw);
    if(!Object.hasOwn(op.responses,'200'))throw Error('Missing success response');
    const asset=op.parameters.find(p=>p.name==='assetId'&&p.in==='path');
    if(!asset||asset.schema.pattern!=='^A-[0-9]{1,12}$'||asset.schema.maxLength!==14||asset.schema.enum)
      throw Error('Asset contract drift');
    const query=op.parameters.find(p=>p.name==='status'&&p.in==='query');
    if(entry.kind==='tickets'){
      if(op.parameters.length!==2||!query||query.schema.enum?.[0]!=='active'||
         query.schema.pattern||query.schema.maxLength)throw Error('Active query drift');
    }else if(op.parameters.length!==1)throw Error('Parameter drift');
    const schema={type:'object' as const,properties:{assetId:{type:asset.schema.type,
      pattern:asset.schema.pattern,maxLength:asset.schema.maxLength}},
      required:['assetId'],additionalProperties:false};
    return {entry,schema};
  });
}
export function registerGenerated(server:McpServer,raw:unknown,adapter:FieldOpsAdapter,token:string){
  const generated=generateTools(raw);
  return generated.map(({entry,schema})=>{
    const tickets=entry.kind==='tickets';
    return server.registerTool(entry.toolName,{
      description:tickets?'List active authorized ticket summaries; up to 50.':'Read an authorized asset summary.',
      inputSchema:fromJsonSchema<{assetId:string}>(schema),
      outputSchema:tickets?Output:AssetOutput,
      annotations:{readOnlyHint:true}
    },async({assetId})=>{
      try{
        const value=tickets?await adapter.listActiveTickets(assetId,token):await adapter.getAssetSummary(assetId,token);
        return {structuredContent:value,content:[{type:'text' as const,text:JSON.stringify(value)}]};
      }catch(e){return {isError:true,content:[{type:'text' as const,
        text:e instanceof ToolFailure?e.code:'INTEGRATION_FAILURE'}]};}
    });
  });
}
