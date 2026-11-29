// CAS Registry number helpers shared by the SDS reader, the semantic checks and the CAS reference cache.
// Check digit: weighted digit sum (right to left, from 1) mod 10 must equal the last digit.
export function validCas(cas) {const m=/^(\d{2,7})-(\d{2})-(\d)$/.exec(cas);if(!m)return false;const d=(m[1]+m[2]).split('').reverse();return d.reduce((n,c,i)=>n+(i+1)*Number(c),0)%10===Number(m[3]);}
export const casTokens=value=>[...new Set(String(value??'').match(/\b\d{2,7}-\d{2}-\d\b/g)||[])];
