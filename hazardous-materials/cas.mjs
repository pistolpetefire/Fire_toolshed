// CAS Registry number helpers shared by the SDS reader, the semantic checks and the CAS reference cache.
// Check digit: weighted digit sum (right to left, from 1) mod 10 must equal the last digit.
export function validCas(cas) {const m=/^(\d{2,7})-(\d{2})-(\d)$/.exec(cas);if(!m)return false;const d=(m[1]+m[2]).split('').reverse();return d.reduce((n,c,i)=>n+(i+1)*Number(c),0)%10===Number(m[3]);}
// Sheets sometimes print a CAS number with a period or dash where a hyphen belongs (7631.86-9). It is rewritten only when the
// check digit confirms it. With no hyphen at all the first group must have 3+ digits, so section and version numbers are left alone.
export const dashCas=value=>String(value??'').replace(/(?<![\d.\-])(\d{2,7})([.\-\u2010-\u2013])(\d{2})([.\-\u2010-\u2013])(\d)(?![\d]|[.\-]\d)/g,(all,a,x,b,y,d)=>{const n=a+'-'+b+'-'+d;return validCas(n)&&(x==='-'||y==='-'||a.length>2)?n:all;});
export const casTokens=value=>[...new Set(dashCas(value).match(/\b\d{2,7}-\d{2}-\d\b/g)||[])];
