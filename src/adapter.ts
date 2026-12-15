import {Input,Output,Upstream,AssetOutput,InspectionOutput} from './contracts.js';
export class ToolFailure extends Error {
  constructor(public readonly code:string){super(code);}
}
export type Http = typeof fetch;
export class FieldOpsAdapter {
  constructor(private readonly origin:string,private readonly http:Http=fetch) {
    const u=new URL(origin);
    if(u.protocol!=='http:'||u.hostname!=='127.0.0.1'||u.username||u.password)
      throw new Error('Local lab only: loopback HTTP origin required');
  }
  private async get(path:string,token:string):Promise<unknown>{
    let res:Response;
    try {
      res=await this.http(new URL(path,this.origin),{
        headers:{authorization:'Bearer '+token},redirect:'error',
        signal:AbortSignal.timeout(3000)
      });
    } catch {throw new ToolFailure('SERVICE_UNAVAILABLE');}
    if(!res.ok){
      await res.body?.cancel().catch(()=>{});
      if(res.status===404||res.status===403) throw new ToolFailure('ASSET_UNAVAILABLE');
      if(res.status===401) throw new ToolFailure('AUTH_REQUIRED');
      if(res.status>=500||res.status===429) throw new ToolFailure('SERVICE_UNAVAILABLE');
      throw new ToolFailure('INTEGRATION_FAILURE');
    }
    const reader=res.body?.getReader();
    if(!reader) throw new ToolFailure('INTEGRATION_FAILURE');
    try{
      if(!(res.headers.get('content-type')??'').toLowerCase().startsWith('application/json'))
        throw new ToolFailure('INTEGRATION_FAILURE');
      const decoder=new TextDecoder('utf-8',{fatal:true});
      let text='',bytes=0;
      for(;;){
        const {done,value}=await reader.read();
        if(done) break;
        bytes+=value.byteLength;
        if(bytes>65536) throw new ToolFailure('INTEGRATION_FAILURE');
        text+=decoder.decode(value,{stream:true});
      }
      return JSON.parse(text+decoder.decode()) as unknown;
    } catch {throw new ToolFailure('INTEGRATION_FAILURE');}
    finally {await reader.cancel().catch(()=>{});reader.releaseLock();}
  }
  private path(assetId:string){
    if(!Input.safeParse({assetId}).success) throw new ToolFailure('INVALID_INPUT');
    return '/assets/'+encodeURIComponent(assetId);
  }
  async listActiveTickets(assetId:string,token:string){
    const p=Upstream.safeParse(await this.get(this.path(assetId)+'/tickets?status=active',token));
    if(!p.success) throw new ToolFailure('INTEGRATION_FAILURE');
    const d=p.data;
    if(d.assetId!==assetId||d.tickets.some(t=>t.assetId!==assetId)||
       new Set(d.tickets.map(t=>t.ticketId)).size!==d.tickets.length)
      throw new ToolFailure('INTEGRATION_FAILURE');
    return Output.parse({assetId,complete:d.complete,
      tickets:d.tickets.map(({ticketId,status})=>({ticketId,status}))});
  }
  async getAssetSummary(assetId:string,token:string){
    const p=AssetOutput.safeParse(await this.get(this.path(assetId),token));
    if(!p.success||p.data.assetId!==assetId) throw new ToolFailure('INTEGRATION_FAILURE');
    return p.data;
  }
  async inspectAsset(assetId:string,token:string){
    const asset=await this.getAssetSummary(assetId,token);
    try{
      const value=await this.listActiveTickets(assetId,token);
      return InspectionOutput.parse({asset,activeTickets:{state:'available',value}});
    }catch(e){
      if(e instanceof ToolFailure&&e.code==='SERVICE_UNAVAILABLE')
        return InspectionOutput.parse({asset,activeTickets:{state:'unavailable',code:e.code}});
      throw e;
    }
  }
}
