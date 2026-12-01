// Deterministic consistency checks on a material's classification record. They never change data and never block review:
// each returns a plain-language warning for the reviewer. Code boundaries mentioned here are screening prompts; the reviewer verifies them against the adopted edition.
import {validCas,casTokens} from './cas.mjs?v=20261130e';

const lc=s=>String(s??'').toLowerCase();
const STATE_WORDS={liquid:/liquid/,solid:/solid|powder|dust|crystal|granul|pellet|flake/,gas:/\bgas|vapou?r|aerosol/};
const HAZARD_STATE=[
  [/\b(?:flammable|combustible)\s+liquid/i,'liquid','liquid'],
  [/\b(?:flammable|combustible|oxidizing)\s+solid|\bcombustible\s+(?:dust|fiber)/i,'solid','solid'],
  [/\b(?:flammable|toxic|highly toxic|oxidizing|corrosive|pyrophoric|compressed)\s+gas/i,'gas','gas']
];
const HOSTS=[[/pubchem/i,/(^|\.)ncbi\.nlm\.nih\.gov$/i,'PubChem'],[/niosh|pocket guide|cdc/i,/(^|\.)cdc\.gov$/i,'CDC/NIOSH'],[/cameo/i,/(^|\.)noaa\.gov$/i,'CAMEO Chemicals']];

function flashPointF(text) {
  const m=/flash\s*point[^0-9\-−]{0,40}([\-−]?\d+(?:\.\d+)?)\s*(?:°|deg(?:rees?)?\s*)?\s*([CF])\b/i.exec(String(text??''));
  if(!m)return null;const v=Number(m[1].replace('−','-'));if(!Number.isFinite(v))return null;
  return /c/i.test(m[2])?v*9/5+32:v;
}

export function semanticChecks(r) {
  const out=[],state=lc(r.physicalState),linked=new Set(r.sdsIds||[]);
  for(const c of casTokens(r.cas))if(!validCas(c))out.push(`CAS ${c} fails the check-digit test; it may be a typo or a misread.`);
  for(const h of r.hazards||[]){
    const label=(h.type||'Hazard').trim()||'Hazard',kind=`${h.type||''} ${h.classification||''}`;
    if(state)for(const [re,key] of HAZARD_STATE)if(re.test(kind)&&!STATE_WORDS[key].test(state)&&!/liquefied|cryogenic|compressed|dissolved/.test(state))out.push(`${label}: hazard family expects a ${key}, but the physical state is "${r.physicalState}". Confirm the state or the classification.`);
    const fp=flashPointF(h.sdsEvidence);
    if(fp!==null){
      if(/\bflammable\s+liquid/i.test(kind)&&fp>=100)out.push(`${label}: evidence cites a flash point of about ${Math.round(fp)} °F, which is not below the 100 °F (37.8 °C) flammable/combustible boundary used in IBC, IFC and NFPA 30 definitions. Verify against the adopted edition.`);
      if(/\bcombustible\s+liquid/i.test(kind)&&fp<100)out.push(`${label}: evidence cites a flash point of about ${Math.round(fp)} °F, which is below the 100 °F (37.8 °C) flammable/combustible boundary. Verify against the adopted edition.`);
    }
    const ev=String(h.sdsEvidence||'').trim();
    if(ev&&!/\bsection\b|\bsec\.|§|\bpage\b|\bpp?\.\s*\d/i.test(ev))out.push(`${label}: SDS evidence does not cite a section or page.`);
    for(const id of new Set(ev.match(/SDS-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi)||[]))if(!linked.has(id))out.push(`${label}: evidence cites ${id}, which is not linked to this material. Possible mix-up between SDSs.`);
    for(const s of h.databaseChecks||[]){
      let host='';try{host=new URL(s.url).hostname;}catch{continue;}
      for(const [nameRe,hostRe,name] of HOSTS)if(nameRe.test(s.database||'')&&!hostRe.test(host))out.push(`${label}: database "${s.database}" is recorded with a link to ${host}, not a ${name} address. Check that the record is real.`);
    }
  }
  return out;
}
