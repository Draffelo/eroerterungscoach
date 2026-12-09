// Ignore redundant horizontal spacing, but keep meaningful word boundaries and punctuation.
export function isSpacingOnly(original,replacement){
 if(typeof original!=='string'||typeof replacement!=='string')return false;
 const normalize=s=>s.replace(/[ \t\u00a0\u202f]+/g,' ').replace(/^ +| +$/g,'');
 return normalize(original)===normalize(replacement);
}
