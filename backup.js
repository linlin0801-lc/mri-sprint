import {validate,stemKey,isWritten,examModes} from './model.js?v=20261214-coursework-1';

const isObject = value => value && typeof value==='object' && !Array.isArray(value);
const count = n => Number.isSafeInteger(n) && n>=0 ? n : 0;
const idValid = id => /^[a-zA-Z0-9_-]{2,90}$/.test(id) && !(id in Object.prototype);

export function encodeBackup(state) {
  return JSON.stringify({format:'mri-sprint-study',version:1,exportedAt:new Date().toISOString(),study:state},null,2);
}

export function parseBackup(text) {
  const data=JSON.parse(text.replace(/^\uFEFF/,''));
  if (!isObject(data) || (data.format && (data.format!=='mri-sprint-study' || data.version!==1))) throw Error('无法识别此学习备份版本。');
  const payload=data.format?data.study:data;
  if(!isObject(payload) || !isObject(payload.records) || !isObject(payload.stars) || !Array.isArray(payload.custom))
    throw Error('请选择本应用导出的学习记录 JSON 文件。');
  return payload;
}

function reviewedRecord(record){
  return isObject(record) && count(record.attempts)>0 && typeof record.correct==='boolean' ?
    {attempts:count(record.attempts),wrong:Math.min(count(record.wrong),count(record.attempts)),
      correct:record.correct,due:!record.correct,last:count(record.last||0)} : null;
}

function finishedExam(exam){
  return isObject(exam) && Number.isInteger(exam.mode) && Boolean(examModes[exam.mode])
    && count(exam.count)>0 && Number.isInteger(exam.right) && exam.right>=0 && exam.right<=exam.count
    && count(exam.finished)>0;
}
function pickSession(session, known, exam=false){
  if (!isObject(session) || !Array.isArray(session.ids) || !session.ids.length
      || !session.ids.every(id=>known.has(id)) || !Number.isInteger(session.i)
      || session.i<0 || session.i>session.ids.length) return null;
  const ids=[...session.ids];
  if(exam && (
    new Set(ids).size!==ids.length || session.count!==ids.length || session.i>=ids.length ||
    !Number.isInteger(session.mode) || !examModes[session.mode] ||
    !isObject(session.answers) || ids.some(id=>isWritten(known.get(id))))) return null;
  if(exam) {
    const answers=Object.fromEntries(Object.entries(session.answers).filter(([id,value])=>
      ids.includes(id) && Number.isInteger(value) && value>=0 && value<known.get(id).options.length));
    return {ids,i:session.i,count:ids.length,answers,mode:session.mode,created:count(session.created),finished:count(session.finished)||false};
  }
  const item=known.get(ids[session.i]);
  const selected=Number.isInteger(session.selected) && session.selected>=0 &&
    session.selected<(item?.options?.length||0) ? session.selected:null;
  const self=typeof session.self==='boolean'?session.self:null;
  const from=/^(home|all|mri|pdf|history|history-classic|history\/H(?:\d{3}|X-[a-zA-Z0-9-]+)|ct|cases|high|wrong|stars|day12|day13)$/.test(session.from||'')?session.from:'home';
  return {ids,i:session.i,done:session.done===true&&(selected!==null||isWritten(item||{})),selected,
    typed:typeof session.typed==='string'?session.typed.slice(0,24000):'',self,from,shown:Math.min(ids.length,count(session.shown))};
}

export function mergeBackup(current, incoming, published) {
  const known=new Map([...published,...current.custom].map(q=>[q.id,q]));
  const stems=new Set([...known.values()].map(stemKey));
  const custom=[...current.custom], conflicts=new Set();
  for(const q of incoming.custom){
    if(validate(q))continue;
    if(known.has(q.id)){
      if(stemKey(known.get(q.id))!==stemKey(q))conflicts.add(q.id);
      continue;
    }
    if(stems.has(stemKey(q)))continue;
    custom.push(q);known.set(q.id,q);stems.add(stemKey(q));
  }
  const records={...current.records}, stars={...current.stars};
  for(const [id,raw] of Object.entries(incoming.records)){
    if(!idValid(id) || conflicts.has(id))continue;
    const next=reviewedRecord(raw), prev=reviewedRecord(records[id]);
    if(!next)continue;
    records[id]=prev?{...(prev.last>=next.last?prev:next),
      attempts:Math.max(prev.attempts,next.attempts),wrong:Math.max(prev.wrong,next.wrong)}:next;
  }
  for(const [id,value] of Object.entries(incoming.stars))
    if(idValid(id)&&!conflicts.has(id)&&value===true)stars[id]=true;
  const summaries=new Map();
  for(const [id,record] of Object.entries(records)){
    if(!known.has(id))continue;
    const name=known.get(id).topic;
    const stat=summaries.get(name)||{attempts:0,right:0,wrong:0,streak:0,last:0};
    stat.attempts+=count(record.attempts);stat.wrong+=count(record.wrong);
    stat.right=stat.attempts-stat.wrong;
    if(count(record.last)>=stat.last){
      stat.last=count(record.last);
      const a=Object.hasOwn(current.topics,name)?current.topics[name]:null;
      const b=isObject(incoming.topics)&&Object.hasOwn(incoming.topics,name)?incoming.topics[name]:null;
      stat.streak=record.correct?0:Math.min(stat.wrong,Math.max(1,count(a?.streak),count(b?.streak)));
    }
    summaries.set(name,stat);
  }
  const daily={...current.daily};
  if(isObject(incoming.daily))for(const [date,day] of Object.entries(incoming.daily)){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!isObject(day))continue;
    const old=daily[date];
    daily[date]={days:[0,1].map(i=>Math.max(count(old?.days?.[i]),count(day.days?.[i]))),
      exam:Math.max(count(old?.exam),count(day.exam)),review:Math.max(count(old?.review),count(day.review))};
  }
  const exams=new Map(current.exams.map(e=>[`${e.finished}|${e.mode}|${e.count}|${e.right}`,e]));
  if(Array.isArray(incoming.exams)) for(const e of incoming.exams.filter(finishedExam)){
    const k=`${e.finished}|${e.mode}|${e.count}|${e.right}`;
    if(!exams.has(k))exams.set(k,{mode:e.mode,count:e.count,right:e.right,finished:e.finished,
      missed:Array.isArray(e.missed)?e.missed.filter(idValid):[]});
  }
  const session=p=>p?.ids?.every?.(id=>!conflicts.has(id));
  const incomingPractice=session(incoming.practice)?pickSession(incoming.practice,known):null;
  const incomingExam=session(incoming.exam)?pickSession(incoming.exam,known,true):null;
  return {...current,records,stars,custom,daily,topics:Object.fromEntries(summaries),
    exams:[...exams.values()].sort((a,b)=>a.finished-b.finished),
    practice:current.practice||incomingPractice,exam:current.exam||incomingExam};
}
