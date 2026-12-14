import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {chapters,sources,types,juniorSubjects,stemKey,validate} from '../model.js';

const path = new URL('../', import.meta.url);
const read = file => JSON.parse(readFileSync(new URL(file,path),'utf8'));
const core = read('data/questions.json');
const pdf = read('data/pdf-bank.json');
const historical = read('data/history-bank.json');
const sanji = read('data/sanji-bank.json');
const junior = {206:read('data/junior-206.json'),104:read('data/junior-104.json')};
const juniorOutline = read('data/junior-outline.json');
const coursework = read('data/coursework-bank.json');
const pdfDocuments = new Map([...pdf.documents,coursework.document].map(d=>[d.file,d.pages]));
const pdfQuestions = [...pdf.questions,...coursework.questions];
const bank = [...core,...pdfQuestions,...historical.questions,...sanji.questions,...junior[206],...junior[104]];
const references = read('data/references.json');
const manifest = read('manifest.json');
const knowledge = read('data/knowledge.json');
const steps = read('data/calculation-steps.json');
const ids = new Set();
const stems = new Set();
const groups = new Map();
assert.ok(Array.isArray(bank) && bank.length);
for (const q of bank) {
  assert.equal(validate(q),'',q.id);
  assert.ok(!ids.has(q.id),`重复 ID ${q.id}`);
  assert.ok(!stems.has(stemKey(q)),`重复题干 ${q.id}`);
  assert.ok(!q.ref || Object.hasOwn(references,q.ref),`无法解析的参考键 ${q.id}`);
  if(q.type==='计算')assert.ok(steps[q.id]?.length>=3,`缺少计算步骤 ${q.id}`);
  if(!q.historyId&&!q.sanji&&!q.junior&&!q.coursework)assert.ok(knowledge[q.topic]?.principle&&knowledge[q.topic]?.example&&
    knowledge[q.topic]?.rows?.length>=2,`缺少原理、临床实例或对照 ${q.id}`);
  ids.add(q.id);
  stems.add(stemKey(q));
  if (q.group) {
    if (!groups.has(q.group)) groups.set(q.group,q);
    const prototype = groups.get(q.group);
    assert.equal(q.context,prototype.context,`共用题干不一致 ${q.group}`);
    if (q.type==='B1') assert.deepEqual(q.options,prototype.options,`B1 选项组不一致 ${q.group}`);
  }
}
for (const q of pdfQuestions) {
  assert.equal(q.source.label,'PDF改编题',q.id);
  assert.ok(q.source.page<=pdfDocuments.get(q.source.file),`PDF 页码超出文件范围 ${q.id}`);
}
for (const file of pdfDocuments.keys()) assert.ok(pdfQuestions.some(q=>q.source.file===file),`未覆盖 PDF ${file}`);
const courseworkSections=new Map(coursework.document.sections.map(section=>[section.id,section]));
assert.equal(courseworkSections.size,coursework.document.sections.length);
for(const q of coursework.questions){
  const section=courseworkSections.get(q.coursework);
  assert.ok(q.id.startsWith('coursework-') && section && q.ref,q.id);
  assert.equal(q.source.file,coursework.document.file,q.id);
  assert.ok(q.source.page>=section.from && q.source.page<=section.to,q.id);
  assert.ok(!q.guide || Object.hasOwn(knowledge,q.guide),q.id);
}
for(const section of courseworkSections.values())
  assert.ok(coursework.questions.some(q=>q.coursework===section.id),section.id);
