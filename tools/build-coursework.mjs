import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {validate} from '../model.js';

const root=new URL('../',import.meta.url);
const document={file:'医学影像技术本科课后习题(完整版).doc 12.4.pdf',pages:174,sections:[]};
const references=JSON.parse(readFileSync(new URL('data/references.json',root),'utf8'));
const questions=[];
let section;
for(const [index,line] of readFileSync(new URL('tools/coursework.txt',root),'utf8').split(/\r?\n/).entries()){
  if(!line.trim()||line.startsWith('#')) continue;
  const row='tools/coursework.txt:'+(index+1);
  const fields=line.split('|');
  if(line.startsWith('@')){
    const [id,title,from,to]=fields;
    assert.equal(fields.length,4,row);
    section={id:id.slice(1),title,from:Number(from),to:Number(to)};
    document.sections.push(section);
    continue;
  }
  assert.ok(fields.length===12||fields.length===13,row);
  const [serial,page,chapter,ref,type,topic,stem,correct,w1,w2,w3,memory,guide]=fields;
  const id='coursework-'+serial;
  const sourcePage=Number(page);
  assert.ok(section && sourcePage>=section.from && sourcePage<=section.to,row);
  assert.ok(Object.hasOwn(references,ref),row);
  const answer=createHash('sha256').update(id).digest()[0]%4;
  const rationale=correct.split('~');
  const entries=[w1,w2,w3].map(entry=>entry.split('~'));
  entries.splice(answer,0,rationale);
  assert.ok(entries.every(entry=>entry.length===2 && entry[0] && entry[1].length>=10),row);
  const q={id,coursework:section.id,chapter:Number(chapter),type,topic,stem,difficulty:'基础',
    options:entries.map(([option])=>option),answer,explanation:rationale[1],
    distractors:entries.map(([,reason],i)=>i===answer?'':reason),memory,ref,guide,
    source:{label:'PDF改编题',title:'本科课后习题 · 考点改写',file:document.file,page:sourcePage}};
  assert.equal(validate(q),'',row);
  questions.push(q);
}
writeFileSync(new URL('data/coursework-bank.json',root),JSON.stringify({document,questions},null,2)+'\n');
console.log('本科课后习题改编',questions.length);
