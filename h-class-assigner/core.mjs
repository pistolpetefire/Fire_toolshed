// H-Class Assigner core. Pure functions; no DOM, no network, no AI.
// It does NOT contain code tables. It calls the site's MAQ engine (maq-control-area/assets/maq-engine.js), passed in by the caller,
// so the thresholds, footnote increases and H-group rules stay in one place. Screening only: the engineer of record and AHJ decide.
export const SCHEMA='fireToolshed.hClassAssignment.v1';
export const TOOL_VERSION='0.1.0';
export const MODES=[['storage','Storage'],['closed','Closed-system use'],['open','Open-system use']];

const lc=s=>String(s??'').toLowerCase();
const num=v=>v===null||v===undefined||v===''?null:(Number.isFinite(Number(v))?Number(v):NaN);

// ---------- hazard text -> engine key (suggestion only; a person confirms) ----------
const ROMAN=/\b(ud|iv|iii|ii|v|i)\b/i;
export function mapHazard(h={}, physicalState='') {
  const text=lc(`${h.type||''} ${h.classification||''}`),state=lc(physicalState),A=[];
  const done=(key,assumptions=[])=>({key,status:assumptions.length?'assumed':'mapped',assumptions,reason:''});
  const fail=reason=>({key:null,status:'unmapped',assumptions:[],reason});
  const gasForm=()=>/liquef/.test(text+' '+state)?'liquefied':'gaseous';
  const solidOrLiquid=()=>/solid|powder|dust|crystal|granul|pellet/.test(state)?'solid':/liquid/.test(state)?'liquid':null;
  if(/no applicable code hazard|not applicable/.test(text))return fail('No code hazard; nothing to evaluate.');
  if(/dust/.test(text))return done('dust');
  if(/fiber|fibre/.test(text))return /baled/.test(text)?done('fiber-baled'):done('fiber-loose',['Loose fibers assumed (lower limit); confirm whether baled.']);
  if(/cryogenic/.test(text))return /flammable/.test(text)?done('cryo-flam'):/oxidiz/.test(text)?done('cryo-ox'):/inert|nitrogen|argon|helium/.test(text)?done('cryo-inert'):fail('Cryogenic type (flammable, oxidizing or inert) not stated.');
  if(/explosive/.test(text)){const d=text.match(/1\.([1-6])\s*(g)?/);if(!d)return fail('Explosive division (1.1 to 1.6) not stated.');return done(d[1]==='4'&&d[2]?'exp-1.4G':'exp-1.'+d[1]);}
  if(/flammable liquid/.test(text)&&!/gas/.test(text)){const c=text.match(/class\s*(ia|ib|ic)\b/)||text.match(/\b(ia|ib|ic)\b/);return c?done(c[1]==='ia'?'fl-IA':'fl-IBIC'):fail('Flammable liquid Class IA, IB or IC not stated.');}
  if(/combustible liquid/.test(text)){const c=text.match(/class\s*(iiib|iiia|ii)\b/)||text.match(/\b(iiib|iiia|ii)\b/);return c?done({iiib:'cl-IIIB',iiia:'cl-IIIA',ii:'cl-II'}[c[1]]):fail('Combustible liquid Class II, IIIA or IIIB not stated.');}
  if(/flammable solid/.test(text))return done('fsolid');
  if(/flammable gas/.test(text)){const liq=gasForm()==='liquefied',low=/low\s*bv|low burning|\b1b\b.*(low|10 cm)/.test(text);if(!low)A.push('Burning-velocity category not stated; High BV (lowest MAQ) assumed. Low BV exists in the 2024 tables only.');if(!/liquef|gaseous|\bgas\b/.test(state)&&!/liquef/.test(text))A.push('Gaseous form assumed; confirm gaseous vs liquefied.');return done(`fg-${liq?'liq':'gas'}-${low?'low':'high'}`,A);}
  if(/inert gas/.test(text))return done('inert-gas');
  if(/organic peroxide/.test(text)){const c=(text.replace('organic peroxide','').match(ROMAN)||[])[1];return c?done('op-'+c.toUpperCase()):fail('Organic peroxide class (UD, I to V) not stated.');}
  if(/oxidizing gas|oxidizer.*gas/.test(text))return done(gasForm()==='liquefied'?'oxgas-liq':'oxgas-gas');
  if(/oxidizer|oxidiser|oxidizing/.test(text)){const c=text.match(/class\s*([1-4])|\b([1-4])\b/);if(!c)return fail('Oxidizer class 1 to 4 not stated.');const n=c[1]||c[2];if(n==='4'){const k=solidOrLiquid();return k?done('ox-4-'+(k==='solid'?'s':'l')):fail('Class 4 oxidizer: physical state (solid or liquid) needed.');}return done('ox-'+n);}
  if(/pyrophoric/.test(text))return done(/gas/.test(text+' '+state)?'pyro-gas':'pyro-sl');
  if(/unstable/.test(text)){const c=text.match(/class\s*([1-4])|\b([1-4])\b/);if(!c)return fail('Unstable (reactive) class 1 to 4 not stated.');const n=c[1]||c[2];if(n==='1')return done('ur-1');return done(`ur-${n}-${/gas/.test(text+' '+state)?'gas':'sl'}`);}
  if(/water.?reactive/.test(text)){const c=text.match(/class\s*([1-3])|\b([1-3])\b/);return c?done('wr-'+(c[1]||c[2])):fail('Water-reactive class 1 to 3 not stated.');}
  const hazardGas=/highly toxic|toxic|corrosive/.test(text)&&/\bgas|gaseous|liquef/.test(text+' '+state);
  const family=/highly toxic/.test(text)?'ht':/toxic/.test(text)?'tox':/corrosive/.test(text)?'cor':null;
  if(family){if(hazardGas)return done(`${family}-${gasForm()==='liquefied'?'lg':'g'}`);const k=solidOrLiquid();return k?done(`${family}-${k==='solid'?'s':'l'}`):fail('Physical state (solid or liquid) needed to pick the table row.');}
  return fail('Hazard type is not one the MAQ tables list. Pick a row manually or leave out.');
}

