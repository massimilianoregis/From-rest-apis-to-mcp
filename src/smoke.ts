import {startFixture} from './fixture.js';
import {verifyRead} from './client.js';
const f=await startFixture();
try{
  await verifyRead(f.origin,'lab-alpha');
  await verifyRead(f.origin,'lab-beta');
  console.log('Both tenant MCP smoke tests passed');
}finally{await f.close();}
