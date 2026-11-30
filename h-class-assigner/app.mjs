import {assess,rowsFromAssessor,inputFromRows,mapHazard,EXAMPLE_INPUT,MODES,fmt,SCHEMA} from './core.mjs';
const engine=window.MAQEngine,$=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state={project:{name:'',edition:'2024',sprinklered:true,notes:''},areas:[],assumptions:[]};
let pending=null; // import rows awaiting mapping review
let msg='';
const num=v=>v===''||v===null||v===undefined?null:Number(v);
const storyOptions=sel=>engine.STORIES.map(s=>`<option value="${s.id}" ${s.id===sel?'selected':''}>${esc(s.label)}</option>`).join('');
const keyOptions=(sel,withSkip)=>(withSkip?`<option value="">Skip (not evaluated)</option>`:'')+engine.materialsFor(state.project.edition).map(m=>`<option value="${m.key}" ${m.key===sel?'selected':''}>${esc(engine.label(m,state.project.edition))} [${esc(m.unit)}]</option>`).join('');
const newId=()=>'CA-'+(state.areas.reduce((n,a)=>Math.max(n,Number(String(a.id).replace(/\D/g,''))||0),0)+1);

function drawProject(){
  const p=state.project;
  $('#project').innerHTML=`<label>Project name<input data-p="name" value="${esc(p.name)}"></label>
  <label>Code edition<select data-p="edition"><option ${p.edition==='2024'?'selected':''}>2024</option><option ${p.edition==='2021'?'selected':''}>2021</option></select></label>
  <label><input type="checkbox" data-p="sprinklered" ${p.sprinklered?'checked':''} style="display:inline;width:auto"> Building sprinklered throughout (903.3.1.1)</label>
  <label>Notes<input data-p="notes" value="${esc(p.notes)}"></label>`;
  $('#default-story').innerHTML=storyOptions($('#default-story').value||'A1');
}
function drawAreas(){
  $('#areas').innerHTML=state.areas.length?state.areas.map((a,i)=>`<div class="area" data-a="${i}">
   <div class="area-head"><label>Control area name<input data-f="name" value="${esc(a.name)}"></label><label>Story<select data-f="story">${storyOptions(a.story)}</select></label><button data-act="remove-area">Remove area</button></div>
   <table><thead><tr><th>Table row</th><th>Material</th><th>Storage</th><th>Closed use</th><th>Open use</th><th>Cabinet</th><th>Special condition</th><th></th></tr></thead><tbody>
   ${a.materials.map((r,j)=>{const def=engine.byKey(r.key);return `<tr data-m="${j}"><td><select data-f="key">${keyOptions(r.key)}</select><div class="note">${def?esc(def.unit):''}</div></td><td><input data-f="name" value="${esc(r.name)}"></td>
   ${MODES.map(([k])=>`<td><input data-f="${k}" type="number" min="0" step="any" value="${r[k]===null||r[k]===undefined?'':r[k]}" placeholder="unknown"></td>`).join('')}
   <td><input type="checkbox" data-f="cabinet" ${r.cabinet?'checked':''} style="width:auto"></td>
   <td>${def?.condLabel?`<label><input type="checkbox" data-f="cond" ${r.cond?'checked':''} style="display:inline;width:auto"> ${esc(def.condLabel)}</label>`:'<span class="note">n/a</span>'}</td>
   <td><button data-act="remove-row">Remove</button></td></tr>`;}).join('')}</tbody></table>
   <button data-act="add-row">Add material row</button></div>`).join(''):'<p class="note">No control areas yet. Add one, import an Assessor file, or load the example.</p>';
}
function drawMapping(){
  if(!pending){$('#mapping').innerHTML=msg?`<p class="note">${esc(msg)}</p>`:'';return;}
  const p=pending;
  $('#mapping').innerHTML=`<div class="card"><h3>Review the suggested table rows</h3>
  <p class="note">${p.rows.length} hazard rows from ${esc(p.fileName)}. ${p.skipped.length} material(s) have no code hazard and are left out. Rows marked &ldquo;assumed&rdquo; need your confirmation. Units convert only within mass, liquid volume or gas volume.</p>
  <table><thead><tr><th>Material</th><th>Hazard</th><th>Control area</th><th>Table row</th><th>Storage / closed / open</th><th>Notes</th></tr></thead><tbody>
  ${p.rows.map((r,i)=>`<tr data-r="${i}"><td>${esc(r.name)}</td><td>${esc(r.source.hazardType)} ${esc(r.source.hazardClass||'')}</td><td><input data-rf="area" value="${esc(r.area)}"></td>
  <td><select data-rf="key">${keyOptions(r.key,true)}</select></td><td>${[r.storage,r.closed,r.open].map(v=>v===null||v===undefined?'unknown':esc(v)).join(' / ')} ${esc(r.unit)}</td>
  <td class="note">${r.suggestion.status==='assumed'?'<b>assumed</b>: '+esc(r.suggestion.assumptions.join(' ')):''}${r.skip?esc(r.skip):''}${r.suggestion.status==='unmapped'&&!r.skip?esc(r.suggestion.reason):''}</td></tr>`).join('')}</tbody></table>
  <div class="actions"><button id="build" class="primary">Build control areas</button><button id="cancel-map">Cancel</button></div></div>`;
}
function badge(status){const c={'GROUP H TRIGGERED':'s-trig','WITHIN MAQ':'s-ok','UNRESOLVED':'s-unres',ERROR:'s-err'}[status]||'s-err';return `<span class="badge ${c}">${esc(status)}</span>`;}
let lastResult=null,lastError='';
function compute(){
  lastResult=null;lastError='';
  if(!state.areas.length)return;
  try{lastResult=assess(engine,{...state,areas:state.areas.map(a=>({...a,materials:a.materials.map(r=>({...r,storage:num(r.storage),closed:num(r.closed),open:num(r.open)}))}))});}catch(e){lastError=e.message;}
}
function drawResults(){
  const box=$('#results');
  if(lastError){box.innerHTML=`<p class="err">${esc(lastError)}</p>`;return;}
  if(!lastResult){box.innerHTML='<p class="note">Results appear here once a control area has materials.</p>';return;}
  const r=lastResult,s=r.summary;
  box.innerHTML=`<div class="card"><h3>Summary</h3><p>${s.triggered} of ${s.areas} control area(s) trigger Group H${s.groupsTriggered.length?': <b>'+esc(s.groupsTriggered.join(', '))+'</b>':''}. ${s.unresolved} unresolved.</p>${s.note?`<p class="note">${esc(s.note)}</p>`:''}</div>`+
  r.areas.map(a=>`<div class="card"><h3>${esc(a.name)} ${badge(a.status)}</h3><p>${esc(a.decision.text)}</p>
   ${a.errors.map(e=>`<p class="err">${esc(e)}</p>`).join('')}${a.warnings.map(e=>`<p class="note">${esc(e)}</p>`).join('')}
   ${a.unresolved.length?`<p><b>Unresolved:</b> ${a.unresolved.map(esc).join('; ')}</p>`:''}
   ${a.drivers.length?`<table><thead><tr><th>Driver (largest first)</th><th>Mode</th><th>Entered</th><th>Limit</th><th>% of limit</th><th></th></tr></thead><tbody>${a.drivers.map(d=>`<tr><td>${esc(d.material)}</td><td>${esc(d.mode)}</td><td>${fmt(d.qty)} ${esc(d.unit)}</td><td>${fmt(d.limit)} ${esc(d.unit)}</td><td>${Math.round(d.ratio*100)}%</td><td><div class="bar"><i class="${d.ratio>1?'over':''}" style="width:${Math.min(100,d.ratio*100)}%"></i></div></td></tr>`).join('')}</tbody></table>`:''}
   ${a.groups.filter(g=>g.hGroup).map(g=>`<p class="note"><b>${esc(g.label)}</b> &rarr; ${esc(g.hGroup.group)}: ${esc(g.hGroup.basis)}</p>`).join('')}
   <p class="note">Control areas on this story (${esc(a.controlAreaCheck.story)}): ${a.controlAreaCheck.count} of ${a.controlAreaCheck.max} allowed; fire barrier hours per table: ${esc(a.controlAreaCheck.fireBarrierHours??'n/a')}.</p>
   ${a.scenarios.length?`<h4>What would fix it</h4><ul>${a.scenarios.map(x=>`<li><b>${esc(x.label)}</b>${x.arithmetic?'':x.passes?' &mdash; clears Group H':' &mdash; does not clear it'}.<div class="note">${esc(x.change)}</div></li>`).join('')}</ul>`:''}</div>`).join('')+
  `<div class="card"><h3>Assumptions and limits</h3><ul>${[...r.assumptions,...r.limits].map(x=>`<li class="note">${esc(x)}</li>`).join('')}</ul></div>`;
}
function refresh(){drawProject();drawAreas();drawMapping();compute();drawResults();}
function download(name,type,data){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);}

