import {randomUUID} from 'node:crypto';
type Principal=Readonly<{tenantId:string;actorId:string;permissions:ReadonlySet<string>}>;
type Terms=Readonly<{assetId:string;engineerId:string;start:number;end:number}>;
type Proposal=Readonly<Terms&{id:string;revision:number;tenantId:string;requestedBy:string;expiresAt:number}>;
type Approval=Readonly<{approvedBy:string;expiresAt:number}>;
type Visit=Readonly<Terms&{id:string;proposalId:string;tenantId:string}>;

// Single-process synchronous teaching model. No database or remote write API.
export class Scheduler {
  private proposals=new Map<string,Proposal>();
  private approvals=new Map<string,Approval>();
  private visits=new Map<string,Visit>();
  constructor(private readonly eligible:(tenant:string,terms:Terms)=>boolean,
    private readonly now:()=>number=Date.now){}
  private require(p:Principal,permission:string){
    if(!p.permissions.has(permission)) throw Error('FORBIDDEN');
  }
  private proposal(p:Principal,id:string){
    const proposal=this.proposals.get(id);
    if(!proposal||proposal.tenantId!==p.tenantId) throw Error('PROPOSAL_UNAVAILABLE');
    return proposal;
  }
  propose(p:Principal,terms:Terms):Proposal{
    this.require(p,'schedule.propose');
    if(!Number.isFinite(terms.start)||!Number.isFinite(terms.end)||
      terms.start<this.now()||terms.end<=terms.start||!this.eligible(p.tenantId,terms))
      throw Error('INVALID_TERMS');
    const proposal=Object.freeze({...terms,id:randomUUID(),revision:1,tenantId:p.tenantId,
      requestedBy:p.actorId,expiresAt:this.now()+300000});
    this.proposals.set(proposal.id,proposal);return proposal;
  }
  approve(p:Principal,id:string,revision:number){
    this.require(p,'schedule.approve');
    const proposal=this.proposal(p,id);
    if(proposal.revision!==revision||proposal.expiresAt<=this.now()||
       proposal.requestedBy===p.actorId) throw Error('APPROVAL_DENIED');
    this.approvals.set(id,Object.freeze({approvedBy:p.actorId,expiresAt:proposal.expiresAt}));
  }
  revoke(p:Principal,id:string){
    this.require(p,'schedule.approve');this.proposal(p,id);
    this.approvals.delete(id);
  }
  commit(p:Principal,id:string,revision:number):Visit{
    this.require(p,'schedule.commit');
    const proposal=this.proposal(p,id);
    if(proposal.revision!==revision) throw Error('APPROVAL_MISMATCH');
    const existing=this.visits.get(id);
    if(existing) return existing; // replay receipt, not a second reservation
    const approval=this.approvals.get(id);
    if(!approval||approval.expiresAt<=this.now()||proposal.expiresAt<=this.now())
      throw Error('APPROVAL_REQUIRED');
    if(proposal.start<this.now()||!this.eligible(p.tenantId,proposal)) throw Error('SLOT_CONFLICT');
    if([...this.visits.values()].some(v=>v.tenantId===p.tenantId&&
      v.engineerId===proposal.engineerId&&v.start<proposal.end&&proposal.start<v.end))
      throw Error('SLOT_CONFLICT');
    const {assetId,engineerId,start,end}=proposal;
    const visit=Object.freeze({id:randomUUID(),proposalId:id,tenantId:p.tenantId,assetId,engineerId,start,end});
    this.visits.set(id,visit);return visit;
  }
  count(){return this.visits.size;}
}
