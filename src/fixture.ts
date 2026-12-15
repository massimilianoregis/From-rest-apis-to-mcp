import {createServer} from 'node:http';
import type {AddressInfo} from 'node:net';

const assets = [
  {tenant:'alpha',assetId:'A-104',label:'Refrigeration unit'},
  {tenant:'alpha',assetId:'A-105',label:'Ventilation unit'},
  {tenant:'alpha',assetId:'A-106',label:'Large ticket fixture'},
  {tenant:'beta',assetId:'A-104',label:'Beta equipment'},
  {tenant:'beta',assetId:'A-999',label:'Beta freezer'}
];
const tickets = [
  {tenant:'alpha',assetId:'A-104',ticketId:'T-1',status:'OPEN'},
  {tenant:'alpha',assetId:'A-104',ticketId:'T-2',status:'ASSIGNED'},
  {tenant:'alpha',assetId:'A-104',ticketId:'T-3',status:'CLOSED'},
  {tenant:'beta',assetId:'A-104',ticketId:'T-B1',status:'OPEN'},
  {tenant:'beta',assetId:'A-999',ticketId:'T-4',status:'OPEN'},
  ...Array.from({length:51},(_,i)=>({tenant:'alpha',assetId:'A-106',ticketId:'T-L'+i,status:'OPEN'}))
];

export async function startFixture(port=0) {
  const server=createServer((req,res)=>{
    const send=(status:number,body:unknown)=>{
      res.writeHead(status,{'content-type':'application/json'});
      res.end(JSON.stringify(body));
    };
    const tenant=req.headers.authorization==='Bearer lab-alpha'?'alpha':
      req.headers.authorization==='Bearer lab-beta'?'beta':null;
    if(!tenant) return send(401,{error:'unauthenticated'});
    const url=new URL(req.url??'/','http://127.0.0.1');
    const match=/^\/assets\/(A-[0-9]{1,12})(\/tickets)?$/.exec(url.pathname);
    if(req.method!=='GET'||!match) return send(404,{error:'not_found'});
    const asset=assets.find(a=>a.tenant===tenant&&a.assetId===match[1]);
    if(!asset) return send(404,{error:'not_found'});
    if(!match[2]) return send(200,{assetId:asset.assetId,label:asset.label});
    if(url.searchParams.get('status')!=='active') return send(400,{error:'invalid_filter'});
    const rows=tickets.filter(t=>t.tenant===tenant&&t.assetId===asset.assetId&&t.status!=='CLOSED');
    send(200,{assetId:asset.assetId,tickets:rows.slice(0,50),complete:rows.length<=50});
  });
  await new Promise<void>((resolve,reject)=>{
    server.once('error',reject);server.listen(port,'127.0.0.1',()=>resolve());
  });
  const origin='http://127.0.0.1:'+ (server.address() as AddressInfo).port;
  return {origin,close:()=>new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()))};
}
