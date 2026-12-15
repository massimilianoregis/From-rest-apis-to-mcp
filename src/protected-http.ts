import {createServer} from 'node:http';
import type {AddressInfo} from 'node:net';
import {randomBytes} from 'node:crypto';
import {createMcpHandler,McpServer} from '@modelcontextprotocol/server';
import {Input,Output} from './contracts.js';
import {FieldOpsAdapter,ToolFailure} from './adapter.js';

type Grant=Readonly<{issuer:string;audience:string;subject:string;tenant:'alpha'|'beta';
  expiresAt:number;scopes:readonly string[]}>;

// Test fixture, NOT an OAuth authorization server. Opaque random access tokens
// are issued in-process; no login, grant endpoint, refresh or discovery flow.
export class TestIssuer {
  private grants=new Map<string,Grant>();
  constructor(readonly issuer:string){}
  issue(grant:Omit<Grant,'issuer'> & {issuer?:string}){
    const token=randomBytes(32).toString('base64url');
    this.grants.set(token,Object.freeze({...grant,issuer:grant.issuer??this.issuer,
      scopes:Object.freeze([...grant.scopes])}));
    return token;
  }
  introspect(token:string){return this.grants.get(token);}
  revoke(token:string){this.grants.delete(token);}
}

export async function startProtectedHttp(apiOrigin:string,issuer:TestIssuer){
  const adapter=new FieldOpsAdapter(apiOrigin);
  // Fixed tenant-specific handlers; never mutate request identity.
  const handlers=new Map((['alpha','beta'] as const).map(tenant=>[tenant,createMcpHandler(()=>{
    const server=new McpServer({name:'fieldops-protected',version:'0.2.0'});
    server.registerTool('list_active_asset_tickets',{
      description:'List active authorized ticket summaries; up to 50.',
      inputSchema:Input,outputSchema:Output,annotations:{readOnlyHint:true}
    },async({assetId})=>{
      try{
        // Deliberately separate downstream laboratory credential.
        const value=await adapter.listActiveTickets(assetId,'lab-'+tenant);
        return {structuredContent:value,content:[{type:'text' as const,text:JSON.stringify(value)}]};
      }catch(e){
        return {isError:true,content:[{type:'text' as const,
          text:e instanceof ToolFailure?e.code:'INTEGRATION_FAILURE'}]};
      }
    });
    return server;
  })] as const));
  let origin='';
  const server=createServer(async(req,res)=>{
    const send=(status:number,body:unknown,headers:Record<string,string>={})=>{
      res.writeHead(status,{'content-type':'application/json','cache-control':'no-store',...headers});
      res.end(JSON.stringify(body));
    };
    try{
      if(req.headers.host!==new URL(origin).host ||
         (req.headers.origin!==undefined&&req.headers.origin!==origin))
        return send(403,{error:'origin_or_host_denied'});
      if(req.url==='/.well-known/oauth-protected-resource/mcp'&&req.method==='GET'){
        return send(200,{resource:origin+'/mcp',authorization_servers:[issuer.issuer],
          scopes_supported:['asset.tickets.read'],bearer_methods_supported:['header']});
      }
      if(req.url!=='/mcp') return send(404,{error:'not_found'});
      const challenge='Bearer resource_metadata="'+origin+'/.well-known/oauth-protected-resource/mcp"';
      const authorization=req.headers.authorization;
      const match=typeof authorization==='string'?/^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization):null;
      const grant=match?issuer.introspect(match[1]):undefined;
      if(!grant||grant.issuer!==issuer.issuer||grant.audience!==origin+'/mcp'||
        !Number.isFinite(grant.expiresAt)||grant.expiresAt<=Date.now()||!grant.subject)
        return send(401,{error:'invalid_token'},{'www-authenticate':challenge+', error="invalid_token"'});
      if(!grant.scopes.includes('asset.tickets.read'))
        return send(403,{error:'insufficient_scope'},{'www-authenticate':challenge+', error="insufficient_scope", scope="asset.tickets.read"'});
      const handler=handlers.get(grant.tenant);
      if(!handler) return send(403,{error:'forbidden'});
      if(req.method!=='POST'&&req.method!=='GET'&&req.method!=='DELETE')
        return send(405,{error:'method_not_allowed'});
      const chunks:Buffer[]=[];let size=0;
      for await(const chunk of req){
        const b=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);
        size+=b.length;
        if(size>65536){send(413,{error:'request_too_large'});return;}
        chunks.push(b);
      }
      const headers=new Headers();
      for(const [key,value] of Object.entries(req.headers)){
        if(value!==undefined)headers.set(key,Array.isArray(value)?value.join(', '):value);
      }
      // Never pass the bearer token to a downstream service or tool arguments.
      headers.delete('authorization');headers.delete('content-length');
      const request=new Request(origin+'/mcp',{method:req.method,headers,
        ...(req.method==='POST'?{body:Buffer.concat(chunks).toString('utf8')}: {})});
      const response=await handler.fetch(request);
      res.writeHead(response.status,Object.fromEntries(response.headers.entries()));
      const reader=response.body?.getReader();
      if(reader){
        const abort=()=>{void reader.cancel().catch(()=>{});};
        res.once('close',abort);
        try{
          for(;;){
            const {done,value}=await reader.read();
            if(done||res.destroyed)break;
            if(!res.write(value))await new Promise<void>(resolve=>{
              const finish=()=>{res.off('drain',finish);res.off('close',finish);resolve();};
              res.once('drain',finish);res.once('close',finish);
            });
          }
        }finally{res.off('close',abort);reader.releaseLock();}
      }
      if(!res.destroyed)res.end();
    }catch{
      if(!res.headersSent)send(500,{error:'integration_failure'});
      else res.destroy();
    }
  });
  server.requestTimeout=10000;
  await new Promise<void>((resolve,reject)=>{
    server.once('error',reject);server.listen(0,'127.0.0.1',()=>resolve());
  });
  origin='http://127.0.0.1:'+(server.address() as AddressInfo).port;
  return {origin,url:origin+'/mcp',close:async()=>{
    await Promise.all([...handlers.values()].map(h=>h.close()));
    server.closeAllConnections();
    await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));
  }};
}
