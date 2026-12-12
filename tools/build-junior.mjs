import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {validate,juniorSubjects} from '../model.js';

const root=new URL('../',import.meta.url);
const refs=JSON.parse(readFileSync(new URL('data/references.json',root),'utf8'));
const questions={206:[],104:[]};
for(const [index,subject] of juniorSubjects.entries()){
  const path=new URL('tools/junior/'+(index+1)+'.txt',root);
  let unit,focus,chapter,ref;
  for(const [row,line] of readFileSync(path,'utf8').trim().split(/\r?\n/).entries()){
    if(!line || line.startsWith('#'))continue;
    if(line.startsWith('@')){
      [unit,focus,chapter,ref]=line.slice(1).split('|');
      assert.ok(unit && focus && Object.hasOwn(refs,ref),path.pathname+':'+(row+1));
      continue;
    }
    const fields=line.split('|');
    assert.ok(fields.length===8||fields.length===9,path.pathname+':'+(row+1));
    const [serial,topic,stem,given,w1,w2,w3,memory,credit]=fields;
    assert.match(serial,/^[ST]\d{2,3}!?$/,line);
    assert.ok(topic && stem && memory,path.pathname+':'+(row+1));
    const code=serial[0]==='S'?'206':'104';
    const id='junior-'+code+'-'+(index+1)+'-'+serial.slice(1).replace('!','');
    const answer=createHash('sha256').update(id).digest()[0]%4;
    const rationale=given.split('~');
    assert.equal(rationale.length,2,id);
    const entries=[w1,w2,w3].map(value=>value.split('~'));
    assert.ok(entries.every(x=>x.length===2 && x[1].length>=4),id);
    entries.splice(answer,0,rationale);
    const source=credit ? {
      label:'公开练习题',title:'OpenStax · Anatomy and Physiology 2e 中文改写',
      url:refs[ref].url,note:credit+' · CC BY-NC-SA 4.0（中文改写）'
    } : {label:'原创模拟题',title:'初级放射医学技术 '+code+' · 大纲定向练习'};
    const q={id,junior:code,subject,unit,focus,chapter:Number(chapter),
      type:/患者|患者在|受检者|技师|检查时/.test(stem)?'A2':'A1',difficulty:'基础',topic,stem,
      options:entries.map(x=>x[0]),answer,explanation:rationale[1],
      distractors:entries.map((v,i)=>i===answer?'':v[1]),memory,
      high:serial.endsWith('!'),ref,source};
    assert.equal(validate(q),'',id);
    questions[code].push(q);
  }
}
for(const [code,items] of Object.entries(questions)){
  writeFileSync(new URL('data/junior-'+code+'.json',root),JSON.stringify(items,null,2)+'\n');
  console.log(code,items.length);
}
