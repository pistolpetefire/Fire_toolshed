// Pure workspace operations. Source documents, product analysis and located
// inventory have independent identities; an SDS is never a quantity statement.
import {validateSources} from './databases.mjs?v=20261130i';
import {mergeSameHazards} from './auto-rules.mjs?v=20261215a';
export const WORKSPACE_SCHEMA = 'fireToolshed.sdsWorkspace.v1';
export const OWNER_COLUMNS = {
  inventoryId:'Inventory ID', materialId:'Material ID', product:'Product', manufacturer:'Manufacturer', productNumber:'Product number', sdsRevision:'SDS revision',
  onSite:'On site', building:'Building', room:'Room', controlArea:'Control area', process:'Process / use', quantityBasis:'Quantity basis',
  containerCount:'Container count', containerSize:'Container size', containerUnit:'Container unit', contentsBasis:'Contents basis', containerAllocation:'Container allocation',
  storage:'Storage quantity', closedUse:'Closed-use quantity', openUse:'Open-use quantity', totalQuantity:'Owner total', unit:'Quantity unit', confirmedBy:'Confirmed by', confirmedAt:'Confirmation date', notes:'Notes', sourceFile:'Source file'
};
const copy = x => structuredClone(x);
const text = x => String(x ?? '').trim();
const norm = x => text(x).toLowerCase().replace(/\s+/g,' ');
const keyText = x => norm(x);
const fail = message => { throw Error(message); };
export const now = () => new Date().toISOString();
export const uid = prefix => prefix + '-' + crypto.randomUUID();
export function hashKey(s) { let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0).toString(16).padStart(8,'0'); }
export function freshWorkspace(project={}) {
  return {schema:WORKSPACE_SCHEMA,id:uid('WS'),revision:0,createdAt:now(),project:{name:'',number:'',basis:'IBC Chapter 3',edition:'',reviewer:'',jurisdiction:'',occupancy:'',stories:'',sprinkler:'',floor:'',controlAreaNotes:'',...project},sources:[],products:[],inventory:[],receipts:[],packages:[],batches:[],imports:[],audit:[]};
}
export function touch(w,type,detail) { w.revision++;w.audit.push({id:uid('EVENT'),at:now(),type,detail}); }
export function validateWorkspace(w) {
  if(w?.schema!==WORKSPACE_SCHEMA||!w.id||!Number.isSafeInteger(w.revision)||w.revision<0||!w.project)fail('Unsupported SDS workspace.');
  for(const k of ['sources','products','inventory','receipts','packages','batches','imports','audit'])if(!Array.isArray(w[k]))fail('Missing workspace '+k+'.');
  const unique=(rows,label)=>{const ids=new Set();for(const r of rows){if(typeof r.id!=='string'||!r.id||ids.has(r.id))fail('Invalid or duplicate '+label+' ID.');ids.add(r.id);}return ids;};
  for(const k of Object.keys(freshWorkspace().project))if(typeof w.project[k]!=='string')fail('Invalid project '+k);
  if(!['IBC Chapter 3','NFPA 400'].includes(w.project.basis))fail('Invalid code basis.');
  const sources=unique(w.sources,'source'),products=unique(w.products,'material');unique(w.inventory,'inventory');unique(w.receipts,'receipt');unique(w.packages,'package');unique(w.batches,'batch');
  for(const s of w.sources){if(!/^[a-f0-9]{64}$/.test(s.sha256)||!Array.isArray(s.pages)||!Array.isArray(s.segments)||typeof s.name!=='string'||!Number.isFinite(s.bytes)||s.bytes<0||!Number.isSafeInteger(s.pageCount)||s.pageCount<0)fail('Invalid source fingerprint or pages.');}
  for(const p of w.products){for(const k of Object.keys(newProduct('',''))){if(typeof newProduct('','')[k]==='string'&&typeof p[k]!=='string')fail('Invalid material '+k);}for(const h of p.hazards||[]){validateSources(h);for(const k of ['type','classification','sdsEvidence','codeReference','rationale'])if(typeof h[k]!=='string')fail('Invalid hazard '+k);}if(!Array.isArray(p.sdsIds)||p.sdsIds.some(id=>!sources.has(id))||!Array.isArray(p.hazards)||!Array.isArray(p.questions))fail('Material has invalid sources/analysis.');if(p.sourceId&&!sources.has(p.sourceId))fail('Unknown material source.');}
  for(const r of w.inventory){if(!products.has(r.materialId))fail('Inventory refers to an unknown material.');for(const k of ['storage','closedUse','openUse','totalQuantity'])if(r[k]!==null&&(typeof r[k]!=='number'||!Number.isFinite(r[k])||r[k]<0))fail('Inventory quantity must be nonnegative or unknown.');}
  return w;
}
export function newProduct(id,name,sdsIds=[]) {
  return {id,name,manufacturer:'',productNumber:'',sdsRevision:'',cas:'',physicalState:'',components:'',concentration:'',ph:'',incompatibilities:'',generalNotes:'',storageInformation:'',sdsIds,hazards:[],questions:[],reviewedBy:'',reviewedAt:'',identityStatus:'Proposed',readingStatus:'Needs reading',sourceId:'',pageStart:null,pageEnd:null};
}
export function newPackage(w,name) {const p={id:uid('PKG'),name:text(name)||'SDS package',at:now(),status:'Receiving'};w.packages.push(p);touch(w,'Package received',p.id);return p;}
export function receipt(w,packageId,path,outcome,reason='',sourceId='') {
  const r={id:uid('RECEIPT'),packageId,path,outcome,reason,sourceId,at:now()};w.receipts.push(r);return r;
}
export function registerSource(w,meta,packageId,path) {
  const existing=w.sources.find(s=>s.sha256===meta.sha256);
  if(existing){receipt(w,packageId,path,'Exact duplicate','Same SHA-256; original source retained.',existing.id);touch(w,'Duplicate received',existing.id);return {source:existing,duplicate:true};}
  const source={id:uid('SDS'),name:meta.name,sha256:meta.sha256,bytes:meta.bytes,packageId,path,pageCount:0,pages:[],segments:[],status:'Received',error:'',at:now()};
  w.sources.push(source);receipt(w,packageId,path,'Registered','Source saved; reading pending.',source.id);touch(w,'Source registered',source.id);return {source,duplicate:false};
}
export function setExtractedPages(w,sourceId,pages) {
  const s=w.sources.find(s=>s.id===sourceId);if(!s)fail('Unknown source.');
  s.pages=pages.map((p,i)=>({number:i+1,text:text(p.text),needsOcr:!text(p.text)||text(p.text).length<60||(!!p.ocr&&p.confidence<60),...(p.ocr?{ocr:true}:{})}));s.pageCount=pages.length;
  s.status=s.pages.some(p=>p.needsOcr)?'Needs OCR / range review':'Review page ranges';s.error='';touch(w,'Source text extracted',sourceId);
}
import {despace} from './sds-reader.mjs?v=20261218a';
import {validCas,dashCas} from './cas.mjs?v=20261203h';
import {semanticChecks} from './semantic.mjs?v=20261130i';
export {validCas};
const SECTION1=/^\s*(?:SECTION\s+)?1[\s.:\-]+(?:IDENTIFICATION|PRODUCT AND COMPANY)/im;
const LABEL_STOP=/\s+(?:Product (?:Identification Code|code|number(?:\(s\))?|No\.|name|identifier)|Company (?:name|Identification)|Manufacturer\/Supplier|Recommended use|Product Use|Synonyms)\b.*$/i;
const casIn=t=>dashCas(t).match(/\b\d{2,7}-\d{2}-\d\b/g)?.filter(validCas)||[];
// Section 3 is the declared composition, so its CAS numbers come first. Valid CAS numbers named only elsewhere
// (toxicology, regulatory lists) are kept but labeled: they may be undisclosed ingredients or only list references.
export function compositionCas(value) {
  const lines=String(value??'').split('\n'),main=new Set();let inside=false;
  for(const l of lines){
    if(/^\s*(?:SECTION\s+)?3[\s.:\-]+(?:COMPOSITION|INFORMATION ON INGREDIENTS|INGREDIENTS)/i.test(l)){inside=true;continue;}
    if(inside&&/^\s*(?:SECTION\s+)?(?:[1245-9]|1[0-6])[\s.:\-]+[A-Za-z]/.test(l)){inside=false;continue;}
    if(inside)for(const c of casIn(l))main.add(c);
  }
  const other=[...new Set(casIn(value))].filter(c=>!main.has(c));
  return {main:[...main],other};
}
// "Product identifier used on the label:" (OSHA/WHMIS wording) is a label, never the name. Some sheets wrap it after "used on".
const USED_ON=/^(?:1\.1\.?\s*)?(?:GHS\s+)?Product\s+identifier\s+used\s+on\s+(?:the\s+)?label\s*:?\s*(.*)$/i;
export function extractIdentity(value) {
  const lines=despace(value).split('\n').map(text).filter(Boolean).reduce((a,l)=>{const prev=a.at(-1);if(prev&&/\bproduct\s+identifier\s+used\s+on$/i.test(prev)&&/^(?:the\s+)?label\b/i.test(l))a[a.length-1]=prev+' '+l;else a.push(l);return a;},[]);
  const label=/^(?:\d[.:]|SECTION|SAFETY DATA|ADDRESS|TELEPHONE)/i;
  // Patterns are tried in the order given, across the whole text, so a preferred label (e.g. "Revision date") beats an earlier "Issue date".
  const after=patterns=>{for(const re of patterns)for(let i=0;i<lines.length;i++){const m=lines[i].match(re);if(m){const v=text(m[1]);if(v)return v;const next=lines[i+1]||'';if(!label.test(next))return next;}}return '';};
  // Identity labels live in Section 1; do not look for loose labels once Section 2 starts.
  const h2=lines.findIndex(l=>/^(?:SECTION\s+)?2[\s.:\-]+(?:HAZARD)/i.test(l)),head=lines.slice(0,h2>0?h2:60);
  const inline=re=>{for(const l of head){const m=l.match(re);if(m&&text(m[1]))return text(m[1]);}return '';};
  // Some SDSs print the product name as a bare line under the Section 1 heading, with no "Product identifier" label.
  const bareName=()=>{const h=lines.findIndex(l=>/^(?:SECTION\s+)?1[\s.:\-]+(?:IDENTIFICATION|PRODUCT AND COMPANY)/i.test(l));if(h<0)return '';for(const l of lines.slice(h+1,h+4)){if(label.test(l)||/:/.test(l)||/^(?:Product Use|Synonyms|Company|Relevant|Recommended|Supplier|Manufacturer)\b/i.test(l))continue;return l;}return '';};
  // A flattened two-column table can put several labels on one line: cut the name at the next label.
  // A "used on the label" heading gives the name on its own line or the next; a "Product Name:" line under it is cleaned by cleanName.
  let raw=after([USED_ON,/^(?:1\.1\.?\s*)?(?:Product (?:identifier(?!\s+used\s+on\b)|name)|Trade Name)\s*:?\s*(.*)$/i])||bareName();
  // An empty "Product identifier" heading followed by "Product Code(s) 471": the name is on the "Product Name" line.
  // The same with "Product form: Mixture" first (the name is on the "Product name" line) or a "Product Description" line holding the name.
  if(/^Product (?:code|number|no\b|form\b|type\b)/i.test(raw))raw=after([/^Product Name\s*:?\s*(.*)$/i])||raw;
  const name=raw.replace(/^Product (?:name|description)\s*:?\s*/i,'').replace(LABEL_STOP,'').replace(/\s+:$/,'').replace(/\s{2,}/g,' ').trim();
  const {main:casMain,other:casOther}=compositionCas(value);
  return {name,
    // "Manufacturer Name:" can list the US and Canadian companies side by side: keep the first column.
    manufacturer:(after([/^(?:Company name|MANUFACTURER|Supplier|Manufacturer\/Supplier)\s*:\s*(.*)$/i,/^Manufacturer Name\s*:\s*(.+?)(?:\s{3,}.*)?$/i,/^Company name\s{1,}(.*)$/i,/^Company Identification\s*:?\s*(.*)$/i,/^Manufacturer(?:\/Supplier)?\s{2,}(.*)$/i])||inline(/\bCompany name\s*:?\s+(.+?)(?:\s{2,}|\s+(?:Product|Address|Telephone|Emergency)\b|$)/i)).replace(/\s+(?:Product (?:code|number|name|identifier)|Address|Telephone|Emergency)\b.*$/i,'').trim(),
    productNumber:after([/^(?:Product code(?:\(s\))?|Product number(?:\(s\))?|Product No\.)\s*:?\s*(.*)$/i])||inline(/\bProduct (?:code|number(?:\(s\))?|No\.)\s*:?\s*([A-Za-z0-9][\w\-\/.]*)/i),
    sdsRevision:after([/^(?:SDS )?Revision date\s*:?\s*(.*)$/i,/^SDS Date of Preparation\s*:?\s*(.*)$/i,/^Issue Date\s*:?\s*(.*)$/i,/^(?:Date of (?:issue|preparation|revision)|Revised|Date revised|Version date|Date issued|Effective date|Last revised)\s*:?\s*(.*)$/i]),
    physicalState:after([/^(?:General Physical Form|Physical state)(?:\s*:\s*|\s{2,})(.*)$/i]),
    cas:casMain.length?casMain.join('; ')+(casOther.length?' | outside Section 3: '+casOther.join('; '):''):casOther.join('; ')};
}
const MAKER_SUFFIX=/^(?:corporation|corp|incorporated|inc|llc|l\.l\.c|ltd|limited|co|company|pty|plc|gmbh|ag|sa|bv|b\.v|nv|as|a-s|ab|oy|lp|llp|group|us|usa|canada|north|america|international|industries)\.?$/i;
// Product name and maker from a file name such as "LOCTITE 495_Henkel Corporation.pdf" (also "#U00ae" escapes left by some zip tools).
// Names with no spaces use "_" for spaces ("MOBIL_SHC_634_EXXON_MOBIL_CORPORATION.pdf"), so the maker is found by its company ending
// ("Corporation", "Inc", "LLC"...) plus the word before it, never by the last "_" alone. With no company ending the maker is left blank.
export function identityFromFileName(name, knownMakers=[]) {
  const base=String(name||'').split(/[\\/]/).pop().replace(/\.pdf$/i,'').replace(/[_\s]*(?:\[\d+\]|\(\d+\))$/,'').replace(/_+$/,'').replace(/#U([0-9a-f]{4})/gi,(m,h)=>String.fromCharCode(parseInt(h,16)));
  if(/^[0-9a-f]{32,}$/i.test(base))return {name:'',manufacturer:''};
  if(/\s/.test(base)){const i=base.lastIndexOf('_');return i>0?{name:base.slice(0,i).trim(),manufacturer:base.slice(i+1).trim()}:{name:base.trim(),manufacturer:''};}
  // A maker already read from another sheet in this workspace settles where the name ends ("EXXON MOBIL CORPORATION").
  const nk0=t=>String(t).toLowerCase().replace(/[^a-z0-9]/g,''),flat=nk0(base);
  for(const m of [...new Set(knownMakers.map(x=>String(x||'').trim()).filter(x=>nk0(x).length>=4))].sort((a,b)=>nk0(b).length-nk0(a).length)){
    const mk=nk0(m);if(!flat.endsWith(mk)||flat.length===mk.length)continue;
    const ws=base.split('_').filter(Boolean);let acc='',k=ws.length;
    while(k>0&&acc.length<mk.length){k--;acc=nk0(ws[k])+acc;}
    if(acc===mk&&k>0)return {name:ws.slice(0,k).join(' ').replace(/\s+/g,' ').trim(),manufacturer:m};
  }
  // "__" stands for ", " or " - ": keep it as a break the maker cannot cross unless it joins a company ending ("MSSC__LLC").
  const raw=base.split('_'),words=[];let gap=false;
  for(const t of raw){if(t===''){gap=true;continue;}words.push({t,gap});gap=false;}
  const join=ws=>ws.map((w,i)=>(i&&w.gap&&!MAKER_SUFFIX.test(w.t)?', ':i?' ':'')+w.t).join('').replace(/,\s*,/g,',');
  let end=words.length;
  if(!end||!MAKER_SUFFIX.test(words[end-1].t))return {name:join(words).replace(/^,\s*/,''),manufacturer:''};
  let k=end-1;
  while(k>0&&MAKER_SUFFIX.test(words[k-1].t)&&!/\d/.test(words[k-1].t))k--;
  // The word in front of the company ending (a trailing "__" before it keeps it with the maker too).
  if(k>0&&!/\d/.test(words[k-1].t))k--;
  if(k===0)return {name:join(words),manufacturer:''};
  const maker=words.slice(k).map((w,i)=>(i?(w.gap&&!MAKER_SUFFIX.test(w.t)?', ':' '):'')+w.t).join('');
  const nm=join(words.slice(0,k));
  return {name:nm.replace(/[\s,]+$/,'').trim(),manufacturer:maker.trim()};
}
const SUSPECT_NAME=/^(?:\d{1,3}\s*\/\s*\d{1,3}$|(?:name\s+)?cas\b|revision date|supplier|other means|s\/synonyms|\(label identity\)|relevant identified|product name|s:|used on\b|(?:the )?label\s*:|item\s+label\s+description|product code|\d+\s.*(?:ave|st|street|road|rd)\b)/i;
/** A saved name that is label wording ("used on the label:"), not a product: worth reading again from the page text. */
export const junkName=n=>/^(?:used\s+on\b|(?:the\s+)?label\s*:|item\s+label\s+description|product\s+code|(?:trade|commercial)\s+name\b|product\s+form\s*:|product\s+description\b)|\sproduct\s+identification\s+code$/i.test(String(n||'').trim())
  || /_[^_]*\b(?:inc|llc|corp|corporation|ltd|co|company)\.?$/i.test(String(n||'').trim()); // file name with the maker left on ("Red Grease_Cyclo Industries, Inc")
/** A saved maker that is a file-copy marker ("[1]", "Magnaflux[1]", "CHEM-AQUA, INC (2)"). */
export const junkMaker=m=>/^\[\d+\]$|\[\d+\]$|\s\(\d+\)$/.test(String(m||'').trim());
const cleanName=n=>String(n||'').replace(/\s+(?:Address|Manufacturer)\s*:.*$/i,'').replace(/^[\s•·©]+/,'').replace(/^(?:Product (?:name|identifier)|Trade name(?!\s+or\b)|Commercial name)\s*:?\s*/i,'').replace(/\s+(?:IDH number|Reference number|Product (?:code|number)|Item number)\b.*$/i,'').replace(/\s{2,}/g,' ').trim();
const cleanMaker=m=>String(m||'').replace(/^[\s•·\-:\/~]+/,'').replace(/^of supplier[\s~:]*/i,'').replace(/^(?:supplier|manufacturer|company(?: name)?|company identification|distributor)\s*:?\s*/i,'').replace(/\s+(?:address|telephone|tel|phone|emergency|street|po box)\b.*$/i,'').replace(/\s{2,}/g,' ').trim().slice(0,70);
const cleanPn=n=>{const v=String(n||'').replace(/^[A-Za-z ]{0,12}:\s*/,'').trim();if(!v||/^(?:none|n\/?a|not (?:applicable|available)|-+)\.?$/i.test(v)||/^recommended use\b/i.test(v))return '';const parts=v.split(/\s*[,;]\s*/).filter(Boolean);return (parts.length>3?parts.slice(0,3).join('; ')+'; ...':parts.join('; ')).slice(0,60);};
const cleanRev=r=>{let v=String(r||'').replace(/^[\s\/:•\-]+/,'').replace(/^(?:date of (?:issue|preparation|revision)|revision date|revised|issue date)\s*:?\s*/i,'').replace(/\s+(?:date of issue|date of previous|version|revision (?:number|no)|supersedes|print date)\b.*$/i,'').replace(/\s*\/\s*/g,'/').replace(/\s{2,}/g,' ').trim();if(!/\d/.test(v))return '';return v.slice(0,30);};
const SUSPECT_MAKER=/^(?:supplier|of supplier|manufac\w*\s*:?$|address|telephone|emergency|section|relevant|\d)/i;
/** True when the page prints its own page number as 2 or more of a document ("Page 3 of 9", "Page: 3/9", or a bare "3/14" line).
 *  Such a page continues an SDS, so it can never start a new one, whatever repeated Section 1 text it carries. */
export function laterPage(t) {
  const marks=[...String(t||'').matchAll(/\bpage\s*:?\s*(\d{1,3})\s*(?:of|\/)\s*(\d{1,3})\b/gi),...String(t||'').matchAll(/^[ \t]*(\d{1,3})[ \t]*\/[ \t]*(\d{1,3})[ \t]*$/gm)];
  return marks.some(m=>{const n=+m[1],of=+m[2];return n>=2&&n<=of;});
}
export function suggestSegments(source, knownMakers=[]) {
  const starts=[1],firstName=n=>norm(extractIdentity(source.pages.slice(n-1,n+1).map(p=>p.text).join('\n')).name);
  let currentName=source.pages.length?firstName(1):'';
  for(const p of source.pages){const t=p.text;if(p.number===1||/table of contents/i.test(t))continue;
    if(SECTION1.test(t)&&/product (?:identifier|name)|trade name/i.test(t)&&!laterPage(t)){
      // A running header repeats the Section 1 heading and product name on later pages of the same SDS: not a new SDS.
      const name=firstName(p.number),continued=/\bcontinued\b/i.test(t.split('\n').slice(0,6).join('\n'))||(name&&name===currentName);
      if(continued)continue;starts.push(p.number);currentName=name;
    }
  }
  return starts.map((start,i)=>{const end=(starts[i+1]||source.pageCount+1)-1;const id={start,end,kind:'SDS',reason:'',...extractIdentity(source.pages.slice(start-1,end).map(p=>p.text).join('\n'))};
    id.name=cleanName(id.name);id.manufacturer=cleanMaker(id.manufacturer);if(SUSPECT_MAKER.test(id.manufacturer))id.manufacturer='';id.productNumber=cleanPn(id.productNumber);id.sdsRevision=cleanRev(id.sdsRevision);
    if(starts.length===1&&source.name){const f=identityFromFileName(source.name,knownMakers);const nk=t=>String(t).toLowerCase().replace(/[^a-z0-9]/g,'');if(f.name&&f.manufacturer&&id.name&&nk(f.name).startsWith(nk(id.name))&&nk(f.name).length>nk(id.name).length)id.name=f.name;if((SUSPECT_NAME.test(id.name)||id.name.length<3||/^[0-9a-f]{32,}$/i.test(id.name))&&f.name)id.name=f.name;if(!id.manufacturer||SUSPECT_MAKER.test(id.manufacturer)&&f.manufacturer)id.manufacturer=f.manufacturer;}
    id.name=id.name.replace(/\s{2,}/g,' ').trim();return id;});
}
/** Read the name again for a saved record whose name is label wording. Returns the old name when it changed, else ''. Hand-typed names are never junk, so they stay. */
export function repairName(p,source,pages,knownMakers=[]) {
  const badName=junkName(p.name),badMaker=junkMaker(p.manufacturer);
  if(!(badName||badMaker)||!pages?.length)return '';
  const segs=suggestSegments({...source,pages,pageCount:source.pageCount||pages.length},knownMakers);
  const id=segs.find(s=>s.start===p.pageStart&&s.end===p.pageEnd)||(segs.length===1?segs[0]:null);
  if(!id)return '';
  const old=p.name+(p.manufacturer?' / '+p.manufacturer:'');let changed=false;
  if(badName&&id.name&&id.name.length>=2&&!SUSPECT_NAME.test(id.name)&&!junkName(id.name)){p.name=id.name;changed=true;}
  if((badMaker||(changed&&(!p.manufacturer||SUSPECT_MAKER.test(p.manufacturer))))&&id.manufacturer&&!junkMaker(id.manufacturer)){p.manufacturer=id.manufacturer;changed=true;}
  if(changed&&(!p.productNumber||/^\(s\)/i.test(p.productNumber)))p.productNumber=id.productNumber||p.productNumber.replace(/^\(s\)[\s:]*/i,'');
  return changed?old:'';
}
export function confirmSegments(w,sourceId,segments) {
  const s=w.sources.find(s=>s.id===sourceId);if(!s||!s.pageCount)fail('Read this PDF before confirming its page ranges.');
  let next=1;for(const seg of segments){if(!Number.isSafeInteger(seg.start)||!Number.isSafeInteger(seg.end)||seg.start!==next||seg.end<seg.start||seg.end>s.pageCount)fail('Ranges must cover every page once, in order, without gaps or overlaps.');if(!['SDS','Not an SDS'].includes(seg.kind))fail('Choose SDS or Not an SDS.');if(seg.kind==='SDS'&&!text(seg.name))fail('Enter a product name for every SDS range.');if(seg.kind==='Not an SDS'&&!text(seg.reason))fail('Explain every non-SDS range.');next=seg.end+1;}
  if(next!==s.pageCount+1)fail('Every PDF page must be accounted for.');
  const linked=new Set();for(const seg of segments){if(seg.kind!=='SDS'||!seg.materialId)continue;const p=w.products.find(p=>p.id===seg.materialId);if(!p||!p.sdsIds.includes(s.id))fail('Selected existing material is not linked to this source.');if(linked.has(p.id))fail('One material cannot be assigned to two different source ranges.');linked.add(p.id);}
  let existing=w.products.filter(p=>p.sourceId===sourceId);
  for(const seg of segments){const owner=existing.find(p=>p.pageStart===seg.start&&p.pageEnd===seg.end);if(seg.materialId&&owner&&owner.id!==seg.materialId)fail('This range already belongs to another material. Keep its existing identity.');}
  // Joining ranges: records whose pages now sit inside one longer SDS range are one SDS that was split by mistake.
  // They fold into the record for the range's first page; nothing a range would cut in two is changed.
  const inside=p=>segments.find(a=>a.kind==='SDS'&&a.start<=p.pageStart&&p.pageEnd<=a.end);
  const exact=p=>segments.some(a=>a.kind==='SDS'&&a.start===p.pageStart&&a.end===p.pageEnd);
  if(existing.some(p=>!exact(p)&&!inside(p)))fail('This source already has linked material records. Restore the existing ranges or start a separate source revision; analysis/inventory will not be discarded.');
  const joins=segments.filter(a=>a.kind==='SDS'&&existing.some(p=>!exact(p)&&inside(p)===a));
  for(const seg of joins){
    const parts=existing.filter(p=>inside(p)===seg).sort((a,b)=>a.pageStart-b.pageStart);
    const keep=(seg.materialId&&parts.find(p=>p.id===seg.materialId))||parts[0];
    const reviewed=parts.filter(p=>p.reviewedBy).map(p=>({id:p.id,name:p.name,pages:p.pageStart+(p.pageEnd>p.pageStart?'-'+p.pageEnd:''),reviewedBy:p.reviewedBy,reviewedAt:p.reviewedAt,hazards:p.hazards.map(h=>h.type+(h.classification&&h.classification!=='Not applicable'?' '+h.classification:''))}));
    touch(w,'Pages joined into one SDS',{sourceId,pages:seg.start+'-'+seg.end,kept:copy(keep)});
    for(const p of parts)if(p!==keep)mergeProducts(w,keep.id,p.id,'Pages joined into one SDS');
    keep.pageStart=seg.start;keep.pageEnd=seg.end;
    // The kept record was read from part of the SDS only: read it again from all its pages. Earlier reviews stay in the history and are named on the record.
    keep.hazards=[];keep.questions=[];keep.lowRule=0;keep.reviewedBy='';keep.reviewedAt='';
    for(const k of ['sdsNone','casChecked','casCleared','oralSafe','oralNote'])delete keep[k];
    if(reviewed.length)keep.joinedReviews=[...(keep.joinedReviews||[]),...reviewed];
  }
  existing=w.products.filter(p=>p.sourceId===sourceId);
  for(const seg of segments.filter(s=>s.kind==='SDS')){
    let p=seg.materialId?w.products.find(p=>p.id===seg.materialId):existing.find(p=>p.pageStart===seg.start&&p.pageEnd===seg.end);
    if(seg.materialId&&(!p||!p.sdsIds.includes(s.id)))fail('Selected existing material is not linked to this source.');
    if(!p){p=newProduct(uid('MAT'),seg.name,[s.id]);p.sourceId=s.id;p.pageStart=seg.start;p.pageEnd=seg.end;w.products.push(p);}
    const before=JSON.stringify([p.pageStart,p.pageEnd,p.name,p.manufacturer,p.productNumber,p.sdsRevision,p.physicalState,p.cas,p.identityStatus]);
    p.sourceId=s.id;p.pageStart=seg.start;p.pageEnd=seg.end;
    for(const k of ['name','manufacturer','productNumber','sdsRevision','physicalState','cas'])if(seg[k]!==undefined&&text(seg[k]))p[k]=text(seg[k]);
    p.identityStatus='Confirmed';p.readingStatus=s.pages.slice(seg.start-1,seg.end).some(p=>p.needsOcr)?'Needs OCR':'Text available';
    // A review stands when the record's pages and identity are unchanged.
    if(before!==JSON.stringify([p.pageStart,p.pageEnd,p.name,p.manufacturer,p.productNumber,p.sdsRevision,p.physicalState,p.cas,p.identityStatus])){p.reviewedBy='';p.reviewedAt='';}
  }
  s.segments=copy(segments);s.status='Ranges confirmed';touch(w,'Source ranges confirmed',sourceId);
  return w.products.filter(p=>p.sourceId===sourceId);
}
/** A source confirmed as several SDSs where a range starts on a page that prints its page number as 2 or more ("2/14", "Page 3 of 9")
 *  was one SDS cut at every page. Join those ranges again (records merge into the first page's record) and return the joined page spans. */
export function rejoinSplit(w,s,pages,knownMakers=[]) {
  if(s.status!=='Ranges confirmed'||!(s.segments?.length>1)||!pages?.length)return [];
  const fresh=suggestSegments({...s,pages,pageCount:s.pageCount||pages.length},knownMakers);
  const old=s.segments,starts=new Set(fresh.map(a=>a.start));
  const gone=old.filter(a=>!starts.has(a.start));
  // Only undo starts the page-number rule refuses, never a split a person made elsewhere.
  if(!gone.length||fresh.some(a=>!old.some(b=>b.start===a.start))||!gone.every(a=>laterPage(pages[a.start-1]?.text)))return [];
  const mine=w.products.filter(p=>p.sourceId===s.id),joined=[];
  const segs=fresh.map(a=>{
    const olds=old.filter(b=>b.start>=a.start&&b.end<=a.end);
    if(olds.length===1){const b=olds[0],p=mine.find(p=>p.pageStart===b.start&&p.pageEnd===b.end);return p&&b.kind==='SDS'?{start:b.start,end:b.end,kind:'SDS',reason:'',name:p.name,materialId:p.id}:copy(b);}
    if(olds.some(b=>b.kind!=='SDS'))return null;
    const keep=mine.find(p=>p.pageStart===olds[0].start&&p.pageEnd===olds[0].end);
    const name=keep&&!junkName(keep.name)&&!SUSPECT_NAME.test(keep.name)&&keep.name.length>=3?keep.name:a.name;
    joined.push(a.start+'-'+a.end);
    return {start:a.start,end:a.end,kind:'SDS',reason:'',name,...(keep?{materialId:keep.id}:{}),...(keep&&!keep.manufacturer&&a.manufacturer?{manufacturer:a.manufacturer}:{})};
  });
  if(segs.some(x=>!x))return [];
  confirmSegments(w,s.id,segs);s.suggestions=fresh;
  return joined;
}
// A pair a person marked "not a duplicate" is never flagged again.
const notDup=(a,b)=>(a.notDuplicates||[]).includes(b.id)||(b.notDuplicates||[]).includes(a.id);
export function revisionCandidates(w,p) {return w.products.filter(x=>x.id!==p.id&&x.sourceId!==p.sourceId&&!notDup(p,x)&&((p.productNumber&&keyText(p.productNumber)===keyText(x.productNumber)&&keyText(p.manufacturer)===keyText(x.manufacturer))||keyText(p.name)===keyText(x.name))).map(x=>x.id);}
/** Record that two flagged materials are different products. */
export function markNotDuplicate(w,aId,bId,who) {
  const a=w.products.find(p=>p.id===aId),b=w.products.find(p=>p.id===bId);if(!a||!b||a===b)fail('Choose two different materials.');
  a.notDuplicates=[...new Set([...(a.notDuplicates||[]),b.id])];b.notDuplicates=[...new Set([...(b.notDuplicates||[]),a.id])];
  touch(w,'Marked not a duplicate',{a:a.id,b:b.id,by:text(who)});return w;
}
/** Fold one material into another. The kept record keeps its name, hazards and review; the other's SDS files, inventory rows and notes move to it.
 *  The removed record is copied whole into the history, so nothing is lost. */
export function mergeProducts(w,keepId,dropId,who) {
  const keep=w.products.find(p=>p.id===keepId),drop=w.products.find(p=>p.id===dropId);if(!keep||!drop||keep===drop)fail('Choose two different materials.');
  keep.sdsIds=[...new Set([...keep.sdsIds,...drop.sdsIds])];
  for(const r of w.inventory)if(r.materialId===drop.id)r.materialId=keep.id;
  for(const s of w.sources)for(const seg of s.segments||[])if(seg.materialId===drop.id)seg.materialId=keep.id;
  if(drop.reviewerNotes&&drop.reviewerNotes!==keep.reviewerNotes)keep.reviewerNotes=[keep.reviewerNotes,drop.reviewerNotes].filter(Boolean).join('\n');
  keep.mergedFrom=[...(keep.mergedFrom||[]),{id:drop.id,name:drop.name,manufacturer:drop.manufacturer,productNumber:drop.productNumber,sdsRevision:drop.sdsRevision,sourceId:drop.sourceId,pageStart:drop.pageStart,pageEnd:drop.pageEnd},...(drop.mergedFrom||[])];
  keep.notDuplicates=[...new Set([...(keep.notDuplicates||[]),...(drop.notDuplicates||[])])].filter(id=>id!==keep.id);
  for(const p of w.products)if(p.notDuplicates?.includes(drop.id))p.notDuplicates=[...new Set(p.notDuplicates.map(id=>id===drop.id?keep.id:id))].filter(id=>id!==p.id);
  w.products=w.products.filter(p=>p!==drop);
  touch(w,'Materials merged',{kept:keep.id,removed:copy(drop),by:text(who)});
  return w;
}
export function progress(w) {
  return {received:w.receipts.length,registered:w.sources.length,duplicates:w.receipts.filter(r=>r.outcome==='Exact duplicate').length,failed:w.sources.filter(s=>s.status==='Failed').length,unresolvedSources:w.sources.filter(s=>s.status!=='Ranges confirmed').length,materials:w.products.length,needsOcr:w.products.filter(p=>p.readingStatus==='Needs OCR').length,analyzed:w.products.filter(p=>p.hazards.length).length,reviewed:w.products.filter(p=>p.reviewedBy).length,inventory:w.inventory.length,missingInventory:w.products.filter(p=>!w.inventory.some(r=>r.materialId===p.id)).length};
}
export function makeBatch(w,ids) {
  const products=ids.map(id=>w.products.find(p=>p.id===id));if(!products.length||products.some(p=>!p))fail('Select known material records.');
  const b={id:uid('BATCH'),at:now(),materialIds:products.map(p=>p.id),status:'Exported for analysis',basis:copy(w.project)};w.batches.push(b);touch(w,'AI batch exported',b.id);return b;
}
export function analysisPackage(w,batch) {
  return {schema:'fireToolshed.sdsAnalysisBatch.v1',workspaceId:w.id,batchId:batch.id,project:copy(w.project),documents:w.sources.filter(s=>batch.materialIds.some(id=>w.products.find(p=>p.id===id).sdsIds.includes(s.id))).map(({pages,...s})=>({...s})),materials:batch.materialIds.map(id=>{const p=copy(w.products.find(p=>p.id===id));return {...p,storage:null,closedUse:null,openUse:null,totalQuantity:null,unit:'',location:'',process:'',inventorySource:'',roomId:''};})};
}
const ANALYSIS_KEYS=['components','cas','concentration','ph','physicalState','incompatibilities','generalNotes','storageInformation','hazards','questions'];
export function previewAnalysis(w,incoming) {
  const errors=[],rows=[];const seen=new Set();
  if(incoming.workspaceId!==w.id)errors.push('Analysis belongs to another workspace.');
  if(!Array.isArray(incoming.materials))fail('Expected an analysis JSON with a materials array.');
  if(!incoming.project||incoming.project.basis!==w.project.basis||incoming.project.edition!==w.project.edition)errors.push('Analysis code basis/edition does not match this workspace.');
  const batch=incoming.batchId?w.batches.find(b=>b.id===incoming.batchId):null;if(incoming.batchId&&!batch)errors.push('Unknown analysis batch.');
  for(const r of incoming.materials){const p=w.products.find(p=>p.id===r.id),problems=[];if(seen.has(r.id))problems.push('Duplicate result ID.');seen.add(r.id);if(!p)problems.push('Unknown material ID.');if(batch&&!batch.materialIds.includes(r.id))problems.push('Material not in this batch.');
    if(p&&JSON.stringify([...(Array.isArray(r.sdsIds)?r.sdsIds:[])].sort())!==JSON.stringify([...p.sdsIds].sort()))problems.push('Linked SDS IDs changed.');
    if(!Array.isArray(r.hazards)||!Array.isArray(r.questions)||r.questions?.some(x=>typeof x!=='string'))problems.push('Invalid hazards or questions.');
    const hazardKeys=new Set();for(const h of Array.isArray(r.hazards)?r.hazards:[]){if(!h||typeof h!=='object'){problems.push('Invalid hazard.');continue;}for(const k of ['type','classification','sdsEvidence','codeReference','rationale'])if(typeof h[k]!=='string')problems.push('Hazard missing '+k);if(!['Physical','Health','Not applicable','Unassigned'].includes(h.category))problems.push('Assign each hazard category.');try{validateSources(h);}catch(e){problems.push(e.message);}const key=norm(h.type)+'|'+norm(h.classification);if(hazardKeys.has(key))problems.push('Duplicate hazard classification.');hazardKeys.add(key);}
    for(const k of ANALYSIS_KEYS.filter(k=>!['hazards','questions'].includes(k)))if(r[k]!==undefined&&typeof r[k]!=='string')problems.push('Analysis '+k+' must be text.');
    for(const id of Array.isArray(r.sdsIds)?r.sdsIds:[]){const original=w.sources.find(s=>s.id===id),doc=Array.isArray(incoming.documents)?incoming.documents.find(d=>d.id===id):null;if(!doc||!original||doc.sha256!==original.sha256)problems.push('Source fingerprint missing or changed.');}
    rows.push({id:r.id,name:p?.name||r.name||r.id,problems,warnings:problems.length?[]:semanticChecks({...r,sdsIds:p?.sdsIds||r.sdsIds}),result:copy(r)});
  }
  const missing=batch?batch.materialIds.filter(id=>!seen.has(id)):[];
  return {kind:'analysis',baseRevision:w.revision,workspaceId:w.id,batchId:batch?.id||'',errors,rows,missing};
}
export function applyAnalysis(w,preview) {
  if(preview.baseRevision!==w.revision||preview.workspaceId!==w.id)fail('Workspace changed. Rebuild the import preview.');
  if(preview.errors.length||preview.rows.some(r=>r.problems.length))fail('Resolve all analysis import errors first.');
  const next=copy(w);
  for(const row of preview.rows){const p=next.products.find(p=>p.id===row.id);for(const k of ANALYSIS_KEYS)if(row.result[k]!==undefined)p[k]=copy(row.result[k]);p.reviewedBy='';p.reviewedAt='';}
  if(preview.batchId){const b=next.batches.find(b=>b.id===preview.batchId);b.status=preview.missing.length?'Partial results - '+preview.missing.length+' missing':'Results imported - review required';}
  touch(next,'Analysis merged',{ids:preview.rows.map(r=>r.id),missing:preview.missing});validateWorkspace(next);return next;
}
const UNITS={gal:['volume',1],gallon:['volume',1],gallons:['volume',1],l:['volume',0.2641720523581484],liter:['volume',0.2641720523581484],liters:['volume',0.2641720523581484],litre:['volume',0.2641720523581484],ml:['volume',0.0002641720523581484],qt:['volume',0.25],pt:['volume',0.125],'fl oz':['volume',1/128],lb:['mass',1],lbs:['mass',1],pound:['mass',1],kg:['mass',2.2046226218487757],g:['mass',0.0022046226218487757],oz:['mass',1/16],each:['count',1],ea:['count',1]};
export function numberOrUnknown(v,label) {if(v===null||v===undefined||text(v)===''||/^unknown$/i.test(text(v)))return null;if(typeof v==='number'){if(Number.isFinite(v)&&v>=0)return v;fail(label+' must be nonnegative.');}const s=text(v);if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(s))fail(label+' must be a number without units or formulas.');return Number(s.replaceAll(',',''));}
export function convertQuantity(value,unit) {const info=UNITS[norm(unit)];if(!info)fail('Unknown unit "'+text(unit)+'". Use gal, L, mL, qt, pt, fl oz, lb, kg, g, oz or each. Mass/volume conversion requires density and is not inferred.');return {value:value===null?null:value*info[1],unit:{volume:'gal',mass:'lb',count:'each'}[info[0]],dimension:info[0]};}
export function ownerRows(w,keep=()=>true) {
  const rows=[];for(const p of w.products.filter(keep)){const inv=w.inventory.filter(r=>r.materialId===p.id);for(const r of inv.length?inv:[{id:'INV-'+p.id+'-01',materialId:p.id}]){
    const o={};for(const k of Object.keys(OWNER_COLUMNS))o[k]='';Object.assign(o,{inventoryId:r.id,materialId:p.id,product:p.name,manufacturer:p.manufacturer,productNumber:p.productNumber,sdsRevision:p.sdsRevision,sourceFile:(w.sources.find(x=>x.id===p.sourceId)||{}).name||''});
    for(const k of Object.keys(OWNER_COLUMNS))if(!['inventoryId','materialId','product','manufacturer','productNumber','sdsRevision','sourceFile'].includes(k)&&r[k]!==undefined)o[k]=r[k];rows.push(o);
  }}return rows;
}
function matchProduct(w,row) {
  if(text(row.materialId)){const p=w.products.find(p=>p.id===text(row.materialId));return p?{id:p.id,method:'Material ID',suggestions:[]}:{id:'',method:'Unknown material ID',suggestions:[]};}
  let hits=w.products.filter(p=>keyText(row.productNumber)&&keyText(row.manufacturer)&&keyText(p.productNumber)===keyText(row.productNumber)&&keyText(p.manufacturer)===keyText(row.manufacturer));
  if(hits.length===1)return {id:hits[0].id,method:'Exact manufacturer + product number',suggestions:[]};
  if(keyText(row.productNumber)&&keyText(row.manufacturer))return {id:'',method:hits.length?'Product number matches multiple revisions — confirm':'Product number not found — confirm',suggestions:hits.map(p=>({id:p.id,name:p.name}))};
  hits=w.products.filter(p=>keyText(row.product)&&keyText(row.manufacturer)&&keyText(p.name)===keyText(row.product)&&keyText(p.manufacturer)===keyText(row.manufacturer));
  if(hits.length===1)return {id:hits[0].id,method:'Exact manufacturer + product name',suggestions:[]};
  if(!keyText(row.manufacturer)&&keyText(row.product)){ // client form rows added by hand carry no manufacturer
    hits=w.products.filter(p=>keyText(p.name)===keyText(row.product)&&keyText(p.productNumber)===keyText(row.productNumber));
    if(hits.length===1)return {id:hits[0].id,method:'Exact product name + product number',suggestions:[]};
  }
  const words=norm(row.product).split(/\W+/).filter(x=>x.length>2);const suggestions=w.products.map(p=>({id:p.id,name:p.name,score:words.filter(x=>norm(p.name).includes(x)).length})).filter(p=>p.score).sort((a,b)=>b.score-a.score).slice(0,5);
  return {id:'',method:'Confirm a material match',suggestions};
}
export function previewInventory(w,rows,{name='Owner inventory',fingerprint='',overrides={}}={}) {
  if(fingerprint&&w.imports.some(i=>i.fingerprint===fingerprint))fail('This exact inventory file was already imported. No quantities were applied again.');
  const results=[],seen=new Set();
  for(let index=0;index<rows.length;index++){
    const raw=rows[index],row=Object.fromEntries(Object.keys(OWNER_COLUMNS).map(k=>[k,['storage','closedUse','openUse','totalQuantity','containerCount','containerSize'].includes(k)?raw[k]??'':text(raw[k])])),errors=[],warnings=[];
    const match=matchProduct(w,row);if(Object.hasOwn(overrides,index)){match.id=overrides[index];match.method='Reviewer selected';}
    if(!w.products.some(p=>p.id===match.id))errors.push('Select the correct material; product names and CAS alone are not unique.');
    const statusMap={'yes':'Yes','no':'No longer used','no longer used':'No longer used','duplicate':'Duplicate','unknown':'Unknown','':'Unknown'};const onSite=statusMap[norm(row.onSite)];if(!onSite)errors.push('On site must be Yes, No longer used, Duplicate or Unknown.');
    const id=text(row.inventoryId)||'INV-AUTO-'+encodeURIComponent(JSON.stringify([match.id,norm(row.building),norm(row.room),norm(row.controlArea),norm(row.process)]));
    if(seen.has(id))errors.push('Duplicate inventory ID/location key in this file. Give separate locations/processes distinct Inventory IDs.');seen.add(id);
    const existing=w.inventory.find(r=>r.id===id);if(existing&&existing.materialId!==match.id)errors.push('An existing Inventory ID cannot be reassigned to a different material.');
    const values={};let canonicalUnit='';
    try{
      for(const k of ['storage','closedUse','openUse','totalQuantity'])values[k]=numberOrUnknown(row[k],OWNER_COLUMNS[k]);
      const hasQuantity=Object.values(values).some(v=>v!==null);
      if(hasQuantity&&!text(row.unit))fail('Quantity unit is required for entered quantities.');
      if(text(row.unit)){for(const k of Object.keys(values)){const c=convertQuantity(values[k],row.unit);values[k]=c.value;canonicalUnit=c.unit;}}
      const count=numberOrUnknown(row.containerCount,'Container count'),size=numberOrUnknown(row.containerSize,'Container size');
      if((count===null)!==(size===null))warnings.push('Container count/size is incomplete; contents not calculated.');
      if(count!==null&&size!==null){
        if(!Number.isInteger(count))fail('Container count must be a whole number.');
        if(norm(row.contentsBasis)==='full containers'&&norm(row.quantityBasis)==='maximum expected'){
          const c=convertQuantity(count*size,row.containerUnit),allocation={'storage':'storage','closed use':'closedUse','open use':'openUse'}[norm(row.containerAllocation)];
          if(!allocation)warnings.push('Choose a container allocation before calculated contents can populate storage/use.');
          else{if(canonicalUnit&&canonicalUnit!==c.unit)fail('Container contents and entered quantities have incompatible units; density is not inferred.');canonicalUnit=c.unit;if(values[allocation]===null)values[allocation]=c.value;else if(Math.abs(values[allocation]-c.value)>1e-8)warnings.push('Container calculation differs from the entered '+OWNER_COLUMNS[allocation]+'; entered value retained.');}
        }else warnings.push('Container capacity is not assumed to be actual or maximum contents. Confirm Full containers and Maximum expected before calculation.');
      }
      if(['No longer used','Duplicate'].includes(onSite)&&Object.values(values).some(v=>v!==null&&v!==0))fail('Excluded inventory has positive quantities. Resolve this conflict before import.');
    }catch(e){errors.push(e.message);}
    if(raw._formulaError)errors.push('Spreadsheet formula found in quantity/container cells. Replace it with confirmed numeric values.');
    if(!text(row.building)||!text(row.room))warnings.push('Building/room is missing.');
    if(norm(row.quantityBasis)!=='maximum expected')warnings.push('Quantity basis is not confirmed as Maximum expected.');
    if(!text(row.confirmedBy)||!text(row.confirmedAt))warnings.push('Owner confirmation name/date missing.');
    if(onSite==='Unknown')warnings.push('Owner has not confirmed whether this product is present.');
    if(onSite==='Duplicate'&&!text(row.notes))errors.push('Explain the duplicate and identify the retained inventory record in Notes.');
    const after={...row,...values,id,materialId:match.id,onSite:onSite||'Unknown',quantityBasis:norm(row.quantityBasis)==='maximum expected'?'Maximum expected':text(row.quantityBasis)||'Unknown',unit:canonicalUnit,source:name,importedAt:'',original:copy(row),reviewedBy:'',reviewedAt:''};
    results.push({index,rowNumber:raw._sourceRow||index+2,match,errors,warnings,before:existing?copy(existing):null,after,action:existing?'Update':'Add'});
  }
  return {kind:'inventory',workspaceId:w.id,baseRevision:w.revision,name,fingerprint,rows:results,absent:w.inventory.filter(i=>!results.some(r=>r.after.id===i.id)).map(i=>i.id)};
}
export function applyInventory(w,preview) {
  if(preview.workspaceId!==w.id||preview.baseRevision!==w.revision)fail('Workspace changed. Rebuild the inventory preview.');
  if(preview.rows.some(r=>r.errors.length))fail('Resolve every import error. No inventory rows have been applied.');
  if(preview.fingerprint&&w.imports.some(i=>i.fingerprint===preview.fingerprint))fail('File already imported.');
  const next=copy(w),changes=[];
  for(const row of preview.rows){const after=copy(row.after);after.importedAt=now();const old=next.inventory.findIndex(i=>i.id===after.id);if(old<0)next.inventory.push(after);else next.inventory[old]=after;changes.push({id:after.id,before:row.before,after});}
  const id=uid('IMPORT');next.imports.push({id,at:now(),source:preview.name,fingerprint:preview.fingerprint,rows:preview.rows.length,changes,absentRetained:preview.absent});
  touch(next,'Owner inventory imported',{id,rows:preview.rows.length,absentRetained:preview.absent});validateWorkspace(next);return next;
}
export function assessmentFromWorkspace(w) {
  const materials=[],rooms=[],roomKeys=new Map();
  const roomFor=r=>{if(!r.building||!r.room)return '';const key=JSON.stringify([r.building,r.room,r.controlArea]);if(!roomKeys.has(key)){const id='ROOM-'+encodeURIComponent(key);roomKeys.set(key,id);rooms.push({id,number:r.room,name:r.building,controlArea:r.controlArea||'',sheet:'',notes:'[Complete room, control-area and building review.]',references:'',reviewedBy:'',reviewedAt:'',reviewBasis:''});}return roomKeys.get(key);};
  for(const p of w.products){const all=w.inventory.filter(i=>i.materialId===p.id),active=all.filter(i=>!['No longer used','Duplicate'].includes(i.onSite));
    const located=active.length?active:all.length?[]:[null];
    for(const r of located){materials.push({...copy(p),hazards:mergeSameHazards(copy(p.hazards)),reviewerNotes:text(p.reviewerNotes),id:r?r.id:p.id,bulkProductId:p.id,bulkInventoryId:r?.id||'',location:r?[r.building,r.room,r.controlArea].filter(Boolean).join(' / '):'',process:r?.process||'',storage:r?.storage??null,closedUse:r?.closedUse??null,openUse:r?.openUse??null,totalQuantity:r?.totalQuantity??null,unit:r?.unit||'',inventorySource:r?r.source+'; '+r.confirmedBy+'; '+r.confirmedAt:'',roomId:r?roomFor(r):'',questions:[...p.questions,...(r&&r.quantityBasis!=='Maximum expected'?['Inventory is not confirmed as maximum expected.']:[]),...(r?.onSite==='Unknown'?['Owner presence confirmation pending.']:[])],reviewedBy:'',reviewedAt:''});}
  }
  return {schema:'fireToolshed.hazardousMaterials.v1',project:copy(w.project),documents:w.sources.map(s=>({id:s.id,name:s.name,sha256:s.sha256})),materials,hmis:{rooms,changes:[]},bulkWorkspaceId:w.id,bulkInventoryAudit:copy(w.imports),bulkExcludedInventory:w.inventory.filter(r=>['No longer used','Duplicate'].includes(r.onSite))};
}
export function workspaceFromAssessment(m) {
  const w=freshWorkspace(m.project);for(const d of m.documents)w.sources.push({...d,bytes:0,pageCount:0,pages:[],segments:[],status:'Original PDF needed',error:'Import source PDFs to restore local originals.',packageId:'',path:d.name,at:now()});
  for(const r of m.materials){const id=r.bulkProductId||r.id;if(!w.products.some(p=>p.id===id))w.products.push({...newProduct(id,r.name,r.sdsIds),...copy(r),id,sourceId:'',identityStatus:'Confirmed',readingStatus:'Imported analysis - source reading not tracked'});
    if(r.bulkInventoryId||r.location||[r.storage,r.closedUse,r.openUse,r.totalQuantity].some(v=>v!==null&&v!==undefined))w.inventory.push({id:r.bulkInventoryId||'INV-'+r.id,materialId:id,onSite:'Unknown',building:'',room:r.location||'',controlArea:'',process:r.process||'',quantityBasis:'Unknown',storage:r.storage??null,closedUse:r.closedUse??null,openUse:r.openUse??null,totalQuantity:r.totalQuantity??null,unit:r.unit||'',source:r.inventorySource||'Imported assessment',confirmedBy:'',confirmedAt:'',notes:'Check building/room, inventory basis and owner presence after migration.'});
  }
  validateWorkspace(w);return w;
}
