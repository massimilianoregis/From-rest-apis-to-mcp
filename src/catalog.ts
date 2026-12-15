// Deliberately constrained compiler: no reference resolution or general OpenAPI serialization.
type Operation={id:string;method:string;path:string;required:readonly string[]};
type Approved={operationId:string;toolName:string;publicArgs:readonly string[];fixed:Readonly<Record<string,string>>};
export function compile(approved:readonly Approved[],operations:readonly Operation[]){
  const names=new Set<string>();
  return approved.map(a=>{
    const candidates=operations.filter(o=>o.id===a.operationId);
    if(candidates.length!==1) throw Error('Ambiguous operation');
    if(names.has(a.toolName)) throw Error('Duplicate tool name');
    names.add(a.toolName);
    const o=candidates[0];
    if(o.method!=='GET'||!o.path.startsWith('/assets/')) throw Error('Unsupported mapping');
    const supplied=new Set([...a.publicArgs,...Object.keys(a.fixed)]);
    if(supplied.size!==a.publicArgs.length+Object.keys(a.fixed).length||
      o.required.some(p=>!supplied.has(p))||
      [...supplied].some(p=>!o.required.includes(p))) throw Error('Parameter drift');
    return {name:a.toolName,method:o.method,path:o.path,publicArgs:[...a.publicArgs],fixed:{...a.fixed}};
  });
}