// ---------- quantities: convert only within a family; never infer density ----------
const VOL={gal:1,gallon:1,gallons:1,l:0.2641720523581484,liter:0.2641720523581484,liters:0.2641720523581484,litre:0.2641720523581484,litres:0.2641720523581484,ml:0.0002641720523581484,qt:0.25,pt:0.125,'fl oz':1/128};
const MASS={lb:1,lbs:1,pound:1,pounds:1,kg:2.2046226218487757,g:0.0022046226218487757,oz:1/16};
const GAS={'cu ft':1,cf:1,scf:1,ft3:1,'cu ft (ntp)':1,m3:35.31466672148859};
export function engineUnitFamily(unit){return /gal/.test(unit)?'volume':/lb/.test(unit)?'mass':/cu ft/.test(unit)?'gas':'?';}
export function convertQuantity(value,fromUnit,engineUnit){
  const v=num(value);if(v===null)return {value:null,note:'unknown'};if(Number.isNaN(v)||v<0)return {value:NaN,note:'invalid'};
  const u=lc(fromUnit).trim(),fam=engineUnitFamily(engineUnit);
  if(!u)return {value:v,note:'No unit given; engine unit '+engineUnit+' assumed.',assumed:true};
  const table=fam==='volume'?VOL:fam==='mass'?MASS:fam==='gas'?GAS:{};
  if(table[u]!==undefined){const out=v*table[u];return {value:out,note:table[u]===1?'':`${v} ${fromUnit} converted to ${engineUnit}.`,converted:table[u]!==1};}
  const other=u in VOL?'volume':u in MASS?'mass':u in GAS?'gas volume':'unrecognized';
  return {value:undefined,note:other==='unrecognized'?`Unit "${fromUnit}" not recognized.`:`${fromUnit} is a ${other} unit but the table row uses ${engineUnit}. Converting needs density or gas data, which this tool does not infer.`};
}

