// Adds dropdowns, number/date checks and a frozen header to the owner workbook that SheetJS (community build) writes.
// The workbook content is unchanged; this only adds <dataValidations> and a <pane> to the "Owner inventory" sheet XML.
import {OWNER_COLUMNS} from './bulk-core.mjs';

const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const colLetter=n=>{let s='';do{s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26)-1;}while(n>=0);return s;};
export const LISTS={
  onSite:['Yes','No longer used','Duplicate','Unknown'],
  quantityBasis:['Maximum expected','Current snapshot','Unknown'],
  contentsBasis:['Full containers'],
  containerAllocation:['Storage','Closed use','Open use'],
  unit:['gal','L','mL','qt','pt','fl oz','lb','kg','g','oz','each']
};
const LAST_ROW=5000; // owners copy rows for extra locations; validation covers them
const NUM_MSG='Enter a number of 0 or more with no units or text. Leave blank if unknown; 0 means confirmed absent.';

export function ownerValidationXml(keys=Object.keys(OWNER_COLUMNS)) {
  const at=k=>{const i=keys.indexOf(k);if(i<0)throw Error('Owner column missing: '+k);const L=colLetter(i);return `${L}2:${L}${LAST_ROW}`;};
  const list=(k,items,{style='stop',title,msg})=>`<dataValidation type="list" errorStyle="${style}" allowBlank="1" showInputMessage="1" showErrorMessage="1" errorTitle="${esc(title)}" error="${esc(msg)}" sqref="${at(k)}"><formula1>"${esc(items.join(','))}"</formula1></dataValidation>`;
  const num=(k,type='decimal')=>`<dataValidation type="${type}" operator="greaterThanOrEqual" errorStyle="stop" allowBlank="1" showErrorMessage="1" errorTitle="Number required" error="${esc(NUM_MSG)}" sqref="${at(k)}"><formula1>0</formula1></dataValidation>`;
  const items=[
    list('onSite',LISTS.onSite,{title:'On site',msg:'Choose Yes, No longer used, Duplicate or Unknown.'}),
    list('quantityBasis',LISTS.quantityBasis,{title:'Quantity basis',msg:'Choose Maximum expected, Current snapshot or Unknown.'}),
    list('contentsBasis',LISTS.contentsBasis,{style:'warning',title:'Contents basis',msg:'Only "Full containers" triggers the container calculation. Keep this value anyway?'}),
    list('containerAllocation',LISTS.containerAllocation,{title:'Container allocation',msg:'Choose Storage, Closed use or Open use.'}),
    list('containerUnit',LISTS.unit,{style:'warning',title:'Unit',msg:'Expected units: gal, L, mL, qt, pt, fl oz, lb, kg, g, oz or each. Keep this value anyway?'}),
    list('unit',LISTS.unit,{style:'warning',title:'Unit',msg:'Expected units: gal, L, mL, qt, pt, fl oz, lb, kg, g, oz or each. Keep this value anyway?'}),
    num('containerCount','whole'),num('containerSize'),num('storage'),num('closedUse'),num('openUse'),num('totalQuantity'),
    `<dataValidation type="date" operator="between" errorStyle="warning" allowBlank="1" showErrorMessage="1" errorTitle="Date" error="Enter a date such as 2026-11-26. Keep this value anyway?" sqref="${at('confirmedAt')}"><formula1>43831</formula1><formula2>73415</formula2></dataValidation>`
  ];
  return `<dataValidations count="${items.length}">${items.join('')}</dataValidations>`;
}

// Freeze the header row and the first three identity columns (Inventory ID, Material ID, Product).
export function hardenOwnerSheetXml(xml, keys) {
  if(xml.includes('<dataValidations'))return xml;
  let out=xml;
  const pane='<pane xSplit="3" ySplit="1" topLeftCell="D2" activePane="bottomRight" state="frozen"/><selection pane="topRight"/><selection pane="bottomLeft"/><selection pane="bottomRight" activeCell="D2" sqref="D2"/>';
  if(/<sheetView\b[^>]*\/>/.test(out))out=out.replace(/<sheetView\b([^>]*)\/>/,`<sheetView$1>${pane}</sheetView>`);
  else if(/<sheetView\b[^>]*>/.test(out)&&!out.includes('<pane'))out=out.replace(/(<sheetView\b[^>]*>)/,`$1${pane}`);
  const dv=ownerValidationXml(keys);
  // Schema order: ... autoFilter, mergeCells, ..., dataValidations, ..., pageMargins ...
  const anchors=['<hyperlinks','<printOptions','<pageMargins','<pageSetup','<headerFooter','<drawing','<legacyDrawing','<tableParts','<extLst','</worksheet>'];
  const at=anchors.map(a=>out.indexOf(a)).filter(i=>i>=0).sort((a,b)=>a-b)[0];
  return out.slice(0,at)+dv+out.slice(at);
}

export function hardenOwnerWorkbook(bytes, fflate, sheetName='Owner inventory') {
  const files=fflate.unzipSync(new Uint8Array(bytes));
  const wb=fflate.strFromU8(files['xl/workbook.xml']),rels=fflate.strFromU8(files['xl/_rels/workbook.xml.rels']);
  const id=new RegExp(`<sheet\\b[^>]*name="${sheetName}"[^>]*?r:id="([^"]+)"`).exec(wb)?.[1];
  const target=id&&new RegExp(`<Relationship\\b[^>]*Id="${id}"[^>]*Target="([^"]+)"|<Relationship\\b[^>]*Target="([^"]+)"[^>]*Id="${id}"`).exec(rels);
  const t=target&&(target[1]||target[2]);if(!t)return bytes; // never fail the export over a cosmetic step
  const path=t.startsWith('/')?t.slice(1):'xl/'+t.replace(/^\.?\//,'');
  if(!files[path])return bytes;
  files[path]=fflate.strToU8(hardenOwnerSheetXml(fflate.strFromU8(files[path]),Object.keys(OWNER_COLUMNS)));
  return fflate.zipSync(files);
}
