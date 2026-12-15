import {McpServer} from '@modelcontextprotocol/server';
import {serveStdio} from '@modelcontextprotocol/server/stdio';
import {Input,Output,AssetOutput,InspectionOutput} from './contracts.js';
import {FieldOpsAdapter,ToolFailure} from './adapter.js';

function buildServer(){
  const token=process.env.FIELDOPS_LAB_TOKEN;
  if(token!=='lab-alpha'&&token!=='lab-beta') throw Error('Missing local lab identity');
  const adapter=new FieldOpsAdapter(process.env.FIELDOPS_ORIGIN??'http://127.0.0.1:4101');
  const server=new McpServer({name:'fieldops',version:'0.1.0'});
  const ok=<T extends Record<string,unknown>>(value:T)=>({
    structuredContent:value,content:[{type:'text' as const,text:JSON.stringify(value)}]
  });
  const fail=(e:unknown)=>({isError:true as const,content:[{type:'text' as const,
    text:e instanceof ToolFailure?e.code:'INTEGRATION_FAILURE'}]});
  server.registerTool('list_active_asset_tickets',{
    description:'List OPEN or ASSIGNED tickets for an accessible asset; up to 50. complete indicates exhaustiveness.',
    inputSchema:Input,outputSchema:Output,annotations:{readOnlyHint:true}
  },async({assetId})=>{try{return ok(await adapter.listActiveTickets(assetId,token));}catch(e){return fail(e);}});
  if(process.env.FIELDOPS_CATALOG==='expanded'){
    server.registerTool('get_asset_summary',{
      description:'Return the authorized asset identifier and display label.',
      inputSchema:Input,outputSchema:AssetOutput,annotations:{readOnlyHint:true}
    },async({assetId})=>{try{return ok(await adapter.getAssetSummary(assetId,token));}catch(e){return fail(e);}});
    server.registerTool('inspect_asset_status',{
      description:'Read asset summary and active ticket evidence; tickets may be explicitly unavailable.',
      inputSchema:Input,outputSchema:InspectionOutput,annotations:{readOnlyHint:true}
    },async({assetId})=>{try{return ok(await adapter.inspectAsset(assetId,token));}catch(e){return fail(e);}});
  }
  return server;
}
void serveStdio(buildServer);
