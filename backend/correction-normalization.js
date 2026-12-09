// Ignore redundant horizontal spacing, but keep meaningful word boundaries and punctuation.
export function isSpacingOnly(original,replacement){
 if(typeof original!=='string'||typeof replacement!=='string')return false;
 const normalize=s=>s.replace(/[ \t\u00a0\u202f]+/g,' ').replace(/^ +| +$/g,'');
 return normalize(original)===normalize(replacement);
}

export const correctionKinds=['R','Z','G','A','W'];
export const errorKind=category=>({spelling:'R',punctuation:'Z',grammar:'G',expression:'A'})[category];
export const styleKind=category=>category==='repetition'?'W':'A';
export function normalizeCorrection(x){
 if(!x||typeof x!=='object')return null;
 let kind=x.kind==='K'?'Z':x.kind;
 if(kind==='A'&&x.optional===undefined){
  if(/^Grammatikfehler:/i.test(x.reason||''))kind='G';
  else if(/\b(?:Wortwiederholung|Wiederholung|Wiederholungen|wiederholt sich)\b/i.test(x.reason||''))kind='W';
 }
 if(!correctionKinds.includes(kind))return null;
 return {...x,kind,optional:typeof x.optional==='boolean'?x.optional:kind==='A'||kind==='W'};
}
