// Writes the client-facing owner inventory workbook: a styled, locked form showing only what the client fills in or needs to identify.
// IDs and reviewer fields stay in the file as hidden columns so a returned workbook still imports.
import {OWNER_COLUMNS} from './bulk-core.mjs?v=20261211f';

const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const colLetter=n=>{let s='';do{s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26)-1;}while(n>=0);return s;};
export const LISTS={
  onSite:['Yes','No longer used','Duplicate','Unknown'],
  quantityBasis:['Maximum expected','Current snapshot','Unknown'],
  contentsBasis:['Full containers'],
  containerAllocation:['Storage','Closed use','Open use'],
  unit:['gal','L','mL','qt','pt','fl oz','lb','kg','g','oz','each']
};
const LAST_ROW=5000; // covers the product rows and the spare rows
const NUM_MSG='Enter a number of 0 or more with no units or text. Leave blank if unknown; 0 means confirmed absent.';

export function ownerValidationXml(keys=Object.keys(OWNER_COLUMNS),lastRow=LAST_ROW) {
  const at=k=>{const i=keys.indexOf(k);if(i<0)throw Error('Owner column missing: '+k);const L=colLetter(i);return `${L}2:${L}${lastRow}`;};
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

export const CLIENT_FORM_TITLE='Client inventory form';
// Visible columns, left to right, with widths. Everything else is hidden.
export const VISIBLE={product:44,productNumber:20,building:18,room:14,containerCount:13,containerSize:13,containerUnit:12,storage:14,closedUse:15,openUse:15,unit:12};
export const COLUMN_ORDER=[...Object.keys(VISIBLE),...Object.keys(OWNER_COLUMNS).filter(k=>!(k in VISIBLE))];
const ENTRY=['building','room','containerCount','containerSize','containerUnit','storage','closedUse','openUse','unit'];
const NUMERIC=['containerCount','containerSize','storage','closedUse','openUse','totalQuantity'];
export const SPARE_ROWS=100; // empty rows for a product kept in a second location

// A returned client form hides these two answers, so take them from what the client entered.
export function clientFormDefaults(row) {
  const entered=['containerCount','containerSize','storage','closedUse','openUse'].map(k=>String(row[k]??'').trim()).filter(v=>v!=='');
  if(!entered.length)return row;
  const out={...row};
  if(!String(out.quantityBasis??'').trim())out.quantityBasis='Maximum expected';
  if(!String(out.onSite??'').trim()&&entered.some(v=>Number(v.replaceAll(',',''))>0))out.onSite='Yes';
  return out;
}

// Excel's sheet-protection password hash. A random password is used and not kept: it stops casual unprotecting; it is not encryption.
export function passwordHash(p) {
  let h=0;const rot=x=>((x>>14)&1)|((x<<1)&0x7fff);
  for(let i=p.length-1;i>=0;i--)h=rot(h)^p.charCodeAt(i);
  return (rot(h)^p.length^0xCE4B).toString(16).toUpperCase().padStart(4,'0');
}

const NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main',REL='http://schemas.openxmlformats.org/package/2006/relationships',OFFICE='http://schemas.openxmlformats.org/officeDocument/2006/relationships',TYPE='application/vnd.openxmlformats-officedocument.spreadsheetml';
const clean=v=>String(v??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
const cell=(ref,style,v)=>v===''||v===null||v===undefined?`<c r="${ref}" s="${style}"/>`:typeof v==='number'&&Number.isFinite(v)?`<c r="${ref}" s="${style}"><v>${v}</v></c>`:`<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${esc(clean(v))}</t></is></c>`;
// styles: 1 header, 2 locked text, 3 entry text, 4 entry number, 5 title, 6 wrapped text, 7 entry header
function stylesXml() {
  const side=n=>`<${n} style="thin"><color rgb="FFB7C3D0"/></${n}>`;
  const fill=c=>`<fill><patternFill patternType="solid"><fgColor rgb="${c}"/><bgColor indexed="64"/></patternFill></fill>`;
  const xf=(font,fillId,border,{num=0,align='',open=false}={})=>`<xf numFmtId="${num}" fontId="${font}" fillId="${fillId}" borderId="${border}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1" applyNumberFormat="1"><alignment vertical="center" wrapText="1"${align}/><protection locked="${open?0:1}"/></xf>`;
  return `<styleSheet xmlns="${NS}"><fonts count="4"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="16"/><color rgb="FF1F3A5F"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><color rgb="FF1F3A5F"/><name val="Calibri"/><family val="2"/></font></fonts>`+
  `<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill('FF1F3A5F')}${fill('FFEEF2F7')}${fill('FFFFF8DC')}${fill('FFFFE08A')}</fills>`+
  `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${side('left')}${side('right')}${side('top')}${side('bottom')}<diagonal/></border></borders>`+
  `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8">${xf(0,0,0)}${xf(1,2,1,{align:' horizontal="center"'})}${xf(0,3,1)}${xf(0,4,1,{open:true,num:49})}${xf(0,4,1,{open:true,align:' horizontal="center"'})}${xf(2,0,0)}${xf(0,0,0)}${xf(3,5,1,{align:' horizontal="center"'})}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
}
const INSTRUCTIONS=[
  'Fill in the yellow cells on the "Owner inventory" tab. Everything else is locked.',
  'Enter the maximum quantity you expect to have on site, for each building and room.',
  'Storage = in closed containers, not in use. Closed use = used inside a closed system. Open use = exposed to air while used (open tank, dipping, wiping, pouring).',
  'Quantity unit applies to Storage, Closed-use and Open-use quantities. Pick it from the list.',
  'Container count, Container size and Container unit describe the containers (for example 4, 55, gal).',
  'Enter numbers only. Leave a cell blank if you do not know. Enter 0 if there is none.',
  'Same product in another room: use an empty row at the bottom. Copy the Product and Product number cells exactly, then fill in the new building, room and quantities.',
  'Save the file and send the whole workbook back.'
];

export function buildOwnerWorkbook(data, fflate, {projectName='',password=globalThis.crypto.randomUUID().slice(0,12)}={}) {
  const keys=COLUMN_ORDER,hash=passwordHash(password),last=data.length+1+SPARE_ROWS,end=colLetter(keys.length-1);
  const style=(k,spare)=>NUMERIC.includes(k)&&(ENTRY.includes(k))?4:ENTRY.includes(k)||(spare&&(k==='product'||k==='productNumber'))?3:2;
  const value=(k,v)=>NUMERIC.includes(k)&&v!==''&&v!==null&&v!==undefined&&Number.isFinite(Number(v))?Number(v):v;
  const header=`<row r="1" ht="34" customHeight="1">${keys.map((k,i)=>cell(colLetter(i)+'1',ENTRY.includes(k)?7:1,OWNER_COLUMNS[k])).join('')}</row>`;
  const rows=data.map((r,n)=>`<row r="${n+2}">${keys.map((k,i)=>cell(colLetter(i)+(n+2),style(k),value(k,r[k]))).join('')}</row>`).join('');
  const spare=Array.from({length:SPARE_ROWS},(_,n)=>{const row=data.length+2+n;return `<row r="${row}">${Object.keys(VISIBLE).map((k,i)=>cell(colLetter(i)+row,style(k,true),'')).join('')}</row>`;}).join('');
  const cols=keys.map((k,i)=>`<col min="${i+1}" max="${i+1}" width="${VISIBLE[k]||12}" customWidth="1"${k in VISIBLE?'':' hidden="1"'}/>`).join('');
  const protect=`<sheetProtection password="${hash}" sheet="1" objects="1" scenarios="1" autoFilter="0" formatRows="0"/>`;
  const sheet=`<worksheet xmlns="${NS}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${end}${last}"/><sheetViews><sheetView workbookViewId="0" tabSelected="1" zoomScale="110"><pane xSplit="2" ySplit="1" topLeftCell="C2" activePane="bottomRight" state="frozen"/><selection pane="topRight"/><selection pane="bottomLeft"/><selection pane="bottomRight" activeCell="C2" sqref="C2"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18" customHeight="1"/><cols>${cols}</cols><sheetData>${header}${rows}${spare}</sheetData>${protect}<autoFilter ref="A1:${colLetter(Object.keys(VISIBLE).length-1)}${data.length+1}"/>${ownerValidationXml(keys,last)}<pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
  const info=[[5,CLIENT_FORM_TITLE],...(projectName?[[6,'Project: '+projectName]]:[]),[6,''],...INSTRUCTIONS.map((t,i)=>[6,(i+1)+'. '+t])];
  const help=`<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><cols><col min="1" max="1" width="90" customWidth="1"/></cols><sheetData>${info.map(([s,t],i)=>`<row r="${i+1}"${t.length>90?' ht="32" customHeight="1"':''}>${cell('A'+(i+1),s,t)}</row>`).join('')}</sheetData><sheetProtection password="${hash}" sheet="1" objects="1" scenarios="1"/></worksheet>`;
  const names=['Owner inventory','Instructions'];
  const files={
    '[Content_Types].xml':`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPE}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${TYPE}.styles+xml"/>${names.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="${TYPE}.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels':`<Relationships xmlns="${REL}"><Relationship Id="rId1" Type="${OFFICE}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml':`<workbook xmlns="${NS}" xmlns:r="${OFFICE}"><workbookProtection workbookPassword="${hash}" lockStructure="1"/><bookViews><workbookView/></bookViews><sheets>${names.map((n,i)=>`<sheet name="${n}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'Owner inventory'!$A$1:$${colLetter(Object.keys(VISIBLE).length-1)}$${data.length+1}</definedName><definedName name="_xlnm.Print_Titles" localSheetId="0">'Owner inventory'!$1:$1</definedName></definedNames></workbook>`,
    'xl/_rels/workbook.xml.rels':`<Relationships xmlns="${REL}">${names.map((_,i)=>`<Relationship Id="rId${i+1}" Type="${OFFICE}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId3" Type="${OFFICE}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml':stylesXml(),'xl/worksheets/sheet1.xml':sheet,'xl/worksheets/sheet2.xml':help
  };
  return fflate.zipSync(Object.fromEntries(Object.entries(files).map(([k,v])=>[k,fflate.strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+v)])));
}