// ---- events
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.dataset.p){const v=t.type==='checkbox'?t.checked:t.value;state.project[t.dataset.p]=v;if(t.dataset.p==='edition'&&state.areas.some(a=>a.materials.some(r=>engine.byKey(r.key)?.only&&engine.byKey(r.key).only!==v)))msg='Some rows exist only in the other edition; change them or the results will show an error.';refresh();return;}
  const area=t.closest('[data-a]');
  if(area&&t.dataset.f){const a=state.areas[+area.dataset.a],row=t.closest('[data-m]');
    if(row){const r=a.materials[+row.dataset.m];r[t.dataset.f]=t.type==='checkbox'?t.checked:(MODES.some(([k])=>k===t.dataset.f)?num(t.value):t.value);if(t.dataset.f==='key')r.cond=false;}
    else a[t.dataset.f]=t.value;
    refresh();return;}
  const pr=t.closest('[data-r]');
  if(pr&&t.dataset.rf){pending.rows[+pr.dataset.r][t.dataset.rf]=t.value;if(t.dataset.rf==='key')pending.rows[+pr.dataset.r].skip=t.value?'':'Skipped by reviewer.';return;}
});
document.addEventListener('click',e=>{
  const t=e.target,act=t.dataset?.act,area=t.closest?.('[data-a]');
  if(act==='add-row'){state.areas[+area.dataset.a].materials.push({key:engine.materialsFor(state.project.edition)[0].key,name:'',storage:null,closed:null,open:null,cabinet:false,cond:false});refresh();}
  if(act==='remove-row'){state.areas[+area.dataset.a].materials.splice(+t.closest('[data-m]').dataset.m,1);refresh();}
  if(act==='remove-area'){state.areas.splice(+area.dataset.a,1);refresh();}
  if(t.id==='add-area'){state.areas.push({id:newId(),name:'Control area '+(state.areas.length+1),story:$('#default-story').value||'A1',materials:[]});refresh();}
  if(t.id==='load-example'){state={...structuredClone(EXAMPLE_INPUT)};pending=null;msg='';refresh();}
  if(t.id==='clear'){state={project:{name:'',edition:'2024',sprinklered:true,notes:''},areas:[],assumptions:[]};pending=null;msg='';refresh();}
  if(t.id==='cancel-map'){pending=null;refresh();}
  if(t.id==='build'){const built=inputFromRows(engine,pending.rows.map(r=>({...r,skip:r.key?'':r.skip||'No table row selected.'})),{project:state.project,story:$('#default-story').value||'A1'});
    state.areas=built.areas;state.assumptions=built.assumptions;pending=null;msg=`Built ${built.areas.length} control area(s). Review the assumptions at the bottom of the result.`;refresh();}
  if(t.id==='print')window.print();
  if(t.id==='to-h-reqs'){if(!lastResult)return;try{localStorage.setItem('fireToolshed.hHandoff.v1',JSON.stringify(lastResult));}catch{download('H-Class_Assignment.json','application/json',JSON.stringify({...lastResult,input:state},null,2));}location.href='../h-occupancy-requirements/';return;}
  if(t.id==='export-json'){if(!lastResult)return;download('H-Class_Assignment.json','application/json',JSON.stringify({...lastResult,input:state},null,2));}
  if(t.id==='export-xlsx'){if(!lastResult)return;const X=window.XLSX;if(!X){msg='Spreadsheet library did not load. Reload and retry.';drawMapping();return;}
    const r=lastResult,wb=X.utils.book_new(),add=(n,rows)=>X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(rows),n);
    add('Summary',[['H-Class Assigner (screening only)'],['Project',r.project.name],['Edition',r.project.edition],['Sprinklered',r.project.sprinklered?'Yes':'No'],['Groups triggered',r.summary.groupsTriggered.join(', ')||'None'],['Note',r.summary.note],[],['Control area','Story','Status','Groups','Decision'],...r.areas.map(a=>[a.name,a.story,a.status,a.decision.groups.join(', '),a.decision.text])]);
    add('Materials',[['Control area','Table row','Mode','Entered','Limit','Result','Unit','How the limit was set'],...r.areas.flatMap(a=>a.groups.flatMap(g=>MODES.map(([k,l])=>[a.name,g.label,l,g.modes[k].qty,g.modes[k].limit,g.modes[k].result,g.unit,(g.modes[k].why||[]).join('; ')])))]);
    add('Drivers',[['Control area','Material','Mode','Entered','Limit','% of limit','Unit'],...r.areas.flatMap(a=>a.drivers.map(d=>[a.name,d.material,d.mode,d.qty,d.limit,Math.round(d.ratio*100),d.unit]))]);
    add('Fix-it options',[['Control area','Option','Clears Group H?','Details'],...r.areas.flatMap(a=>a.scenarios.map(s=>[a.name,s.label,s.arithmetic?'See details':s.passes?'Yes':'No',s.change]))]);
    add('Assumptions',[['Assumption or limit'],...[...r.assumptions,...r.limits].map(x=>[x]),...r.areas.flatMap(a=>a.unresolved.map(u=>[a.name+': '+u]))]);
    download('H-Class_Assignment.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',X.write(wb,{bookType:'xlsx',type:'array'}));}
});
$('#import-assessor').addEventListener('change',async e=>{
  const f=e.target.files[0];if(!f)return;
  try{const a=JSON.parse(await f.text());if(!Array.isArray(a.materials))throw Error('Not a Hazardous Materials Assessor file (no materials array).');
    const {rows,skipped}=rowsFromAssessor(engine,a,{edition:state.project.edition});
    if(!state.project.name&&a.project?.name)state.project.name=a.project.name;
    pending={rows,skipped,fileName:f.name};msg='';}catch(err){pending=null;msg='Could not import: '+err.message;}
  e.target.value='';refresh();
});
$('#import-saved').addEventListener('change',async e=>{
  const f=e.target.files[0];if(!f)return;
  try{const j=JSON.parse(await f.text()),s=j.input||j;if(!s.project||!Array.isArray(s.areas))throw Error('Not an H-Class Assigner file.');state={project:s.project,areas:s.areas,assumptions:s.assumptions||[]};pending=null;msg='';}catch(err){msg='Could not open: '+err.message;}
  e.target.value='';refresh();
});
if(!engine){document.body.insertAdjacentHTML('afterbegin','<p class="err" style="padding:12px">The MAQ engine did not load, so nothing can be calculated. Reload the page.</p>');}
else refresh();