// ---------- Assessor import ----------
export function rowsFromAssessor(engine,assessment,{edition}={}) {
  const rows=[],skipped=[];
  for(const m of assessment.materials||[]){
    const hazards=(m.hazards||[]).filter(h=>h&&h.type&&!/no applicable code hazard/i.test(h.type));
    if(!hazards.length){skipped.push({materialId:m.id,name:m.name,reason:'No code hazard recorded.'});continue;}
    const seen=new Set();
    for(const h of hazards){
      const map=mapHazard(h,m.physicalState),def=map.key?engine.byKey(map.key):null;
      const key=map.key&&def&&!(def.only&&def.only!==String(edition))?map.key:null;
      const dupe=key&&seen.has(key);if(key)seen.add(key);
      rows.push({source:{materialId:m.id,hazardType:h.type,hazardClass:h.classification,location:(m.location||'').trim()},name:m.name||m.id,area:(m.location||'').trim()||'Unassigned location',
        key:dupe?null:key,suggestion:map,storage:m.storage,closed:m.closedUse,open:m.openUse,unit:m.unit||'',cabinet:!!m.cabinet,cond:false,
        skip:dupe?'Duplicate row for the same table class on this material; counted once.':!key?(map.reason||'Row not available in '+edition+' tables.'):''});
    }
  }
  return {rows,skipped};
}

// ---------- assessment ----------
const fail=s=>{throw Error(s);};
export function validateInput(engine,input){
  if(!input||typeof input!=='object')fail('Input must be a JSON object.');
  const ed=String(input.project?.edition??'');if(!['2021','2024'].includes(ed))fail('project.edition must be "2021" or "2024".');
  if(!Array.isArray(input.areas)||!input.areas.length)fail('Add at least one control area.');
  const ids=new Set();
  for(const a of input.areas){
    if(!a.id||ids.has(a.id))fail('Each control area needs a unique id.');ids.add(a.id);
    if(!engine.STORIES.some(s=>s.id===a.story))fail(`Area "${a.name||a.id}": unknown story "${a.story}".`);
    for(const r of a.materials||[]){
      const def=engine.byKey(r.key);if(!def)fail(`Area "${a.name||a.id}": unknown material key "${r.key}".`);
      if(def.only&&def.only!==ed)fail(`Area "${a.name||a.id}": ${engine.label(def,ed)} exists only in the ${def.only} tables.`);
      for(const [k] of MODES){const v=num(r[k]);if(Number.isNaN(v)||(v!==null&&v<0))fail(`Area "${a.name||a.id}", ${r.name||r.key}: ${k} quantity must be a number of 0 or more, or blank if unknown.`);}
    }
  }
  return input;
}
const clone=x=>JSON.parse(JSON.stringify(x));
function engineProject(input,area,counts,overrides={}){
  const mats=(area.materials||[]).map(r=>({key:r.key,name:r.name,storage:num(r.storage)||0,closed:num(r.closed)||0,open:num(r.open)||0,cabinet:overrides.cabinetKeys?(overrides.cabinetKeys.has(r.key)||!!r.cabinet):!!r.cabinet,cond:!!r.cond}));
  return {edition:input.project.edition,sprinklered:overrides.sprinklered??!!input.project.sprinklered,story:area.story,controlAreas:counts[area.story]||1,materials:mats};
}
function drivers(res){
  const out=[];
  for(const g of res.groups){
    for(const [k,label] of MODES){const m=g.modes[k];if(m.maq.kind==='num'&&m.qty>0)out.push({key:g.key,material:g.label,mode:label,qty:m.qty,limit:m.maq.limit,ratio:m.qty/m.maq.limit,unit:g.unit,result:m.result});}
    if(g.aggregate.result!=='—'&&g.aggregate.maq.kind==='num')out.push({key:g.key,material:g.label,mode:'Aggregate use + storage (note b)',qty:g.aggregate.qty,limit:g.aggregate.maq.limit,ratio:g.aggregate.qty/g.aggregate.maq.limit,unit:g.unit,result:g.aggregate.result});
  }
  return out.sort((a,b)=>b.ratio-a.ratio);
}
function decisionOf(res){return {hRequired:res.decision.hRequired,groups:res.decision.groups||[],text:res.decision.text};}
function scenarios(engine,input,area,counts,res){
  const failing=res.groups.filter(g=>g.status==='FAIL'),out=[];
  if(!failing.length)return out;
  const test=(id,label,change,overrides)=>{const r=engine.evaluate(engineProject(input,area,counts,overrides));out.push({id,label,change,passes:!r.groups.some(g=>g.status==='FAIL')&&r.errors.length===0,decision:decisionOf(r)});};
  const spr=!!input.project.sprinklered;
  const hasNoteE=key=>{const m=engine.byKey(key);return ['storage','closed','open'].some(k=>String(m[k][1]||'').includes('e'));};
  const cabKeys=new Set(failing.filter(g=>hasNoteE(g.key)&&!g.cabinet).map(g=>g.key));
  if(!spr)test('sprinkler','Sprinkler the building throughout (903.3.1.1)','Applies note d (+100%) and unlocks note f/g rows.',{sprinklered:true});
  if(cabKeys.size)test('cabinets','Store the exceeding materials in approved cabinets / gas cabinets / exhausted enclosures','Applies note e (+100%) to: '+[...cabKeys].map(k=>failing.find(g=>g.key===k).label).join('; ')+'. Cabinets must be approved for the material and every row of the class must be in them.',{cabinetKeys:cabKeys});
  if(!spr&&cabKeys.size)test('both','Sprinklers and approved cabinets together','Notes d and e apply cumulatively.',{sprinklered:true,cabinetKeys:cabKeys});
  // quantity reduction and control-area splitting are arithmetic on the engine's own limits
  const red=[],split=[];
  for(const g of failing){
    const ds=drivers({groups:[g]}).filter(d=>d.result==='FAIL');if(!ds.length)continue;
    const worst=ds[0];
    for(const d of ds)red.push(`${g.label}: ${d.mode} limit ${fmt(d.limit)} ${d.unit}; entered ${fmt(d.qty)} (${Math.round(d.ratio*100)}% of limit).`);
    split.push({label:g.label,areasNeeded:Math.ceil(worst.ratio-1e-9)});
  }
  out.push({id:'reduce',label:'Reduce quantities in this control area',change:red.join(' '),passes:true,arithmetic:true,decision:{hRequired:false,groups:[],text:'Stay at or under these limits in this control area.'}});
  const story=engine.STORIES.find(s=>s.id===area.story),need=Math.max(...split.map(s=>s.areasNeeded),1),have=counts[area.story]||1;
  out.push({id:'split',label:'Split the inventory across more control areas',change:`Each control area has its own limits. The largest exceedance needs about ${need} control areas for ${split.map(s=>s.label).join('; ')}. This story allows ${story.max} (now ${have} in this model); each control area also needs ${story.hr||'the tabulated'}-hour fire barrier separation (Table 5003.8.3.2). Verify the table row and any per-area percentages in the adopted edition.`,passes:have-1+need<=story.max,arithmetic:true,decision:{hRequired:false,groups:[],text:have-1+need<=story.max?'Feasible within the control-area count for this story.':'Would exceed the control-area count for this story.'}});
  return out;
}
const fmt=n=>Number.isFinite(n)?(Math.abs(n)>=100?Math.round(n):Math.round(n*100)/100).toLocaleString('en-US'):String(n);
export {fmt};

