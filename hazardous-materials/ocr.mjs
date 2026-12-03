// Reads scanned SDS pages with Tesseract, entirely in this browser. No network service and no AI call: every file is served with the app.
const base=new URL('./vendor/ocr/',import.meta.url).href;
export const MIN_TEXT=200;        // fewer non-space characters than this: treat the page as a picture
export const MIN_CONFIDENCE=60;   // below this the reading is not trusted and the source stays "Needs OCR"
let pool;
function load(){return globalThis.Tesseract?Promise.resolve():new Promise((ok,fail)=>{const s=document.createElement('script');s.src=base+'tesseract.min.js';s.onload=ok;s.onerror=()=>fail(Error('The scanned-page reader did not load.'));document.head.appendChild(s);});}
export const ocrWorkers=()=>Math.max(1,Math.min(4,(globalThis.navigator?.hardwareConcurrency||2)-1));
async function start(){await load();const T=globalThis.Tesseract,scheduler=T.createScheduler();
  for(let i=0;i<ocrWorkers();i++)scheduler.addWorker(await T.createWorker('eng',1,{workerPath:base+'worker.min.js',corePath:base,langPath:base.replace(/\/$/,''),workerBlobURL:false,cacheMethod:'none'}));
  return scheduler;}
export async function recognize(canvas){pool||=start().catch(e=>{pool=null;throw e;});const {data}=await (await pool).addJob('recognize',canvas);return {text:data.text,confidence:data.confidence};}
