// Reuse of online database research across materials that share a CAS number.
// These are REFERENCE records only. A record found for another material does not establish this material's identity,
// concentration or classification (ingredient data cannot confirm a mixture), so each use must still be re-recorded and justified.
import {casTokens,validCas} from './cas.mjs?v=20261130g';
import {sourceComplete} from './databases.mjs?v=20261130g';

export function casReference(products, material, {limit=40}={}) {
  const wanted=casTokens(material.cas).filter(validCas);
  if(!wanted.length)return [];
  const records=[];
  for(const p of products){
    if(p.id===material.id)continue;
    const shared=casTokens(p.cas).filter(c=>wanted.includes(c));
    if(!shared.length)continue;
    for(const h of p.hazards||[])for(const s of h.databaseChecks||[]){
      if(!sourceComplete(s)||!['Supports hazard','Supports no-hazard conclusion','Conflicts with hazard'].includes(s.result))continue;
      records.push({cas:shared.join('; '),database:s.database,url:s.url,accessed:s.accessed,result:s.result,hazardType:h.type,recordedFor:{materialId:p.id,name:p.name,mixtureOrComponents:p.components||''},evidence:s.evidence});
    }
  }
  const seen=new Set();
  return records.filter(r=>{const k=r.url+'|'+r.hazardType;if(seen.has(k))return false;seen.add(k);return true;}).slice(0,limit);
}
