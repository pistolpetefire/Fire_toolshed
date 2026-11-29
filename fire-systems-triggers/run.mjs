import { evaluate } from './core.mjs';
import fs from 'node:fs';

const input = JSON.parse(fs.readFileSync(process.argv[2] || 'input.json', 'utf8'));
const out = evaluate(input);
console.log(JSON.stringify(out, null, 2));