export function assess(engine,input){
  validateInput(engine,input);
  const counts={};for(const a of input.areas)counts[a.story]=(counts[a.story]||0)+1;
  const assumptions=[...(input.assumptions||[])],results=[];
  for(const area of input.areas){
    const res=engine.evaluate(engineProject(input,area,counts));
    const unknown=[];
    for(const r of area.materials||[])for(const [k,label] of MODES)if(num(r[k])===null)unknown.push(`${r.name||r.key}: ${label.toLowerCase()} quantity unknown`);
    const review=res.groups.filter(g=>g.status==='REVIEW').map(g=>`${g.label}: table has no numeric limit (NA or not tabulated); needs engineer review`);
    const triggered=res.groups.some(g=>g.status==='FAIL');
    const hasZeroMaterials=!(area.materials||[]).length;
    const status=res.errors.length&&!triggered?'ERROR':triggered?'GROUP H TRIGGERED':(unknown.length||review.length||hasZeroMaterials)?'UNRESOLVED':'WITHIN MAQ';
    const unresolvedList=[...unknown,...review,...(hasZeroMaterials?['No materials entered for this control area']:[])];
    const decision=status==='UNRESOLVED'?{hRequired:null,groups:[],text:`No Group H is triggered by the quantities entered so far, but ${unresolvedList.length} item(s) are unknown or need review, so this is not a conclusion that Group H is avoided.`}:decisionOf(res);
    results.push({id:area.id,name:area.name||area.id,story:area.story,status,decision,errors:res.errors,warnings:res.warnings,unresolved:unresolvedList,drivers:drivers(res),groups:res.groups.map(g=>({key:g.key,label:g.label,table:g.table,status:g.status,hGroup:g.hGroup,modes:Object.fromEntries(MODES.map(([k])=>[k,{qty:g.modes[k].qty,limit:g.modes[k].maq.kind==='num'?g.modes[k].maq.limit:g.modes[k].maq.kind,result:g.modes[k].result,why:g.modes[k].maq.why}])),unit:g.unit})),controlAreaCheck:{story:res.controlAreas.story.label,count:res.controlAreas.count,max:res.controlAreas.max,ok:res.controlAreas.ok,fireBarrierHours:res.controlAreas.hr},scenarios:scenarios(engine,input,area,counts,res)});
  }
  const union=[...new Set(results.flatMap(r=>r.decision.groups))].sort();
  const triggered=results.filter(r=>r.status==='GROUP H TRIGGERED');
  return {schema:SCHEMA,tool:{name:'H-Class Assigner',version:TOOL_VERSION,engineVersion:engine.VERSION},project:input.project,
    summary:{areas:results.length,triggered:triggered.length,unresolved:results.filter(r=>r.status==='UNRESOLVED').length,groupsTriggered:union,
      note:union.length>1?'More than one Group H is triggered. This tool does not choose a controlling group; classification of mixed hazards (IBC Section 508 and related provisions) is for the engineer of record.':union.length?'':'No Group H triggered by the entered, known quantities.'},
    areas:results,assumptions,
    limits:['Screening only: engineer of record and AHJ decide classification.','Quantities left blank are unknown and are never treated as zero; a triggered Group H stands even if other quantities are unknown, but "within MAQ" is reported only when every quantity is known.','Values come from the MAQ engine for the selected edition; amendments and local rules are not loaded.']};
}

