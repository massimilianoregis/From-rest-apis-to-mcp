import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Client,ClientCredentialsProvider,StreamableHTTPClientTransport} from '@modelcontextprotocol/client';
import {startFixture} from '../src/fixture.js';
import {startProtectedHttp} from '../src/protected-http.js';
import {startOAuthFixture} from '../src/oauth-fixture.js';
import {Output} from '../src/contracts.js';

test('OAuth machine grant: metadata, resource binding and actual SDK authentication',async()=>{
  const api=await startFixture(),as=await startOAuthFixture();
  const app=await startProtectedHttp(api.origin,as.issuer);
  const client=new Client({name:'oauth-machine-test',version:'1.0.0'},
    {versionNegotiation:{mode:'auto'}});
  try{
    as.bindResource(app.url);
    const grant=(resource:string,secret:string)=>fetch(as.origin+'/token',{
      method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({grant_type:'client_credentials',client_id:as.clientId,
        client_secret:secret,resource,scope:'asset.tickets.read'})});
    const invalid=await grant(app.url,'wrong-secret');
    assert.equal(invalid.status,401);await invalid.text();
    const wrongResource=await grant('https://unrelated.example.test',as.clientSecret);
    assert.equal(wrongResource.status,400);await wrongResource.text();
    const authProvider=new ClientCredentialsProvider({
      clientId:as.clientId,clientSecret:as.clientSecret,expectedIssuer:as.origin
    });
    await client.connect(new StreamableHTTPClientTransport(new URL(app.url),{authProvider}));
    assert.ok(as.issuedCount()>0);
    const result=await client.callTool({name:'list_active_asset_tickets',arguments:{assetId:'A-104'}});
    assert.notEqual(result.isError,true);
    assert.deepEqual(Output.parse(result.structuredContent).tickets.map(t=>t.ticketId),['T-1','T-2']);
    const denied=await client.callTool({name:'list_active_asset_tickets',arguments:{assetId:'A-999'}});
    assert.equal(denied.isError,true);
  }finally{await client.close();await app.close();await as.close();await api.close();}
});
