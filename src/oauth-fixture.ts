import {createServer} from 'node:http';
import type {AddressInfo} from 'node:net';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {TestIssuer} from './protected-http.js';

// Disposable machine-to-machine OAuth fixture, not an end-user identity provider.
// Implements only authorization-server metadata and the client_credentials grant.
export async function startOAuthFixture(){
  let origin='',resource='',issuer:TestIssuer;
  const clientId='fieldops-test-client';
  const clientSecret=randomBytes(32).toString('base64url');
  let issued=0;
  const sameSecret=(actual:string)=>{
    const a=Buffer.from(actual),b=Buffer.from(clientSecret);
    return a.length===b.length&&timingSafeEqual(a,b);
  };
  const server=createServer(async(req,res)=>{
    const send=(status:number,body:unknown,headers:Record<string,string>={})=>{
      res.writeHead(status,{'content-type':'application/json','cache-control':'no-store',...headers});
      res.end(JSON.stringify(body));
    };
    try{
      if(req.headers.host!==new URL(origin).host ||
        (req.headers.origin!==undefined&&req.headers.origin!==origin))
        return send(403,{error:'access_denied'});
      if(req.method==='GET'&&req.url==='/.well-known/oauth-authorization-server'){
        return send(200,{issuer:origin,authorization_endpoint:origin+'/authorize',token_endpoint:origin+'/token',
          response_types_supported:[],grant_types_supported:['client_credentials'],
          token_endpoint_auth_methods_supported:['client_secret_basic','client_secret_post'],
          scopes_supported:['asset.tickets.read']});
      }
      // SDK 2.5.0 metadata parser requires the URL even for machine-only grants.
      // Explicitly reject browser authorization; no authorization-code flow is implemented.
      if(req.url?.split('?')[0]==='/authorize')return send(400,{error:'unsupported_response_type'});
      if(req.method!=='POST'||req.url!=='/token')return send(404,{error:'not_found'});
      if(!(req.headers['content-type']??'').startsWith('application/x-www-form-urlencoded'))
        return send(400,{error:'invalid_request'});
      let body='',size=0;
      for await(const chunk of req){
        size+=Buffer.byteLength(chunk);
        if(size>8192)return send(413,{error:'invalid_request'});
        body+=chunk.toString();
      }
      const params=new URLSearchParams(body);
      for(const key of new Set(params.keys()))if(params.getAll(key).length!==1)
        return send(400,{error:'invalid_request'});
      let id=params.get('client_id')??'',secret=params.get('client_secret')??'';
      if(req.headers.authorization){
        const basic=/^Basic ([A-Za-z0-9+/=]+)$/.exec(req.headers.authorization);
        if(!basic||params.has('client_id')||params.has('client_secret'))
          return send(401,{error:'invalid_client'},{'www-authenticate':'Basic realm="fieldops-lab"'});
        const decoded=Buffer.from(basic[1],'base64').toString('utf8');
        const colon=decoded.indexOf(':');
        if(colon<0)return send(401,{error:'invalid_client'});
        id=decodeURIComponent(decoded.slice(0,colon).replace(/\+/g,' '));
        secret=decodeURIComponent(decoded.slice(colon+1).replace(/\+/g,' '));
      }
      if(id!==clientId||!sameSecret(secret))
        return send(401,{error:'invalid_client'},{'www-authenticate':'Basic realm="fieldops-lab"'});
      if(params.get('grant_type')!=='client_credentials')
        return send(400,{error:'unsupported_grant_type'});
      if(!resource||params.get('resource')!==resource)
        return send(400,{error:'invalid_target'});
      const scope=params.get('scope')??'asset.tickets.read';
      if(scope!=='asset.tickets.read')return send(400,{error:'invalid_scope'});
      const access_token=issuer.issue({audience:resource,subject:clientId,tenant:'alpha',
        expiresAt:Date.now()+60000,scopes:[scope]});
      issued++;
      return send(200,{access_token,token_type:'Bearer',expires_in:60,scope});
    }catch{if(!res.headersSent)send(400,{error:'invalid_request'});else res.destroy();}
  });
  server.requestTimeout=10000;
  await new Promise<void>((resolve,reject)=>{
    server.once('error',reject);server.listen(0,'127.0.0.1',()=>resolve());
  });
  origin='http://127.0.0.1:'+(server.address() as AddressInfo).port;
  issuer=new TestIssuer(origin);
  return {issuer,clientId,clientSecret,origin,
    bindResource(value:string){
      const url=new URL(value);
      if(resource||url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.pathname!=='/mcp')
        throw Error('Invalid laboratory resource');
      resource=value;
    },
    issuedCount:()=>issued,
    close:async()=>{
      server.closeAllConnections();
      await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));
    }};
}
