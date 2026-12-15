import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Client,StreamableHTTPClientTransport} from '@modelcontextprotocol/client';
import {startFixture} from '../src/fixture.js';
import {startProtectedHttp,TestIssuer} from '../src/protected-http.js';
import {Output} from '../src/contracts.js';

test('protected HTTP: token checks, independent identities and real MCP calls',async()=>{
  const fixture=await startFixture();
  const issuer=new TestIssuer('https://issuer.example.test');
  const app=await startProtectedHttp(fixture.origin,issuer);
  const clients:Client[]=[];
  try{
    const grant={audience:app.url,subject:'coordinator',tenant:'alpha' as const,
      expiresAt:Date.now()+60000,scopes:['asset.tickets.read']};
    const token=issuer.issue(grant);
    const beta=issuer.issue({...grant,subject:'beta-user',tenant:'beta'});
    const status=async(t?:string,origin?:string)=>{
      const headers:Record<string,string>={};
      if(t)headers.authorization='Bearer '+t;
      if(origin)headers.origin=origin;
      const response=await fetch(app.url,{method:'POST',headers,body:'{}'});
      await response.text();return response.status;
    };
    assert.equal(await status(),401);
    assert.equal(await status('a'.repeat(43)),401);
    assert.equal(await status(issuer.issue({...grant,audience:'https://other.example.test'})),401);
    assert.equal(await status(issuer.issue({...grant,issuer:'https://evil.example.test'})),401);
    assert.equal(await status(issuer.issue({...grant,expiresAt:Date.now()-1})),401);
    assert.equal(await status(issuer.issue({...grant,scopes:[]})),403);
    assert.equal(await status(token,'https://untrusted.example.test'),403);
    const metadata=await fetch(app.origin+'/.well-known/oauth-protected-resource/mcp');
    assert.equal(metadata.status,200);
    assert.deepEqual(await metadata.json(),{resource:app.url,authorization_servers:[issuer.issuer],
      scopes_supported:['asset.tickets.read'],bearer_methods_supported:['header']});
    const connect=async(t:string)=>{
      const client=new Client({name:'protected-test',version:'1.0.0'},
        {versionNegotiation:{mode:'auto'}});
      clients.push(client);
      await client.connect(new StreamableHTTPClientTransport(new URL(app.url),
        {requestInit:{headers:{Authorization:'Bearer '+t}}}));
      return client;
    };
    const [a,b]=await Promise.all([connect(token),connect(beta)]);
    const read=(c:Client,assetId:string)=>c.callTool({name:'list_active_asset_tickets',arguments:{assetId}});
    assert.deepEqual((await a.listTools()).tools.map(t=>t.name),['list_active_asset_tickets']);
    const [alphaResult,betaResult]=await Promise.all([read(a,'A-104'),read(b,'A-104')]);
    assert.notEqual(alphaResult.isError,true);assert.notEqual(betaResult.isError,true);
    assert.deepEqual(Output.parse(alphaResult.structuredContent).tickets.map(t=>t.ticketId),['T-1','T-2']);
    assert.deepEqual(Output.parse(betaResult.structuredContent).tickets.map(t=>t.ticketId),['T-B1']);
    assert.equal((await read(a,'A-999')).isError,true);
    issuer.revoke(token);
    assert.equal(await status(token),401);
  }finally{
    await Promise.allSettled(clients.map(c=>c.close()));
    await app.close();await fixture.close();
  }
});
