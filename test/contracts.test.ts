import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Input,Output} from '../src/contracts.js';
test('closed input and exact identifier',()=>{
  assert.equal(Input.safeParse({assetId:'A-104'}).success,true);
  for(const x of [{},{assetId:104},{assetId:'A-104\n'},{assetId:'A-104/visits'},{assetId:'A-104',organizationId:'beta'}])
    assert.equal(Input.safeParse(x).success,false);
});
test('closed tickets and excess output rejected',()=>{
  assert.equal(Output.safeParse({assetId:'A-104',complete:true,tickets:[{ticketId:'T-3',status:'CLOSED'}]}).success,false);
  assert.equal(Output.safeParse({assetId:'A-104',complete:false,tickets:Array.from({length:51},()=>({ticketId:'T',status:'OPEN'}))}).success,false);
});
