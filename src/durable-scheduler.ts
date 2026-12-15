import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';

export type Principal=Readonly<{tenantId:string;actorId:string;permissions:ReadonlySet<string>}>;
export type Terms=Readonly<{assetId:string;engineerId:string;start:number;end:number}>;
type Proposal=Terms&{id:string;tenantId:string;revision:number;requestedBy:string;expiresAt:number};
type Visit=Terms&{id:string;proposalId:string;tenantId:string};

// SQLite teaching model. All writers must use this transaction boundary.
// No external side effects; no production credential or approval UI.
export class DurableScheduler {
  private readonly db:DatabaseSync;
  constructor(path:string,private readonly eligible:(tenant:string,terms:Terms)=>boolean,
    private readonly now:()=>number=Date.now){
    this.db=new DatabaseSync(path);
    this.db.exec(`PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;
      PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL;
      CREATE TABLE IF NOT EXISTS proposals(
        id TEXT PRIMARY KEY, tenantId TEXT NOT NULL, revision INTEGER NOT NULL,
        requestedBy TEXT NOT NULL, expiresAt INTEGER NOT NULL,
        assetId TEXT NOT NULL, engineerId TEXT NOT NULL, start INTEGER NOT NULL,
        end INTEGER NOT NULL CHECK(end>start), UNIQUE(tenantId,id,revision));
      CREATE TABLE IF NOT EXISTS approvals(
        tenantId TEXT NOT NULL, proposalId TEXT NOT NULL, revision INTEGER NOT NULL,
        approvedBy TEXT NOT NULL, expiresAt INTEGER NOT NULL,
        PRIMARY KEY(tenantId,proposalId,revision),
        FOREIGN KEY(tenantId,proposalId,revision) REFERENCES proposals(tenantId,id,revision));
      CREATE TABLE IF NOT EXISTS visits(
        id TEXT PRIMARY KEY, tenantId TEXT NOT NULL, proposalId TEXT NOT NULL,
        revision INTEGER NOT NULL, assetId TEXT NOT NULL, engineerId TEXT NOT NULL,
        start INTEGER NOT NULL, end INTEGER NOT NULL CHECK(end>start),
        UNIQUE(tenantId,proposalId,revision),
        FOREIGN KEY(tenantId,proposalId,revision) REFERENCES proposals(tenantId,id,revision));
      CREATE INDEX IF NOT EXISTS visit_intervals ON visits(tenantId,engineerId,start,end);`);
  }
  close(){this.db.close();}
  private require(p:Principal,permission:string){
    if(!p.tenantId||!p.actorId||!p.permissions.has(permission))throw Error('FORBIDDEN');
  }
  private transaction<T>(fn:()=>T):T{
    this.db.exec('BEGIN IMMEDIATE');
    try{const result=fn();this.db.exec('COMMIT');return result;}
    catch(e){this.db.exec('ROLLBACK');throw e;}
  }
  private proposal(p:Principal,id:string):Proposal{
    const row=this.db.prepare('SELECT * FROM proposals WHERE tenantId=? AND id=?').get(p.tenantId,id);
    if(!row)throw Error('PROPOSAL_UNAVAILABLE');
    return row as unknown as Proposal;
  }
  propose(p:Principal,terms:Terms){
    this.require(p,'schedule.propose');
    return this.transaction(()=>{
      const now=this.now();
      if(!terms.assetId||!terms.engineerId||!Number.isSafeInteger(terms.start)||
        !Number.isSafeInteger(terms.end)||terms.start<now||terms.end<=terms.start||
        !this.eligible(p.tenantId,terms))throw Error('INVALID_TERMS');
      const proposal={...terms,id:randomUUID(),tenantId:p.tenantId,revision:1,
        requestedBy:p.actorId,expiresAt:now+300000};
      this.db.prepare('INSERT INTO proposals VALUES (?,?,?,?,?,?,?,?,?)').run(
        proposal.id,proposal.tenantId,proposal.revision,proposal.requestedBy,proposal.expiresAt,
        proposal.assetId,proposal.engineerId,proposal.start,proposal.end);
      return Object.freeze(proposal);
    });
  }
  approve(p:Principal,id:string,revision:number){
    this.require(p,'schedule.approve');
    return this.transaction(()=>{
      const v=this.proposal(p,id);
      if(v.revision!==revision||v.expiresAt<=this.now()||v.requestedBy===p.actorId)
        throw Error('APPROVAL_DENIED');
      this.db.prepare('INSERT INTO approvals VALUES (?,?,?,?,?) ON CONFLICT(tenantId,proposalId,revision) DO UPDATE SET approvedBy=excluded.approvedBy,expiresAt=excluded.expiresAt')
        .run(p.tenantId,id,revision,p.actorId,v.expiresAt);
    });
  }
  revoke(p:Principal,id:string){
    this.require(p,'schedule.approve');
    this.transaction(()=>{const v=this.proposal(p,id);
      this.db.prepare('DELETE FROM approvals WHERE tenantId=? AND proposalId=? AND revision=?')
        .run(p.tenantId,id,v.revision);});
  }
  commit(p:Principal,id:string,revision:number):Visit{
    this.require(p,'schedule.commit');
    return this.transaction(()=>{
      const v=this.proposal(p,id);
      if(v.revision!==revision)throw Error('APPROVAL_MISMATCH');
      const previous=this.db.prepare('SELECT id,proposalId,tenantId,assetId,engineerId,start,end FROM visits WHERE tenantId=? AND proposalId=? AND revision=?')
        .get(p.tenantId,id,revision);
      if(previous)return Object.freeze({...previous}) as unknown as Visit;
      const approval=this.db.prepare('SELECT * FROM approvals WHERE tenantId=? AND proposalId=? AND revision=?').get(p.tenantId,id,revision);
      const now=this.now();
      if(!approval||Number(approval.expiresAt)<=now||v.expiresAt<=now||
         approval.approvedBy===v.requestedBy)throw Error('APPROVAL_REQUIRED');
      if(v.start<now||!this.eligible(p.tenantId,v))throw Error('SLOT_CONFLICT');
      if(this.db.prepare('SELECT id FROM visits WHERE tenantId=? AND engineerId=? AND start<? AND end>? LIMIT 1')
        .get(p.tenantId,v.engineerId,v.end,v.start))throw Error('SLOT_CONFLICT');
      const visit={id:randomUUID(),proposalId:id,tenantId:p.tenantId,assetId:v.assetId,
        engineerId:v.engineerId,start:v.start,end:v.end};
      this.db.prepare('INSERT INTO visits VALUES (?,?,?,?,?,?,?,?)').run(
        visit.id,visit.tenantId,id,revision,visit.assetId,visit.engineerId,visit.start,visit.end);
      return Object.freeze(visit);
    });
  }
  count(p:Principal){
    this.require(p,'schedule.commit');
    return Number(this.db.prepare('SELECT count(*) AS n FROM visits WHERE tenantId=?').get(p.tenantId)?.n);
  }
}