// Build an assessment input from reviewed import rows (see rowsFromAssessor). Rows with no table row are listed as not evaluated.
export function inputFromRows(engine,rows,{project,story='A1'}){
  const areas=new Map(),assumptions=[];
  for(const r of rows){
    const label=`${r.name} (${r.source?.hazardType||''}${r.source?.hazardClass?' '+r.source.hazardClass:''})`;
    if(r.skip||!r.key){assumptions.push(`Not evaluated: ${label}: ${r.skip||'no table row selected'}`);continue;}
    const def=engine.byKey(r.key),q={};
    for(const k of ['storage','closed','open']){
      const c=convertQuantity(r[k],r.unit,def.unit);
      q[k]=c.value===undefined||Number.isNaN(c.value)||c.value===null?null:Math.round(c.value*1e4)/1e4;
      if(c.value===undefined||Number.isNaN(c.value))assumptions.push(`${label}: ${k} quantity left unknown. ${c.note}`);
      else if(c.note&&c.note!=='unknown')assumptions.push(`${label}: ${c.note}`);
    }
    for(const a of r.suggestion?.assumptions||[])assumptions.push(`${label}: ${a}`);
    const name=r.area||'Unassigned location';
    if(!areas.has(name))areas.set(name,{id:'CA-'+(areas.size+1),name,story,materials:[]});
    areas.get(name).materials.push({key:r.key,name:r.name,...q,cabinet:!!r.cabinet,cond:!!r.cond,source:r.source});
  }
  return {project,areas:[...areas.values()],assumptions};
}
export const EXAMPLE_INPUT={project:{name:'Example lab',edition:'2024',sprinklered:true,notes:'Synthetic example; not a real project.'},areas:[
  {id:'CA-1',name:'Room 101 solvent storage',story:'A1',materials:[{key:'fl-IBIC',name:'Solvent (Class IB)',storage:300,closed:0,open:5,cabinet:false,cond:false}]},
  {id:'CA-2',name:'Room 102 chemical prep',story:'A1',materials:[{key:'cor-l',name:'Acid',storage:200,closed:20,open:null,cabinet:false,cond:false}]}],assumptions:[]};
