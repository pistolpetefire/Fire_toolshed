import {groupById,inGroup} from './groups.mjs';
export function matches(tool,{query='',task='',discipline='',group=''}={}) {
 const words=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
 const text=[tool.name,tool.description,...tool.keywords,...tool.disciplines,tool.task].join(' ').toLowerCase();
 return (!task||tool.task===task)&&(!discipline||tool.disciplines.includes(discipline))&&(!group||inGroup(tool,group))&&words.every(w=>text.includes(w));
}
if(typeof document!=='undefined'){
 const data=JSON.parse(document.querySelector('#catalog-data').textContent),form=document.querySelector('#filters');
 const results=document.querySelector('#results');
 const params=new URLSearchParams(location.search);for(const key of ['query','task','discipline','group'])if(params.has(key)&&form.elements[key])form.elements[key].value=params.get(key);
 if(!groupById(form.elements.group.value))form.elements.group.value='';
 function render(){
  const filters=Object.fromEntries(new FormData(form));let n=0;const shown=new Set();
  for(const tool of data.tools){const show=matches(tool,filters);const el=document.getElementById('tool-'+tool.id);if(el)el.hidden=!show;if(show){n++;shown.add(tool.task);}}
  document.querySelectorAll('.category-section').forEach(s=>{s.hidden=!shown.has(s.dataset.task);});
  const g=groupById(filters.group),label=g?g.label:(filters.task==='Calculate'?'Calculators':filters.task);
  document.querySelector('#count').textContent=(label?`${label}: `:'')+`${n} tool${n===1?'':'s'}`;
  document.querySelector('#empty').hidden=n!==0;
  // Mark the category button that matches the current filter.
  document.querySelectorAll('.quick-links a[data-group],.quick-links a[data-task]').forEach(a=>{
   const on=a.dataset.group?a.dataset.group===filters.group:(!filters.group&&a.dataset.task===filters.task);
   if(on)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current');
  });
  const query=new URLSearchParams(Object.entries(filters).filter(([,v])=>v));
  history.replaceState(null,'',location.pathname+(query.size?'?'+query:'')+location.hash);
 }
 function show(){render();history.replaceState(null,'',location.pathname+location.search+'#results');results.scrollIntoView({behavior:'smooth',block:'start'});}
 form.addEventListener('input',render);form.addEventListener('submit',e=>e.preventDefault());
 document.querySelector('#reset').onclick=()=>{form.reset();form.elements.group.value='';render();};
 // Category buttons filter the list in place and bring the results into view.
 // Each one is also a plain link (./?group=... or ./?task=...), so it still works if this script does not run.
 document.querySelectorAll('a[data-group]').forEach(a=>a.addEventListener('click',e=>{
  e.preventDefault();form.reset();form.elements.group.value=a.dataset.group;show();
 }));
 document.querySelectorAll('a[data-task]').forEach(a=>a.addEventListener('click',e=>{
  e.preventDefault();form.reset();form.elements.group.value='';form.elements.task.value=a.dataset.task;show();
 }));
 render();
 if(location.hash==='#results')requestAnimationFrame(()=>results.scrollIntoView({block:'start'}));
}