const historicalIds=new Set(historical.topics.map(t=>t.id));
assert.equal(historicalIds.size,240);
assert.equal(historical.topics.length,240);
for (const [i,t] of historical.topics.entries()) {
  assert.equal(t.id,'H'+String(i+1).padStart(3,'0'));
  const matching=historical.questions.filter(q=>q.historyId===t.id);
  for (const kind of ['原理题','易混淆辨析','临床应用']) assert.ok(matching.some(q=>q.historyMode===kind),`${t.id} 缺少 ${kind}`);
}
for (const q of historical.questions) {
  assert.equal(q.source.label,'个人学习记录改编',q.id);
  assert.ok(historicalIds.has(q.historyId),q.id);
  for (const p of q.source.relatedPdf) assert.ok(p.page<=pdfDocuments.get(p.file),`关联 PDF 页码超出范围 ${q.id}`);
}
assert.ok(sanji.questions.length>=300 && sanji.questions.length<=500,'三基专项题量超出目标范围');
assert.equal(sanji.sections.length,12);
const sanjiKeys = new Set(sanji.sections.map(s=>s.key));
assert.equal(sanjiKeys.size,sanji.sections.length);
for (const q of sanji.questions) {
  assert.ok(sanjiKeys.has(q.sanji) && q.id.startsWith('sanji-'+q.sanji+'-'),q.id);
  assert.equal(q.source.label,'原创模拟题',q.id);
  assert.ok(q.ref && q.options.length===4 && q.explanation.length>=18 && q.memory.length>=9,q.id);
}
for (const section of sanji.sections) {
  const items=sanji.questions.filter(q=>q.sanji===section.key);
  assert.ok(items.length>=10 && section.highlights.length>=2,section.name);
  assert.deepEqual(section.highlights,items.filter(q=>q.high).map(q=>q.id),section.name);
}
assert.equal(juniorOutline.length,juniorSubjects.length);
for(const [code,items] of Object.entries(junior)){
  const isMaster=code==='206';
  assert.ok(items.length>=(isMaster?300:200) && items.length<=(isMaster?800:500),code);
  for(const [index,subject] of juniorSubjects.entries()){
    const units=juniorOutline[index].filter(unit=>unit['more'+code]);
    const entries=items.filter(q=>q.subject===subject);
    assert.ok(entries.length>=(isMaster?75:50),`${code} · ${subject}`);
    for(const unit of units)assert.ok(entries.some(q=>q.unit===unit.key),`${code} 尚未覆盖单元 ${unit.title}`);
    for(const q of entries){
      assert.equal(q.junior,code,q.id);
      assert.ok(q.id.startsWith('junior-'+code+'-'+(index+1)+'-'),q.id);
      assert.ok(units.some(unit=>unit.key===q.unit) && q.focus,q.id);
      assert.ok(q.difficulty==='基础' && q.options?.length===4 && q.ref &&
        q.explanation.length>=18 && q.memory.length>=9,q.id);
      assert.ok(['原创模拟题','公开练习题'].includes(q.source.label),q.id);
      if(q.source.label==='公开练习题')assert.ok(q.source.note?.includes('CC BY-NC-SA 4.0'),q.id);
    }
  }
  assert.ok(items.every(q=>juniorSubjects.includes(q.subject)),code);
}
const files = read('offline-files.json');
assert.ok(files.includes('./data/sanji-bank.json'),'三基题库未纳入离线清单');
const app=readFileSync(new URL('app.js',path),'utf8');
for(const name of ['junior-206','junior-104','junior-outline','references','coursework-bank']){
  const file=files.find(item=>item.startsWith('./data/'+name+'.json?v='));
  assert.ok(file && app.includes("'" + file + "'"),'题库资料和离线清单版本不一致 '+name);
}
assert.equal(new Set(files).size,files.length);
for (const file of files) assert.ok(existsSync(new URL(file,path)),`缺少离线文件 ${file}`);
for (const icon of manifest.icons) assert.ok(files.includes(icon.src),`图标未缓存 ${icon.src}`);
assert.equal(manifest.name,'核磁笔试冲刺');
assert.equal(manifest.display,'standalone');
for(const guide of Object.values(knowledge))if(guide.diagram)
  assert.ok(files.includes(`./diagrams/${guide.diagram}.png`),`示意图未缓存 ${guide.diagram}`);
const html=readFileSync(new URL('index.html',path),'utf8');
for(const match of html.matchAll(/href="(\.\/splash\/[^"]+)"/g)) assert.ok(files.includes(match[1]),`启动页未缓存 ${match[1]}`);
const chapterCounts = chapters.map((name,i)=>({name, count:bank.filter(q=>q.chapter===i).length}));
if (process.argv.includes('--core')) assert.deepEqual(chapters.map((_,i)=>core.filter(q=>q.chapter===i).length),[175,125,75,50,50,25]);
console.log(JSON.stringify({
  total: bank.length,
  pdfDocuments:pdfDocuments.size,
  pdfPages:[...pdfDocuments.values()].reduce((total,n)=>total+n,0),
  courseworkQuestions:coursework.questions.length,
  courseworkSections:[...courseworkSections.values()].map(section=>({
    name:section.title,count:coursework.questions.filter(q=>q.coursework===section.id).length
  })),
  historicalTopics:historical.topics.length,
  historicalQuestions:historical.questions.length,
  historicalWithPDF:historical.topics.filter(t=>t.relatedPdf.length).length,
  sanjiQuestions:sanji.questions.length,
  sanjiHighlights:sanji.sections.reduce((count,s)=>count+s.highlights.length,0),
  sanjiSections:sanji.sections.map(s=>({name:s.name,count:sanji.questions.filter(q=>q.sanji===s.key).length})),
  junior:Object.fromEntries(Object.entries(junior).map(([code,items])=>[code,{
    total:items.length,subjects:Object.fromEntries(juniorSubjects.map(s=>[s,items.filter(q=>q.subject===s).length])),
    licensed:items.filter(q=>q.source.label==='公开练习题').length,high:items.filter(q=>q.high).length
  }])),
  chapters: chapterCounts,
  types: Object.fromEntries(types.map(t=>[t,bank.filter(q=>q.type===t).length])),
  sources: Object.fromEntries(sources.map(s=>[s,bank.filter(q=>q.source.label===s).length])),
},null,2));
