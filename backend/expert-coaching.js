// Local coaching, not a ready-made answer.
export const EXPERT_FORMAT='coaching-v1';
export const expertSchema={type:'object',additionalProperties:false,properties:{explanations:{type:'array',items:{type:'object',additionalProperties:false,properties:{aspect:{type:'string',enum:['Wortwahl','Satzbau','Grammatik','Argumentationslogik','Gewichtung','Aufbau']},original:{type:'string'},hint:{type:'string'},example:{type:'string'},reason:{type:'string'}},required:['aspect','original','hint','example','reason']}},nextQuestion:{type:'string'}},required:['explanations','nextQuestion']};
const aspects=expertSchema.properties.explanations.items.properties.aspect.enum;
const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
export function validateExpertCoaching(v,answer){
 if(!v||!Array.isArray(v.explanations)||v.explanations.length>3||!text(v.nextQuestion,250)||!v.nextQuestion.trim().endsWith('?')||Object.hasOwn(v,'optimized'))throw Error('Ungültiger Expertentipp');
 const seen=new Set(),explanations=[];
 for(const x of v.explanations){
  if(!x||!aspects.includes(x.aspect)||!text(x.original,250)||!answer.includes(x.original)||!text(x.hint,320)||!text(x.reason,250)||typeof x.example!=='string'||x.example.length>85||x.example.trim().split(/\s+/).length>10||/[.!?;\n]/.test(x.example)||seen.has(x.original))throw Error('Ungültiger lokaler Lernhinweis');
  if(x.example.trim()&&(!['Wortwahl','Satzbau','Grammatik'].includes(x.aspect)||x.example.trim()===x.original.trim()||x.original.trim()===answer.trim()))throw Error('Keine vollständige Ersatzlösung');
  seen.add(x.original);explanations.push({aspect:x.aspect,original:x.original,hint:x.hint,example:x.example,reason:x.reason});
 }
 return {format:EXPERT_FORMAT,explanations,nextQuestion:v.nextQuestion};
}
export function cachedExpertCoaching(v,answer){
 if(v?.format!==EXPERT_FORMAT)return null;
 try{return {...validateExpertCoaching(v,answer),model:typeof v.model==='string'?v.model:''}}catch{return null}
}
