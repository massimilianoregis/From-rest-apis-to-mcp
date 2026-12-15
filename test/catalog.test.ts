import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compile} from '../src/catalog.js';
test('allowlist and fail-closed drift',()=>{
  const approved=[{operationId:'listAssetTickets',toolName:'list_active_asset_tickets',publicArgs:['assetId'],fixed:{status:'active'}}];
  const op={id:'listAssetTickets',method:'GET',path:'/assets/{assetId}/tickets',required:['assetId','status']};
  assert.equal(compile(approved,[op,{id:'admin',method:'POST',path:'/admin',required:[]}]).length,1);
  assert.throws(()=>compile(approved,[]));
  assert.throws(()=>compile(approved,[{...op,required:['assetId','state']}]));
  assert.throws(()=>compile(approved,[{...op,method:'POST'}]));
});
