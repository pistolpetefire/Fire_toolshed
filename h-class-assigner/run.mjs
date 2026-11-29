#!/usr/bin/env node
// Headless H-Class Assigner. No network, no AI.
//   node h-class-assigner/run.mjs assess input.json [result.json]
//   node h-class-assigner/run.mjs from-assessor assessment.json --edition 2024 --sprinklered yes --story A1 [result.json]
//   node h-class-assigner/run.mjs example
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {assess,rowsFromAssessor,inputFromRows,EXAMPLE_INPUT} from './core.mjs';
const engine=createRequire(import.meta.url)('../maq-control-area/assets/maq-engine.js');
const [cmd,file,...rest]=process.argv.slice(2);
const flag=n=>{const i=rest.indexOf('--'+n);return i<0?null:rest[i+1];};
const positional=rest.filter((x,i)=>!x.startsWith('--')&&!rest[i-1]?.startsWith('--'));
const out=(obj,path)=>{const text=JSON.stringify(obj,null,2);if(path){writeFileSync(path,text+'\n');console.log('Wrote '+path);}else console.log(text);};
try{
  if(cmd==='example')out(EXAMPLE_INPUT);
  else if(cmd==='assess'&&file)out(assess(engine,JSON.parse(readFileSync(file,'utf8'))),positional[0]);
  else if(cmd==='from-assessor'&&file){
    const edition=flag('edition')||'2024',sprinklered=/^(y|yes|true|1)$/i.test(flag('sprinklered')||'no'),story=flag('story')||'A1';
    const a=JSON.parse(readFileSync(file,'utf8')),{rows}=rowsFromAssessor(engine,a,{edition});
    const input=inputFromRows(engine,rows,{project:{name:a.project?.name||'',edition,sprinklered,notes:'Built from an Assessor file. Mapping suggestions and the story are assumptions to confirm.'},story});
    if(!input.areas.length){console.error('No materials with a mappable hazard.');process.exit(2);}
    out({...assess(engine,input),input},positional[0]);
  }else{console.error('Usage: run.mjs assess input.json [out.json] | from-assessor assessment.json --edition 2021|2024 --sprinklered yes|no --story A1 [out.json] | example');process.exit(1);}
}catch(e){console.error('Error: '+e.message);process.exit(2);}
