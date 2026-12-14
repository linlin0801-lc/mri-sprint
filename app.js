import {chapters,types,sources,examModes,juniorSubjects,isWritten,validate,shuffle,stemKey,parseTable,chapterStats} from './model.js?v=20261214-coursework-1';
import {historyCoverage,normalizeHistory,priorities,suggestHistory} from './history.js';
import {createStudyStore} from './study-store.js';
import {encodeBackup,parseBackup,mergeBackup} from './backup.js?v=20261214-coursework-1';
import {monitorOffline,downloadOffline} from './offline.js?v=20261214-coursework-1';
const view = document.querySelector('#view');
const nav = document.querySelector('#nav');
const esc = x => String(x ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key = 'mri-sprint-study-v1';
const letters = 'ABCDEF';
const icons={
 home:'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z', book:'M4 4h7l1 2 1-2h7v15h-7l-1 2-1-2H4zM12 6v14',
 exam:'M8 4H5v17h14V4h-3M8 3h8v4H8zM8 11h8m-8 4h6',
 star:'m12 3 2.6 5.5 6.1.8-4.4 4.4 1 6.1-5.3-2.9-5.3 2.9 1-6.1-4.4-4.4 6.1-.8z',
 stats:'M4 20V9m5 11V5m5 15v-7m5 7V3', file:'M5 3h9l5 5v13H5zM14 3v5h5M8 12h8m-8 4h8',
 mr:'M3 12h4l3-7 4 14 3-7h4', target:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-4 0a5 5 0 1 1-10 0 5 5 0 0 1 10 0Zm-5 0h.01',
 cross:'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z', layers:'m3 8 9-5 9 5-9 5-9-5zm0 5 9 5 9-5M3 18l9 5 9-5',
 bolt:'m13 2-9 12h7l-1 8 10-12h-8z', wrong:'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm-3 6 6 6m0-6-6 6',
 clock:'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm0 4v5l3 2',
 upload:'M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6',
 arrow:'M5 12h14m-6-6 6 6-6 6'
};
const icon = k => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k] || icons.book}"/></svg>`;
const sessions=[
 {id:'junior206',title:'初级技师 206',icon:'book',desc:'优先复习 · 四个科目',filter:q=>q.junior==='206'},
 {id:'junior104',title:'初级技士 104',icon:'target',desc:'基础补充 · 四个科目',filter:q=>q.junior==='104'},
 {id:'all',title:'中级技师专项题库',icon:'book',desc:'376 · 进阶训练',filter:q=>!q.historyId && q.difficulty!=='基础'},
 {id:'sanji',title:'三基三严专项题库',icon:'cross',desc:'基本理论、基本知识、基本技能',filter:q=>!!q.sanji},
 {id:'mri',title:'MRI专项训练',icon:'mr',desc:'原理、临床与安全',filter:q=>q.chapter<2},
 {id:'pdf',title:'PDF资料专项训练',icon:'file',desc:'按文件和页码复习',filter:q=>q.source.label==='PDF改编题'},
 {id:'coursework',title:'本科课后习题',icon:'file',desc:'X 线、CT、DSA、MRI 与核医学',filter:q=>!!q.coursework},
 {id:'history',title:'我的历史提问',icon:'target',desc:'逐题训练与个人薄弱点',filter:q=>!!q.historyId},
 {id:'history-classic',title:'原版个人考点练习',icon:'target',desc:'首版整理的个人复习重点',filter:q=>q.history && !q.historyId,secondary:true},
 {id:'ct',title:'CT与放射综合',icon:'layers',desc:'CT、DR、解剖与质控',filter:q=>q.chapter>=2},
 {id:'cases',title:'临床案例题',icon:'cross',desc:'检查选择与临床情境',filter:q=>['A2','A3/A4','病例分析'].includes(q.type)},
 {id:'high',title:'高频易错题',icon:'bolt',desc:'重点概念与参数辨析',filter:q=>q.high || !!state.records[q.id]?.wrong},
 {id:'exam',title:'模拟笔试',icon:'exam',desc:'30 / 50 / 100 题'},
 {id:'wrong',title:'我的错题本',icon:'wrong',desc:'复习待巩固的错题',filter:q=>!!state.records[q.id]?.due},
 {id:'stars',title:'收藏题目',icon:'star',desc:'复习手动标记的题目',filter:q=>!!state.stars[q.id]},
 {id:'review',title:'考前必背知识点',icon:'clock',desc:'对照表与个人易错点'},
 {id:'knowledge',title:'知识点复习',icon:'book',desc:'直接查看解析与示意图'}
];
const plans=[
 {day:'2026-12-12',name:'206 初级 MRI 原理与读图',goal:'练习初级 MRI 原理、加权、序列与参数',href:'#day12',chapter:0,count:30},
 {day:'2026-12-13',name:'206 初级检查技术与设备',goal:'复习 MRI 安全、CT、X 线体位和设备，以 104 补基础',href:'#day13',chapter:null,count:30},
 {day:'2026-12-14',name:'206 模拟笔试、错题复刷与高频背诵',goal:'交卷 1 次，复刷错题并浏览初级必背考点',href:'#exam',count:1},
 {day:'2026-12-15',name:'初级必背与个人易错点',goal:'快速浏览初级重点，优先看个人易错点',href:'#junior-review',count:1}
];
const sanjiExamMode=5;
const juniorExamModes={206:6,104:7,basis:8,mri:9};
const juniorTargets={206:800,104:500};
const isJuniorMRI=q=>q.junior && (q.unit==='mr' || q.chapter===0 || /钆|MRI/.test(q.topic));
const weights=[35,25,15,10,10,5];
let state = {records:{},stars:{},topics:{},custom:[],daily:{},practice:null,exam:null,exams:[]};
let storageError = '';
const studyStore=createStudyStore(key,message=>{
  storageError=message;
  const area=document.querySelector('#storage-error');
  if(area){area.hidden=!message;area.textContent=message;}
});
let bank=[], refs={}, review=[], guides={}, calculationSteps={}, historyCases=new Map(), pdfDocuments=[], historyTopics=[], quiz=null, pdfReport=[], pdfName='', notice='', examReview=false;
let historyFilters={search:'',group:'',status:'',priority:''};
let historyDraft=null;
let offlineState={phase:'pending',done:0,total:0};
let knowledgeFilters={search:'',chapter:'',page:1};
let sanjiSections=[];
let juniorOutline=[];
let courseworkDocument;
let selectedExamMode=juniorExamModes[206];
const dateCN = (now=Date.now()) => new Date(now+8*3600*1000).toISOString().slice(0,10);
const get = url => fetch(url).then(r=>{if(!r.ok) throw Error(url); return r.json();});
const query = (selector,root=view) => root.querySelector(selector);
const btn = (label,action,primary=false) => `<button class="btn ${primary?'primary':''}" type="button" data-action="${action}">${label}</button>`;
const link = (label,href,primary=false) => `<a class="btn ${primary?'primary':''}" href="${href}">${label}</a>`;
const rows = (head,body,cls='stats') => `<table class="${cls}"><thead><tr>${head.map(c=>`<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${body.map(row=>`<tr>${row.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const tag = s => `<span class="tag">${esc(s)}</span>`;
const heading = (title,sub='') => `<div class="page-head"><h1>${esc(title)}</h1>${sub?`<p>${esc(sub)}</p>`:''}</div>`;
const today=()=>dateCN();
function dayLog(){return (state.daily[today()] ??= {days:[0,0],exam:0,review:0});}
function save() {
  return studyStore.save(state);
}
const questions = () => [...bank,...state.custom];
const byId = id => questions().find(q=>q.id===id);
const pool = id => id==='day12'? questions().filter(q=>q.junior==='206' && isJuniorMRI(q)) : id==='day13'? questions().filter(q=>q.junior==='206' && ['专业知识','专业实践能力'].includes(q.subject)) : questions().filter(sessions.find(s=>s.id===id)?.filter || (()=>true));
const topicStat = q => Object.hasOwn(state.topics,q.topic) ? state.topics[q.topic] : {};
const weakTopics = () => Object.entries(state.topics).filter(([,x])=>x.wrong>0).sort((a,b)=>b[1].streak-a[1].streak || b[1].wrong/b[1].attempts-a[1].wrong/a[1].attempts || b[1].wrong-a[1].wrong);
const navItems=[['home','复习首页','home'],['junior206','刷题题库','book'],['exam','模拟笔试','exam'],['wrong','错题本','wrong'],['stats','学习统计','stats'],['manage','题库管理','upload']];
const route = () => location.hash.slice(1) || 'home';
function render(focus=false) {
  const r=route();
  const active=navItems.some(x=>x[0]===r)?r:(r==='quiz' || r.startsWith('history') || r.startsWith('knowledge') || r.startsWith('junior-') || r==='sanji-review' || sessions.some(s=>s.id===r))?'junior206':'home';
  nav.innerHTML=navItems.map(([id,label,glyph])=>`<a class="nav-link" href="#${id}" ${active===id?'aria-current="page"':''}>${icon(glyph)}${label}</a>`).join('');
  let content;
  if(r==='home') content=home();
  else if(r==='history') content=historyPanel();
  else if(r==='history-new') content=historyComposer();
  else if(r.startsWith('history/')) content=historyTopic(r.slice(8));
  else if(r==='quiz') content=practice();
  else if(r==='exam') content=exam();
  else if(r==='stats') content=stats();
  else if(r==='manage') content=manage();
  else if(r==='review') content=quickReview();
  else if(r==='sanji-review') content=sanjiReview();
  else if(r==='junior-review') content=juniorReview();
  else if(r==='junior-outline/206' || r==='junior-outline/104') content=juniorCoverage(r.slice(-3));
  else if(r==='knowledge') content=knowledgeLibrary();
  else if(r.startsWith('knowledge/')) content=knowledgeDetail(r.slice(10));
  else if(sessions.some(s=>s.id===r) || ['day12','day13'].includes(r)) content=browse(r);
  else content=home();
  view.innerHTML=`<p id="storage-error" class="notice error" role="alert" ${storageError?'':'hidden'}>${esc(storageError)}</p>${notice?`<p role="status" class="notice">${esc(notice)}</p>`:''}${content}`;
  updateOfflineUI(offlineState);
  if(focus){view.focus({preventScroll:true});window.scrollTo(0,0);}
}
function go(hash) {notice=''; if(route()===hash) render(true); else location.hash=hash;}
window.addEventListener('hashchange',()=>{notice='';render(true);});
function updateOfflineUI(next){
  offlineState=next;
  const {phase,done,total}=next;
  const label=document.querySelector('#offline');
  const text={
    ready:navigator.onLine?'离线已就绪':'离线使用中',
    unsupported:'当前浏览器无法安装离线包',
    failed:'下载未完成，可重试',
    missing:'尚未下载完整',
    pending:'等待离线缓存',
    'update-ready':'新版已就绪，请刷新',
    downloading:total?`正在下载 ${Math.round(done*100/total)}%`:'正在准备下载'
  }[phase];
  label.textContent=text;
  label.classList.toggle('ready',phase==='ready');
  const detail=query('#offline-detail');
  if(!detail)return;
  const progress=query('#offline-progress');
  const button=query('[data-action="offline-download"]');
  button.disabled=phase==='unsupported'||phase==='downloading';
  button.textContent=phase==='update-ready'?'打开新版题库':'下载全部离线题库';
  const percent=total?Math.round(done*100/total):0;
  detail.textContent=`${bank.length} 道内置题 · ${text}${total?` · ${done}/${total} 项资源`:''}`;
  progress.max=100;
  if(phase==='downloading'&&!total)progress.removeAttribute('value');else progress.value=phase==='ready'?100:percent;
}

function home(){
  const records=Object.values(state.records);
  const pending=records.filter(x=>x.due).length;
  const days=Math.round((Date.parse('2026-12-15')-Date.parse(today()))/86400000);
  const nowPlan=plans.find(p=>p.day>=today());
  const done=state.daily[today()] || {};
  const planText=nowPlan ? nowPlan.goal + (today()===nowPlan.day? ` · 今日 ${nowPlan===plans[0]?done.days?.[0]||0:nowPlan===plans[1]?done.days?.[1]||0:nowPlan===plans[2]?done.exam||0:done.review||0}/${nowPlan.count}`:'') : '可继续复盘模拟卷与个人错题';
  return `<section class="hero"><div class="hero-copy"><div class="hero-date">${icon('clock')} 2026 年 12 月 15 日 · 招聘笔试</div>
    <h1>${days>0?`距离笔试还有 ${days} 天`:days===0?'今天参加笔试':'继续巩固医学影像技术'}</h1>
    <p>${nowPlan?esc(nowPlan.name):'模拟笔试、错题复练与高频考点'}</p>
    <div class="hero-actions">${link('开始初级技师 206 '+icon('arrow'),'#junior206',true)}${link('初级技士 104','#junior104')}</div></div><div class="scanner" aria-hidden="true"></div></section>
    <div class="metrics"><div class="metric"><strong>${questions().length}</strong><span>可练题目</span></div><div class="metric"><strong>${records.length}</strong><span>已练题目</span></div><div class="metric"><strong>${pending}</strong><span>待复练错题</span></div></div>
    <section class="panel offline-panel"><div><h2>离线题库</h2><p id="offline-detail" class="muted"></p><progress id="offline-progress" aria-label="离线下载进度"></progress></div>${btn('下载全部离线题库','offline-download',true)}</section>
    <div class="section-head"><h2>专项训练</h2><a href="#stats"><small>查看掌握情况</small></a></div>
    <div class="tile-grid">${sessions.filter(s=>!s.secondary).map(s=>`<a class="tile" href="#${s.id}"><span class="tile-ico">${icon(s.icon)}</span><span><strong>${s.title}</strong><small>${s.filter?`${pool(s.id).length} 题 · ` :''}${s.desc}</small></span></a>`).join('')}</div>
    <div class="section-head"><h2>冲刺安排</h2><small>北京时间</small></div>
    <div class="task-row"><div><strong>${nowPlan?esc(nowPlan.name):'个人错题复盘'}</strong><p>${esc(planText)}</p></div>${link('去复习',nowPlan?.href||'#wrong')}</div>
    ${nowPlan===plans[2]?`<div class="actions">${link('复刷错题','#wrong')}${link('浏览必背对照表','#review')}</div>`:''}
    <details class="panel"><summary>查看 12 月 12–15 日复习安排</summary>${rows(['日期','任务'],plans.map(p=>[p.day.slice(5),p.name]))}</details>`;
}
function browse(id) {
  const s=sessions.find(x=>x.id===id);
  const items=pool(id);
  const title=s?.title || (id==='day12'?plans[0].name:plans[1].name);
  const code=id==='junior206'||id==='junior104'?id.slice(-3):null;
  const empty={wrong:'当前没有待复练的错题。',stars:'答题时点击收藏，题目会出现在这里。',pdf:'当前没有已入库的 PDF 改编题。可以先导入 PDF 检查逐页提取结果，再添加带文件名和页码的题目。'};
  const fileCounts=new Map();
  if(id==='pdf') for(const q of items) fileCounts.set(q.source.file,(fileCounts.get(q.source.file)||0)+1);
  const pdfSource=id==='pdf' && pdfDocuments.length ? `${pdfDocuments.length} 份资料 · ${pdfDocuments.reduce((total,d)=>total+d.pages,0)} 页来源资料` : '';
  const courseworkSections=id==='coursework'?courseworkDocument.sections.map(section=>({
    ...section,count:items.filter(q=>q.coursework===section.id).length
  })):[];
  return heading(title,code?`已收录 ${items.length} 题 · 目标 ${juniorTargets[code]} 题`:`${items.length} 题 · ${s?.desc || '当天复习范围'}`) +
  (code?`<div class="actions">${btn('初级模拟卷','select-exam:'+juniorExamModes[code],true)}${link('初级考前必背','#junior-review')}${link('查看大纲覆盖','#junior-outline/'+code)}${link('本科课后习题','#coursework')}</div>`:'')+
  (id==='sanji'?`<div class="actions">${link('三基考前必背','#sanji-review',true)}${btn('三基专项模拟卷','sanji-exam')}</div>`:'')+
  (items.length?`<section class="panel"><form id="practice-form" class="form" data-pool="${id}">
    ${fileCounts.size?`<label>来源文件<select name="sourceFile"><option value="">全部 PDF</option>${[...fileCounts].map(([file,count])=>`<option value="${esc(file)}">${esc(file)}（${count} 题）</option>`).join('')}</select></label>`:''}
    ${code?`<label>选择考试科目<select name="subject"><option value="">全部科目</option>${juniorSubjects.map(subject=>`<option value="${esc(subject)}">${esc(subject)}（${items.filter(q=>q.subject===subject).length} 题）</option>`).join('')}</select></label>`:
    courseworkSections.length?`<label>选择资料章节<select name="coursework"><option value="">全部章节</option>${courseworkSections.map(section=>`<option value="${esc(section.id)}">${esc(section.title)}（${section.count} 题）</option>`).join('')}</select></label>`:
    id==='sanji'? `<label>选择专题<select name="sanji"><option value="">全部专题</option>${sanjiSections.map(s=>`<option value="${esc(s.key)}">${esc(s.name)}（${items.filter(q=>q.sanji===s.key).length} 题）</option>`).join('')}</select></label>`:
    `<label>选择章节<select name="chapter"><option value="">全部章节</option>${chapters.map((c,i)=>items.some(q=>q.chapter===i)?`<option value="${i}">${c}（${items.filter(q=>q.chapter===i).length}）</option>`:'').join('')}</select></label>`}
    <label>题型<select name="type"><option value="">全部题型</option>${types.filter(t=>items.some(q=>q.type===t)).map(t=>`<option>${t}</option>`).join('')}</select></label>
    <label>抽题数量<select name="count"><option value="15">15 题</option><option value="30">30 题</option><option value="50">50 题</option><option value="10000">全部</option></select></label>
    <div class="actions"><button class="btn primary" type="submit" name="order" value="random">随机抽题</button><button class="btn" type="submit" name="order" value="ordered">顺序练习</button></div></form></section>`
    :`<section class="panel"><p>${empty[id] || '暂无匹配题目。'}</p></section>`) +
    (id==='pdf'?`${pdfSource?`<details class="panel"><summary>${pdfSource}</summary>${rows(['文件','页数','改编题'],pdfDocuments.map(d=>[d.file,d.pages,fileCounts.get(d.file)||0]))}</details>`:''}<div class="actions">${link('导入资料','#manage')}</div>`:'')+
    (courseworkSections.length?`<details class="panel"><summary>来源与章节覆盖</summary><p>${esc(courseworkDocument.file)} · ${courseworkDocument.pages} 页</p>${rows(['章节','PDF 页码','已入库'],courseworkSections.map(section=>[section.title,`${section.from}–${section.to}`,section.count]))}<p>已入库题目按所选考点改写。解析附具体页码和核对资料。</p></details>`:'')+
    (['wrong','stars','history','pdf','coursework'].includes(id)&&items.length?`<details class="panel"><summary>浏览题目及对应知识点</summary>${items.map(q=>`<div class="section-head"><span>${esc(q.topic)} · ${esc(q.stem)}</span>${btn('练习','single:'+q.id)}</div>`).join('')}</details>`:'');
}
const historical = () => historyCoverage(historyTopics,questions(),state.records);
const rate = t => t.done ? `${Math.round(t.right*100/t.done)}%` : '—';
const weakHistory = t => t.due>0;
const historyUsage = t => `${t.items.length} 题 · 已完成 ${t.done} · 正确率 ${rate(t)}`;
const historyOption = (value,label,current) => `<option value="${esc(value)}" ${value===current?'selected':''}>${esc(label)}</option>`;

function filterHistory(entries) {
  const {search,group,status,priority}=historyFilters;
  const key=normalizeHistory(search);
  return entries.filter(t=>(!key||normalizeHistory(t.id+' '+t.title).includes(key))
    &&(!group||t.category===group)&&(!priority||t.priority.includes(priority))
    &&(!status||(status==='weak'?weakHistory(t):status==='done'?t.done>0:t.done===0)));
}
function historyPanel() {
  const entries=historical(), filtered=filterHistory(entries);
  const base=entries.filter(t=>/^H\d{3}$/.test(t.id));
  const available=base.filter(t=>t.items.length).length;
  const practiced=base.filter(t=>t.done).length;
  const allDone=entries.reduce((n,t)=>n+t.done,0);
  const allRight=entries.reduce((n,t)=>n+t.right,0);
  const weak=entries.filter(weakHistory).sort((a,b)=>b.due-a.due || a.right/a.done-b.right/b.done);
  const groups=[...new Set(entries.map(t=>t.category))];
  const summary=[[`${available}/${base.length}`,'已建题考点'],[`${practiced}/${base.length}`,'已练考点'],[rate({right:allRight,done:allDone}),'历史题正确率']];
  return heading('我的历史提问与个人薄弱知识点题库','按编号复习原理、易混淆辨析和临床应用。')+
    `<div class="metrics">${summary.map(([value,label])=>`<div class="metric"><strong>${value}</strong><span>${label}</span></div>`).join('')}</div>
    <section class="panel"><h2>个人重点</h2><div class="actions history-actions">
    ${priorities.map((p,i)=>btn(esc(p),'history-focus:'+i,historyFilters.priority===p)).join('')}</div></section>
    <section class="panel"><h2>待巩固考点</h2>
    <p class="muted">${weak.length?`有 ${weak.length} 个考点的最近作答仍有错题。`:'完成练习后，这里会显示待巩固考点。'}</p>
    ${weak.length?`<ul class="history-weak">${weak.slice(0,4).map(t=>`<li><a href="#history/${esc(t.id)}">${esc(t.id+' · '+t.title)}</a><small>待巩固 ${t.due} 题</small></li>`).join('')}</ul>`:''}
    <div class="actions">${weak.length?btn('复练历史错题','history-retry',true):''}${link('新增一条提问','#history-new')}</div></section>
    <section class="panel"><h2>考点覆盖率</h2><p class="muted">完成数与正确率按每题最近一次提交或自评计算。</p>
    <form id="history-filter" class="form">
    <label>搜索编号或原提问<input name="search" value="${esc(historyFilters.search)}" placeholder="如 H021、回波间距"></label>
    <div class="split"><label>专题<select name="group">${historyOption('','全部专题',historyFilters.group)}${groups.map(g=>historyOption(g,g,historyFilters.group)).join('')}</select></label>
    <label>练习状态<select name="status">${[['','全部状态'],['weak','待巩固'],['new','未开始'],['done','已练习']].map(([v,l])=>historyOption(v,l,historyFilters.status)).join('')}</select></label></div>
    <div class="actions"><button class="btn primary" type="submit">筛选考点</button>${btn('清除筛选','history-clear')}${filtered.length?btn('抽取匹配练习','history-random'):''}</div>
    </form></section>
    <div class="section-head"><h2>匹配考点</h2><small>${filtered.length} 个${historyFilters.priority?' · '+esc(historyFilters.priority):''}</small></div>
    ${filtered.length?groups.map(g=>{
      const subset=filtered.filter(t=>t.category===g);
      return subset.length?`<details class="panel history-group" ${historyFilters.search||historyFilters.status||historyFilters.priority||historyFilters.group?'open':''}>
      <summary>${esc(g)} <small>${subset.length} 个考点</small></summary>
      ${subset.map(t=>`<a class="history-row" href="#history/${esc(t.id)}"><span><strong>${esc(t.id)} · ${esc(t.title)}</strong><small>${historyUsage(t)}</small></span>${icon('arrow')}</a>`).join('')}</details>`:'';
    }).join(''):'<p class="notice">当前筛选没有匹配的考点。</p>'}
    <div class="actions">${link('原版个人考点练习','#history-classic')}</div>`;
}
function historyTopic(id) {
  const t=historical().find(x=>x.id===id);
  if (!t) return heading('考点未找到')+link('返回历史提问','#history');
  return heading(t.id+' · '+t.title,historyUsage(t))+
    `<section class="panel"><div class="meta">${tag(t.category)}${t.priority.map(tag).join('')}</div>
    <div class="actions">${btn('练习整个考点','history-topic:'+t.id,true)}${link('返回历史提问','#history')}</div>
    ${t.items.map(q=>`<div class="history-row"><span><strong>${esc(q.historyMode)}</strong><small>${esc(q.stem)}</small>${state.records[q.id]?`<small>${state.records[q.id].correct?'最近答对':'待巩固'}</small>`:''}</span>${btn('练习','single:'+q.id)}</div>`).join('')}</section>
    ${t.relatedPdf.length?`<section class="panel"><h2>关联 PDF</h2><ul>${t.relatedPdf.map(p=>`<li>${esc(p.file)} 第 ${esc(p.page)} 页</li>`).join('')}</ul></section>`:''}`;
}
function historyComposer() {
  const draft=historyDraft;
  const matches=draft?.matches||[];
  return heading('新增个人学习提问','在设备内查找相近考点。核对参考答案后，可把提问保存为一道简答练习。')+
    `<section class="panel"><form id="history-lookup" class="form">
    <label>粘贴提问<textarea name="question" maxlength="700" required>${esc(draft?.question||'')}</textarea></label>
    <div class="actions"><button type="submit" class="btn primary">查找相关考点</button>${link('返回历史提问','#history')}</div></form></section>
    ${draft?`<section class="panel"><h2>核对答题内容</h2>
      <p class="muted">${matches.length?'可选择一条相近考点填入参考内容。请确认参考答案适用于你粘贴的问题。':'现有题库未找到相近考点。可填写你核对过的答案、解析及其出处。'}</p>
      ${matches.length?`<div class="actions history-actions">${matches.map(t=>btn(esc(t.id+' · '+t.title),'history-use:'+t.id)).join('')}</div>`:''}
      <form id="history-add" class="form">
      ${draft.topic?`<p class="notice">关联考点 ${esc(draft.topic.id+' · '+draft.topic.title)}　${btn('改为独立考点','history-detach')}</p>`:''}
      <label>章节<select name="chapter">${chapters.map((x,i)=>historyOption(String(i),x,String(draft.topic?.chapter??0))).join('')}</select></label>
      <label>参考答案<textarea name="answer" required>${esc(draft.answer||'')}</textarea></label>
      <label>解析与适用条件<textarea name="explanation" required>${esc(draft.explanation||'')}</textarea></label>
      <label>理解方法<input name="memory" required value="${esc(draft.memory||'')}"></label>
      <label>参考出处<input name="reference" required value="${esc(draft.reference||'')}"></label>
      <label class="checkline"><input type="checkbox" name="checked" required> 我已核对答案、来源以及相关条件</label>
      <div class="actions"><button class="btn primary" type="submit">保存为个人练习</button></div></form></section>`:''}`;
}
function record(q,correct){
  const now=Date.now(), prev=state.records[q.id] || {attempts:0,wrong:0};
  state.records[q.id]={attempts:prev.attempts+1,wrong:prev.wrong+Number(!correct),correct,due:!correct,last:now};
  const t=topicStat(q);
  Object.defineProperty(state.topics,q.topic,{value:{attempts:(t.attempts||0)+1,right:(t.right||0)+Number(correct),wrong:(t.wrong||0)+Number(!correct),streak:correct?0:(t.streak||0)+1}, enumerable:true, configurable:true,writable:true});
  dayLog().days[Number(q.chapter>0)]++;
}
function startQuiz(items,from){
  quiz={ids:items.map(q=>q.id),i:0,done:false,selected:null,typed:'',self:null,from,shown:0};
  state.practice=quiz;save();
  go('quiz');
}
function answers(q,selected,graded,enabled=true){
  return `<div class="options">${q.options.map((o,i)=>{
    const cls=graded?(i===q.answer?'correct':i===selected?'wrong':''):(i===selected?'selected':'');
    return `<button type="button" class="option ${cls}" data-answer="${i}" aria-pressed="${i===selected}" ${enabled?'':'disabled'}><span>${letters[i]}</span>${esc(o)}</button>`;
  }).join('')}</div>`;
}
function questionContent(q,hideSource=false){
  const chapter=q.junior?`${q.junior} · ${q.subject}`:sanjiSections.find(s=>s.key===q.sanji)?.name || chapters[q.chapter];
  return `<div class="meta">${tag(q.type)}${tag(q.difficulty)}${tag(esc(chapter))}${hideSource?'':tag(q.source.label)}</div>${q.context?`<p class="context">${esc(q.context)}</p>`:''}<h2 class="prompt">${esc(q.stem)}</h2>`;
}
const guideRanges=[
  [8,'自旋、进动与章动'],[13,'磁化与射频'],[19,'弛豫'],[20,'T1WI、T2WI 与 PDWI'],
  [36,'回波形成'],[42,'稳态与双回波序列'],[44,'2D、3D与回波链'],[45,'反转恢复'],
  [53,'K空间'],[57,'梯度与空间编码'],[66,'采样与图像优化'],[68,'TR、TE、TI与对比'],
  [70,'分辨率与对比噪声'],[77,'加速与深度学习重建'],[92,'脂肪抑制'],[108,'伪影'],
  [111,'CMR功能、门控与组织定量'],[116,'CMR切面定位'],[130,'CMR功能、门控与组织定量'],
  [132,'CMR流出道与血流'],[133,'CMR功能、门控与组织定量'],
  [139,'扩散'],[146,'血管成像'],[149,'头颅、垂体、内耳与面神经'],
  [156,'肝脏增强时相'],[164,'肝胆胰、盆腔与小肠'],[173,'头颅、垂体、内耳与面神经'],
  [178,'加速与深度学习重建'],[182,'影像后处理'],[183,'加速与深度学习重建'],
  [185,'CT值、窗宽与窗位'],[186,'球管与曝光参数'],[188,'CT剂量'],[192,'CT平扫、增强与血管成像'],
  [198,'CTP与缺血半暗带'],[199,'CT剂量'],[202,'CT伪影与注射时相'],[215,'影像后处理'],
  [220,'MRI安全分区、SAR与失超'],[222,'植入物'],[227,'MRI安全分区、SAR与失超'],
  [229,'钆对比剂与应急'],[231,'X线产生与相互作用'],[233,'DR、DSA 与质量'],
  [234,'时间、距离与屏蔽防护'],[238,'核医学'],[239,'时间、距离与屏蔽防护'],[240,'PACS、RIS 与 DICOM']
];
const diagramAlt={
  magnet:'B0 与 M0 同向，RF 激发后净磁化倾斜，可分为纵横两分量。',
  relax:'单指数示意中，T1 纵向恢复曲线向上，T2 横向衰减曲线向下。',
  timing:'TR、TE、TI 分别标记重复、回波和反转等待，FA 表示翻转角。',
  kspace:'中心含低空间频率，外围含高空间频率。',
  echo:'SE 用射频重聚形成回波，GRE 用读出梯度净矩回零形成回波。',
  dixon:'理想条件下同相为 W+F，反相为 W−F。',
  diffusion:'DWI 高且 ADC 低支持受限，DWI 高且 ADC 不低可由 T2 穿透导致。',
  cmr:'三腔、四腔、短轴及右室流出道的定位标志对照。',
  bolus:'对比剂从动脉显影到组织增强，再进入按任务选择的延迟期。',
  ct:'空气约为负一千 HU，脂肪通常为负，水约为零，皮质骨通常为较高正值。'
};
function guideFor(q){
  if(q.coursework && Object.hasOwn(guides,q.guide))return guides[q.guide];
  if(Object.hasOwn(guides,q.topic))return guides[q.topic];
  const id=/^H(\d{3})$/.exec(q.historyId);
  const topic=id&&guideRanges.find(([last])=>Number(id[1])<=last)?.[1];
  return topic?guides[topic]:null;
}
function feedback(q,correct){
  const reference=refs[q.ref];
  const sourceLink=q.source.url?` <a href="${esc(q.source.url)}" target="_blank" rel="noopener">查看出处</a>`:'';
  const referenceLink=reference && reference.url!==q.source.url?` <a href="${esc(reference.url)}" target="_blank" rel="noopener">${esc(reference.title)}</a>`:'';
  const related=q.source.relatedPdf?.length?`<p><strong>关联 PDF</strong>　${q.source.relatedPdf.map(p=>`${esc(p.file)} 第 ${esc(p.page)} 页`).join('；')}</p>`:'';
  const distractors=isWritten(q)?'':`<details open><summary>错项辨析</summary><ul>${q.distractors.map((reason,i)=>i===q.answer?'':`<li><strong>${letters[i]} · ${esc(q.options[i])}</strong>　${esc(reason)}</li>`).join('')}</ul></details>`;
  const guide=guideFor(q);
  const clinical=historyCases.get(q.historyId);
  const steps=calculationSteps[q.id];
  const caseText=clinical&&clinical.id!==q.id?clinical.stem+' '+clinical.answer:guide?.example;
  const diagram=guide&&Object.hasOwn(diagramAlt,guide.diagram)?guide.diagram:null;
  return `<div class="feedback" aria-live="polite"><h3 class="${correct===true?'good':correct===false?'bad':''}">${correct===true?'回答正确':correct===false?'本题待巩固':'参考解析'}</h3>
  <p><strong>${isWritten(q)?'参考答案':'正确答案'}</strong>　${esc(isWritten(q)?q.answer:letters[q.answer]+' · '+q.options[q.answer])}</p>
  ${guide?`<h4>基础原理</h4><p>${esc(guide.principle)}</p>`:''}
  ${steps?`<h4>计算步骤</h4><ol class="calculation-steps">${steps.map(step=>`<li>${esc(step)}</li>`).join('')}</ol>`:''}
  <h4>${isWritten(q)?'作答依据':'正确选项依据'}</h4><p>${esc(q.explanation)}</p>${distractors}
  ${guide?`<details open><summary>易混淆对照</summary>${rows(['概念','区别与用法'],guide.rows,'compare')}</details>`:''}
  ${diagram?`<details><summary>查看原理示意图</summary><img class="diagram" src="./diagrams/${diagram}.png" alt="${esc(diagramAlt[diagram])}" width="900" height="345"></details>`:''}
  ${caseText?`<h4>临床实例</h4><p>${esc(caseText)}</p>`:''}
  <h4>${q.sanji||q.junior||q.coursework?'考点总结':'记忆方法'}</h4><p>${esc(q.memory)}</p><p><strong>知识点</strong>　${esc(q.topic)}</p>
  <p><strong>来源</strong>　${esc(q.source.label)} · ${esc(q.source.title)}${q.source.file?` · ${esc(q.source.file)} 第 ${esc(q.source.page)} 页`:''}${q.source.note?` · ${esc(q.source.note)}`:''}${sourceLink}${referenceLink?`<br><strong>参考资料</strong>${referenceLink}`:''}</p>${related}</div>`;
}
function knowledgeLibrary(){
  const {search,chapter,page}=knowledgeFilters;
  const target=normalizeHistory(search);
  const selected=questions().filter(q=>(chapter===''||q.chapter===Number(chapter))&&
    (!target||normalizeHistory([q.id,q.stem,q.topic,q.type,q.historyId].join(' ')).includes(target)));
  const pages=Math.max(1,Math.ceil(selected.length/30));
  const index=Math.min(pages,Math.max(1,page));
  return heading('知识点复习','查找知识点、题干或历史编号，直接阅读完整解析。')+`
    <section class="panel"><form id="knowledge-search" class="form">
    <label>关键词或编号<input name="search" type="search" value="${esc(search)}" placeholder="如 STIR、H021、螺距"></label>
    <label>章节<select name="chapter">${historyOption('','全部章节',chapter)}${chapters.map((name,i)=>historyOption(String(i),name,chapter)).join('')}</select></label>
    <div class="actions"><button class="btn primary" type="submit">查找解析</button>${link('浏览速记对照表','#review')}</div>
    </form></section>
    <section class="panel" id="knowledge-results"><h2>${selected.length} 道题的解析</h2>
    ${selected.slice((index-1)*30,index*30).map(q=>`<a class="history-row" href="#knowledge/${q.id}"><span><strong>${esc(q.stem)}</strong><small>${esc(q.topic)} · ${esc(q.type)}</small></span>${icon('arrow')}</a>`).join('')}
    ${selected.length?'':'<p class="muted">当前筛选没有匹配的题。</p>'}
    ${pages>1?`<div class="actions knowledge-pagination"><span class="muted">第 ${index} / ${pages} 页</span>
    ${index>1?btn('上一页','knowledge-page:'+(index-1)):''}${index<pages?btn('下一页','knowledge-page:'+(index+1)):''}</div>`:''}
    </section>`;
}
function knowledgeDetail(id){
  const q=byId(id);
  if(!q)return heading('解析未找到')+link('返回知识点复习','#knowledge',true);
  return heading('题目解析',q.topic)+`<article class="panel">
    ${questionContent(q)}${isWritten(q)?'':answers(q,undefined,true,false)}${feedback(q)}
    <div class="actions">${link('返回知识点复习','#knowledge',true)}${btn('练习本题','single:'+q.id)}</div></article>`;
}
function practice() {
  if(!quiz) return heading('刷题练习','从首页选择题库开始。')+link('返回复习首页','#home',true);
  const total=quiz.ids.length;
  if(quiz.i>=total) return heading('本轮练习完成',`已查看 ${quiz.shown} / ${total} 题结果`)+
    `<section class="panel actions">${link('继续当前题库','#'+quiz.from,true)}${link('复刷错题','#wrong')}${link('查看学习统计','#stats')}</section>`;
  const q=byId(quiz.ids[quiz.i]);
  const written=isWritten(q), graded=quiz.done;
  const correct=written?quiz.self:quiz.selected===q.answer;
  const variant=graded && correct===false && topicStat(q).streak>=2? variantFor(q):null;
  const navActions=`<div class="actions">${graded && (!written || quiz.self!==null)?btn(quiz.i===total-1?'完成练习':'下一题','next',true):btn('跳过','next')}${link('退出练习','#'+quiz.from)}</div>`;
  return `<section class="panel"><div class="quiz-top"><strong>第 ${quiz.i+1} / ${total} 题</strong>${btn(state.stars[q.id]?'★ 已收藏':'☆ 收藏','star:'+q.id)}</div>
    <div class="bar" role="progressbar" aria-label="练习进度" aria-valuenow="${quiz.i+1}" aria-valuemin="0" aria-valuemax="${total}"><span style="width:${(quiz.i+1)*100/total}%"></span></div>${questionContent(q)}
    ${written?`<label>作答草稿<textarea id="written" ${graded?'readonly':''} placeholder="写下思路，再核对参考答案">${esc(quiz.typed)}</textarea></label>${graded?'':btn('查看参考答案','reveal',true)}`:answers(q,quiz.selected,graded,!graded)}
    ${graded?feedback(q,correct):''}${graded && written && quiz.self===null?`<div class="actions">${btn('自评正确','self:yes',true)}${btn('自评待巩固','self:no')}</div>`:''}
    ${variant?`<div class="notice"><strong>这个知识点已连续答错，先复习原理</strong><p>${esc(q.explanation)} ${esc(q.memory)}</p>${btn('练习同类变式','variant:'+variant.id,true)}</div>`:''}${navActions}</section>`;
}
function variantFor(q) {
  const same=questions().filter(x=>x.id!==q.id && x.topic===q.topic && !quiz.ids.slice(0,quiz.i+1).includes(x.id));
  return same.find(x=>!state.records[x.id]) || same[0] || questions().find(x=>x.id!==q.id && x.topic===q.topic);
}
function quickReview(){
  const weak=weakTopics().slice(0,10);
  return heading('考前必背知识点','优先查看初级重点与个人易错点。') + `<div class="actions">${link('初级考前必背','#junior-review',true)}${link('直接查看全部题目解析','#knowledge')}${link('三基考前必背','#sanji-review')}</div>`+
    `<section class="panel"><h2>个人易错点</h2>${weak.length?weak.map(([topic,x])=>`<details><summary>${esc(topic)} · 错 ${x.wrong} 次</summary>${questions().filter(q=>q.topic===topic&&state.records[q.id]?.wrong).slice(0,3).map(q=>`<p>${esc(q.memory)} ${btn('练习','single:'+q.id)}</p>`).join('')}</details>`).join(''):'<p class="muted">完成练习后，易错知识点会自动汇总。</p>'}
    ${btn('标记今日已浏览','reviewed')}</section><div class="review-list">${review.map(x=>`<section class="panel"><h3>${esc(x.title)}</h3>${rows(['概念','理解要点'],x.rows,'compare')}</section>`).join('')}</div>`;
}
function sanjiReview(){
  return heading('三基考前必背','按专题浏览重点。点开条目可直接看完整解析。')+
    `<div class="actions">${link('返回三基题库','#sanji',true)}${btn('三基专项模拟卷','sanji-exam')}</div>`+
    sanjiSections.map(section=>`<details class="panel"><summary>${esc(section.name)} · ${section.highlights.length} 个重点</summary>
    ${section.highlights.map(id=>byId(id)).map(q=>`<a class="history-row" href="#knowledge/${q.id}"><span><strong>${esc(q.topic)}</strong><small>${esc(q.memory)}</small></span>${icon('arrow')}</a>`).join('')}</details>`).join('');
}
function juniorCoverage(code){
  const items=pool('junior'+code);
  const reference=refs['outline'+code];
  return heading(code+' · 2026 大纲覆盖','按当前题库统计每一单元的已收录题组和待补细目。')+
    `<div class="actions">${link('返回题库','#junior'+code,true)}<a class="btn" href="${esc(reference.url)}" target="_blank" rel="noopener">查看人卫版大纲</a></div>`+
    juniorSubjects.map((subject,index)=>`<details class="panel" open><summary>${subject} · ${items.filter(q=>q.subject===subject).length} 题</summary>
    ${rows(['大纲单元','已收录题组','仍待补充'],juniorOutline[index].filter(unit=>unit['more'+code]).map(unit=>{
      const matches=items.filter(q=>q.subject===subject&&q.unit===unit.key);
      return [unit.title,`${matches.length} 题 · ${[...new Set(matches.map(q=>q.focus))].join('、') || '待补'}`,unit['more'+code]];
    }))}</details>`).join('');
}
function juniorReview(){
  return heading('初级考前必背','先记 206 高频要点，用 104 巩固基础。点击考点可看完整解析。')+
    `<div class="actions">${btn('基础知识高频卷','select-exam:'+juniorExamModes.basis,true)}${btn('MRI 初级专项卷','select-exam:'+juniorExamModes.mri)}${btn('标记今日已浏览','reviewed')}</div>`+
    ['206','104'].map(code=>`<section class="review-list"><h2>${code==='206'?'初级技师':'初级技士'} ${code}</h2>
    ${juniorSubjects.map(subject=>{
      const items=bank.filter(q=>q.junior===code&&q.subject===subject&&q.high);
      return `<details class="panel"><summary>${esc(subject)} · ${items.length} 个重点</summary>
        ${items.map(q=>`<a class="history-row" href="#knowledge/${q.id}"><span><strong>${esc(q.topic)}</strong><small>${esc(q.memory)}</small></span>${icon('arrow')}</a>`).join('')}</details>`;
    }).join('')}</section>`).join('');
}
function stats(){
  const items=questions();
  const data=chapterStats(items,state.records);
  const weak=[...data].filter(c=>c.seen).sort((a,b)=>a.correct/a.seen-b.correct/b.seen);
  return heading('学习统计','掌握率按每道已练题最近一次作答计算。')+`
  <section class="panel"><h2>章节掌握率</h2>${rows(['章节','题量','已练','掌握率'],data.map(x=>[x.name,x.total,x.seen,x.seen?Math.round(x.correct/x.seen*100)+'%':'—']))}
  <p>${weak.length?'当前掌握率最低：'+esc(weak[0].name):'完成首题后显示薄弱章节。'}</p></section>
  <section class="panel"><h2>薄弱知识点</h2>${weakTopics().length?rows(['知识点','作答','累计错','连续错'],weakTopics().map(([n,x])=>[n,x.attempts,x.wrong,x.streak])):'<p class="muted">暂无易错记录。</p>'}</section>
  <section class="panel"><h2>题目来源与入口</h2>${rows(['来源','题量'],sources.map(s=>[s,items.filter(q=>q.source.label===s).length]))}
  <p>376 与 206 大纲用于覆盖范围对照。原始资料链接可打开查看。</p>
  <details><summary>参考资料</summary><ul>${Object.values(refs).map(r=>`<li><a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.title)}</a></li>`).join('')}</ul></details>
  ${btn('导出学习记录','export',true)}</section>`;
}

function examPool(mode) {
  if(mode===sanjiExamMode) return bank.filter(q=>q.sanji);
  if(mode===juniorExamModes[206]) return bank.filter(q=>q.junior==='206');
  if(mode===juniorExamModes[104]) return bank.filter(q=>q.junior==='104');
  if(mode===juniorExamModes.basis) return bank.filter(q=>q.junior&&q.subject===juniorSubjects[0]);
  if(mode===juniorExamModes.mri) return bank.filter(isJuniorMRI);
  const items=questions().filter(q=>!isWritten(q) && (!q.historyId || mode===4) && q.source.title!=='个人新增练习 · 已手动核对');
  if(mode===4) return items.filter(q=>topicStat(q).wrong);
  const regular=items.filter(q=>!q.sanji&&!q.junior&&!q.coursework);
  if(mode===0) return regular.filter(q=>q.chapter<2);
  if(mode===2) return regular.filter(q=>q.difficulty!=='基础');
  if(mode===3) return regular.filter(q=>q.high || state.records[q.id]?.wrong);
  return regular;
}
function buildExam(mode,count) {
  const items=examPool(mode);
  if (mode===4) {
    if (!items.length) throw Error('做几道练习并积累错题后，便可按薄弱知识点组卷。');
    count=Math.min(count,items.length);
  }
  if(items.length<count) throw Error(`目前本卷有 ${items.length} 道匹配的客观题，请选择较小题量。`);
  let picked;
  if(mode===1 || mode===2) {
    const bins=chapters.map((_,i)=>shuffle(items.filter(q=>q.chapter===i)));
    const desired=weights.map(w=>w*count/100);
    const order=desired.map((x,i)=>({i,rest:x-Math.floor(x)})).sort((a,b)=>b.rest-a.rest);
    const quota=desired.map(Math.floor);
    for(let left=count-quota.reduce((a,b)=>a+b,0),i=0;i<left;i++) quota[order[i].i]++;
    picked=bins.flatMap((b,i)=>b.splice(0,quota[i]));
    picked.push(...shuffle(bins.flat()).slice(0,count-picked.length));
  } else if(mode===4) {
    picked=weakTopics().flatMap(([topic])=>shuffle(items.filter(q=>q.topic===topic))).slice(0,count);
  } else if([sanjiExamMode,juniorExamModes[206],juniorExamModes[104]].includes(mode)) {
    const groups=mode===sanjiExamMode?sanjiSections.map(s=>s.key):juniorSubjects;
    const bins=shuffle(groups.map(group=>shuffle(items.filter(q=>(q.subject||q.sanji)===group))));
    picked=[];
    const rounds=Math.max(...bins.map(bin=>bin.length));
    for(let round=0;round<rounds && picked.length<count;round++){
      for(const bin of bins) if(bin[round] && picked.length<count) picked.push(bin[round]);
    }
  } else if(mode===juniorExamModes.basis){
    picked=[...shuffle(items.filter(q=>q.high)),...shuffle(items.filter(q=>!q.high))].slice(0,count);
  } else picked=shuffle(items).slice(0,count);
  const ungrouped=shuffle(picked);
  const ordered=[];
  const visited=new Set();
  for(const q of ungrouped){
    if(visited.has(q.id)) continue;
    for(const item of q.group? ungrouped.filter(x=>x.group===q.group):[q]){
      ordered.push(item.id);visited.add(item.id);
    }
  }
  return {mode,count,ids:ordered,i:0,answers:{},created:Date.now(),finished:false};
}
function examCounts(mode){
  const available=examPool(mode).length;
  if(mode===4)return [30,50,100];
  const sizes=[30,50,100].filter(size=>size<=available);
  return sizes.length?sizes:available?[available]:[];
}
function exam(){
  const current=state.exam;
  if(!current || current.finished && !examReview) return heading('模拟笔试','作答时隐藏答案，交卷后按客观题统一评分。个人薄弱卷的题量以可用题目为上限。')+
    `<form id="exam-form" class="panel form"><label>模拟卷<select name="mode">${examModes.map((m,i)=>`<option value="${i}" ${i===selectedExamMode?'selected':''}>${m}（${examPool(i).length} 题可抽）</option>`).join('')}</select></label>
    <label>题量<select name="count">${examCounts(selectedExamMode).map(size=>`<option>${size}</option>`).join('')}</select></label>
    <div class="actions"><button class="btn primary" type="submit">开始模拟笔试</button>${current?.finished?btn('查看最近交卷','last-exam'):''}</div></form>
    ${state.exams.length?`<section class="panel"><h2>考试记录</h2>${rows(['模拟卷','日期','得分'],state.exams.slice(-8).reverse().map(x=>[examModes[x.mode],dateCN(x.finished),`${x.right}/${x.count}`]))}</section>`:''}`;
  if(current.finished) return examResult(current);
  const q=byId(current.ids[current.i]);
  const totalAnswered=Object.keys(current.answers).length;
  if(!q) return heading('模拟笔试','当前模拟卷的某道题已从题库移除。')+btn('返回选卷','discard-exam');
  return heading(examModes[current.mode],`模拟卷 · 已答 ${totalAnswered} / ${current.count} 题`)+`
    <section class="panel"><div class="quiz-top"><strong>第 ${current.i+1} 题</strong>${btn('交卷','submit-exam',true)}</div>
    ${questionContent(q,true)}${answers(q,current.answers[q.id],false)}
    <div class="actions"><button class="btn" data-action="exam-index:${current.i-1}" ${current.i===0?'disabled':''}>上一题</button>
    <button class="btn primary" data-action="exam-index:${current.i+1}" ${current.i===current.count-1?'disabled':''}>下一题</button></div>
    <details class="exam-sheet" ${examSheet?'open':''}><summary>答题卡</summary><div class="exam-nav">${current.ids.map((id,i)=>`<button class="btn ${current.answers[id]!==undefined?'answered':''}" data-action="exam-index:${i}" ${i===current.i?'aria-current="step"':''}>${i+1}</button>`).join('')}</div></details>
    <p class="muted">返回首页后可继续这份试卷。</p></section>`;
}
let examSheet=false;
function examResult(e){
  const wrong=e.ids.map(byId).filter(q=>q && e.answers[q.id]!==q.answer);
  const right=e.count-wrong.length;
  const weak=Object.entries(wrong.reduce((acc,q)=>{acc[q.topic]=(acc[q.topic]||0)+1;return acc;},Object.create(null))).sort((a,b)=>b[1]-a[1]);
  return heading('模拟笔试成绩',examModes[e.mode])+`
  <section class="panel"><h2>${right} / ${e.count} 题正确 · ${Math.round(100*right/e.count)} 分</h2>
  <p>作答 ${Object.keys(e.answers).length} 题 · 待巩固 ${wrong.length} 题</p>
  ${weak.length?rows(['薄弱知识点','错题或未作答'],weak):'<p>本卷全部答对。</p>'}
  <div class="actions">${btn('返回选卷','exam-menu',true)}${link('查看错题本','#wrong')}</div></section>
  <section class="panel"><h2>逐题解析</h2>${e.ids.map((id,i)=>{
    const q=byId(id); if(!q)return '';
    const selected=e.answers[q.id];
    return `<details><summary>${i+1}. ${selected===q.answer?'正确':selected===undefined?'未答':'待巩固'} · ${esc(q.stem)}</summary>
    ${q.context?`<p class="context">${esc(q.context)}</p>`:''}${answers(q,selected,true,false)}${feedback(q,selected===q.answer)}</details>`;
  }).join('')}</section>`;
}
function manage() {
  const groups=refs.outline376 ? `<p class="muted">题库文件会在此设备合并，现有题目 ID 与作答历史会保留。</p>`:'';
  return heading('题库管理','导入资料、手动添加题目或导出学习记录。') +
    `<section class="panel"><h2>备份与恢复学习记录</h2>
    <p class="muted">备份包括答题、错题、收藏、模拟卷和自行添加的题。保存到「文件」或 iCloud Drive 后，清理浏览器数据仍可从文件恢复。</p>
    <form id="backup-form" class="form"><label>选择学习备份 JSON<input name="backup" type="file" accept=".json,application/json" required></label>
    <div class="actions"><button type="submit" class="btn primary">合并学习备份</button>${btn('导出学习备份','export')}${btn('下载导入前备份','pre-import')}</div></form></section>
    <section class="panel"><h2>导入题库或 PDF</h2>${groups}<form id="import-form" class="form"><label>选择文件<input id="file" name="file" type="file" accept=".json,.csv,.txt,.pdf,application/pdf" multiple required></label><div class="actions"><button class="btn primary" type="submit">导入</button>${btn('下载 JSON 模板','template')}${btn('下载 CSV 模板','csv-template')}</div></form>
    <p class="muted">TXT 支持带表头的制表符分隔文本或 JSON。PDF 在设备内逐页读取文本，标出可核对的考点句段。扫描件、乱码和提取失败页单独标记。确认内容后可按页添加题目。</p></section>
    ${pdfReport.length?`<section class="panel"><h2>PDF 逐页检查</h2>
    <p>${pdfReport.length} 页 · 提取文本 ${pdfReport.filter(p=>!p.issue).length} 页 · 需人工处理 ${pdfReport.filter(p=>p.issue).length} 页。逐页结果可导出为本地文本。</p>
    ${btn('导出逐页文本','pdf-export')}
    ${pdfReport.map((p,i)=>`<details><summary>${esc(p.file)} · 第 ${p.page} 页 · ${p.issue?'待人工处理':'待校对'}</summary>
    ${p.evidence.length?`<h3>候选考点原文</h3><ul class="pdf-evidence">${p.evidence.map(line=>`<li>${esc(line)}</li>`).join('')}</ul>`:''}
    <p class="notice">${esc(p.issue || p.text)}</p>${!p.issue?btn('从这页添加改编题','from-pdf:'+i):''}</details>`).join('')}</section>`:''}
    <section class="panel" id="manual"><h2>手动增加题目</h2><form class="form" id="manual-form">
    <div class="split"><label>题型<select name="type">${types.map(x=>`<option>${x}</option>`).join('')}</select></label>
    <label>难度<select name="difficulty"><option>中级</option><option>基础</option><option>提高</option></select></label></div>
    <label>章节<select name="chapter">${chapters.map((x,i)=>`<option value="${i}">${x}</option>`).join('')}</select></label>
    <label>知识点<input required name="topic"></label><label>题干<textarea required name="stem"></textarea></label>
    <label>共用题干或选项组说明（A3/A4、B1 必填）<textarea name="context"></textarea></label>
    <label>选项（每行一个。主观题留空）<textarea name="options"></textarea></label>
    <label>正确选项（如 B）或主观题参考答案<input required name="answer"></label>
    <label>错项解析（按 A–F 顺序逐行，正确项填写“正确”）<textarea name="distractors"></textarea></label>
    <label>详细解析<textarea required name="explanation"></textarea></label>
    <label>记忆或理解方法<input required name="memory"></label>
    <div class="split"><label>来源类别<select name="sourceLabel">${sources.map(x=>`<option>${x}</option>`).join('')}</select></label>
    <label>出处名称<input required name="sourceTitle"></label></div>
    <label>来源链接（公开题及真实来源题必填）<input type="url" name="sourceUrl"></label>
    <div class="split"><label>PDF 文件名<input name="sourceFile"></label><label>PDF 页码<input type="number" min="1" name="sourcePage"></label></div>
    <div class="actions"><button class="btn primary" type="submit">保存新题</button>${btn('导出学习记录','export')}</div></form></section>
    <section class="panel"><h2>添加到 iPhone 主屏幕</h2><p>使用 Safari 打开，点击分享，选择“添加到主屏幕”。首次在线打开后，等页面显示“离线已就绪”，再切换到飞行模式试刷一题。</p></section>`;
}
async function restoreBackup(form){
  const file=form.elements.backup.files[0];
  if(!file)return;
  const submit=query('button[type=submit]',form);
  submit.disabled=true;
  try{
    if(file.size>12*1024*1024)throw Error('学习备份超过 12 MB。');
    const payload=parseBackup(await file.text());
    const checkpoint=await studyStore.checkpoint(state);
    const before=state;
    const next=mergeBackup(before,payload,bank);
    state=next;
    if(!save()){state=before;throw Error('储存失败，导入未生效。');}
    await studyStore.flush();
    quiz=state.practice;
    notice=`已合并学习备份 · 共 ${Object.keys(state.records).length} 条作答记录、${Object.keys(state.stars).length} 道收藏。`+
      (checkpoint?'可在本页下载导入前备份。':'');
    render(true);
  }catch(err){showNotice(err instanceof SyntaxError?'备份文件不是有效的 JSON。':err.message);}
  finally{submit.disabled=false;}
}
function download(text,name,type='application/json'){
  const url=URL.createObjectURL(new Blob([text],{type}));
  const a=Object.assign(document.createElement('a'),{href:url,download:name});
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
const showNotice = msg => {
  notice=msg;
  const existing=query('[data-dynamic-notice]');
  if(existing) existing.remove();
  const area=document.createElement('p');area.dataset.dynamicNotice='';area.className='notice';area.setAttribute('role','status');area.textContent=msg;
  view.prepend(area);window.scrollTo(0,0);
};
function merge(items){
  if(!Array.isArray(items)) throw Error('需要包含题目的 JSON 数组');
  const ids=new Set(questions().map(q=>q.id));
  const stems=new Set(questions().map(stemKey));
  const additions=[];
  const rejected=[];
  for(const [i,q] of items.entries()){
    let issue=validate(q);
    if(!issue && (ids.has(q.id)||stems.has(stemKey(q)))) issue='重复题目 ID 或题干，已保留旧题';
    if(issue){rejected.push(`第 ${i+1} 条 · ${issue}`);continue;}
    const safe={...q,source:{...q.source}};
    if(typeof safe.context!=='string') delete safe.context;
    if(typeof safe.ref!=='string' || !Object.hasOwn(refs,safe.ref)) delete safe.ref;
    ids.add(q.id);stems.add(stemKey(q));additions.push(safe);
  }
  if(additions.length){
    const previous=state.custom;
    state.custom=[...previous,...additions];
    if(!save()){
      state.custom=previous;
      throw Error('储存失败，本次导入已取消');
    }
  }
  return {added:additions.length,rejected};
}
async function readPDF(file,onPage){
  const lib=await import('./vendor/pdfjs/legacy/build/pdf.min.mjs');
  lib.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdfjs/legacy/build/pdf.worker.min.mjs',location.href).href;
  const task=lib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,useSystemFonts:false,
    cMapUrl:new URL('./vendor/pdfjs/cmaps/',location.href).href,cMapPacked:true});
  let doc;
  try {doc=await task.promise;} catch(e){await task.destroy(); throw e;}
  const pages=[];
  try {
    for(let n=1;n<=doc.numPages;n++){
      onPage(n,doc.numPages);
      let text='',issue='';
      try{
        const page=await doc.getPage(n);
        const raw=(await page.getTextContent()).items;
        text=raw.map(x=>x.str ? x.str+(x.hasEOL?'\n':' ') : x.hasEOL?'\n':'').join('').trim();
        const replacementCount=(text.match(/[\uFFFD\uE000-\uF8FF]/g)||[]).length;
        if(!text || replacementCount>Math.max(2,text.length*.05)) issue='缺少可读文本层或字符映射异常。请用原文件核对，必要时本地 OCR。';
        else if(text.length<24) issue='文本很短。可能是封面、图片或不完整的文本层，请人工核对。';
        page.cleanup();
      }catch {issue='本页提取失败，请对照原文件人工复核。';}
      const medical=/磁共振|弛豫|序列|伪影|压脂|梯度|回波|磁化|灌注|扩散|射频|植入|面神经|造影|对比剂|\b(?:MRI|DWI|ADC|SAR|DESS|SPACE|FLAIR|STIR|SNR|CNR|TR|TE)\b/i;
      const lines=text.replace(/([。！？；])/g,'$1\n').split('\n').map(s=>s.trim());
      const evidence=issue?[]:[...new Set(lines.filter(s=>s.length>=10 && s.length<=240 && medical.test(s)))].slice(0,8);
      pages.push({file:file.name,page:n,text,issue,evidence});
    }
  }finally {await doc.destroy();}
  return pages;
}
async function handleImport(form){
  const files=[...form.elements.file.files];
  const submit=query('button[type=submit]',form);
  submit.disabled=true;
  const messages=[];
  try{
    for(const file of files){
      try{
        if(/\.pdf$/i.test(file.name)){
          const report=await readPDF(file,(i,count)=>{submit.textContent=`正在读取 ${i}/${count} 页`;});
          pdfName=file.name;
          pdfReport=[...pdfReport.filter(x=>x.file!==file.name),...report];
          messages.push(`${file.name} · ${report.length} 页待逐页核对`);
          continue;
        }
        const raw=(await file.text()).replace(/^\uFEFF/,'');
        const data=/\.json$/i.test(file.name) || /^[\s]*[\[{]/.test(raw)?JSON.parse(raw):parseTable(raw,/\.csv$/i.test(file.name)?',':'\t');
        const result=merge(data.questions||data);
        messages.push(`${file.name} · 导入 ${result.added} 题，跳过 ${result.rejected.length} 条`+ (result.rejected.length?'\n'+result.rejected.slice(0,10).join('\n'):''));
      }catch(e){messages.push(`${file.name} · ${e.message}`);}
    }
  }finally{if(route()==='manage'){notice=messages.join('\n');render(true);}}
}
view.addEventListener('submit',e=>{
  e.preventDefault();const form=e.target;const data=Object.fromEntries(new FormData(form));try{
    if(form.id==='backup-form') void restoreBackup(form);
    else if(form.id==='knowledge-search'){
      knowledgeFilters={...data,page:1};render();
    }else if(form.id==='history-filter'){
      historyFilters={...historyFilters,...data};notice='';render();
      query('.history-group')?.scrollIntoView({block:'nearest'});
    }else if(form.id==='history-lookup'){
      const question=data.question.trim();
      if(!question) throw Error('请先粘贴一条学习提问。');
      historyDraft={question,matches:suggestHistory(question,historyTopics)};
      notice='';render();
    }else if(form.id==='history-add'){
      if(!historyDraft || !data.checked) throw Error('请先核对参考答案及出处。');
      const reference=data.reference.trim();
      const token=crypto.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
      const selected=historyDraft.topic;
      const historyId=selected?.id || 'HX-'+token.slice(0,12);
      const title=selected?.title || historyDraft.question;
      const q={id:'local-history-'+token,type:'简答',historyId,historyMode:'原理题',historyLabel:title,
        chapter:Number(data.chapter),difficulty:'中级',topic:historyId+' · '+title,stem:historyDraft.question,
        answer:data.answer.trim(),explanation:data.explanation.trim(),memory:data.memory.trim(),
        source:{label:'个人学习记录改编',title:'个人新增练习 · 已手动核对',relatedPdf:selected?.relatedPdf,
          ...(reference.match(/^https?:\/\//i)?{url:reference}:{note:reference})}};
      if(!reference) throw Error('请填写用于核对的参考出处。');
      const result=merge([q]);
      if(!result.added) throw Error(result.rejected[0]);
      historyDraft=null;
      go('history/'+historyId);
    }else if(form.id==='practice-form'){
      const list=pool(form.dataset.pool).filter(q=>
        (!data.chapter||q.chapter===Number(data.chapter))&&(!data.type||q.type===data.type)&&
        (!data.sourceFile||q.source.file===data.sourceFile)&&(!data.sanji||q.sanji===data.sanji)&&
        (!data.subject||q.subject===data.subject)&&(!data.coursework||q.coursework===data.coursework));
      if(!list.length) throw Error('这些筛选条件没有匹配题目。');
      startQuiz((e.submitter?.value==='ordered'?list:shuffle(list)).slice(0,Number(data.count)),form.dataset.pool);
    }else if(form.id==='exam-form'){
      state.exam=buildExam(Number(data.mode),Number(data.count));
      selectedExamMode=state.exam.mode;
      examReview=false;examSheet=false;save();render(true);
    }else if(form.id==='import-form') void handleImport(form);
    else if(form.id==='manual-form'){
      const options=data.options.split('\n').map(x=>x.trim()).filter(Boolean);
      const q={id:'local-'+(crypto.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)),...data,
        chapter:Number(data.chapter),options,answer:options.length?letters.indexOf(data.answer.trim().toUpperCase()):data.answer,
        distractors:data.distractors.split('\n'),source:{label:data.sourceLabel,title:data.sourceTitle,url:data.sourceUrl,file:data.sourceFile,page:Number(data.sourcePage)||undefined}};
      const result=merge([q]);if(!result.added) throw Error(result.rejected[0]);
      notice='已保存 1 道新题。';render(true);
    }
  }catch(err){showNotice(err.message);}
});
view.addEventListener('change',e=>{
  if(e.target.form?.id!=='exam-form'||e.target.name!=='mode')return;
  const sizes=examCounts(Number(e.target.value));
  const count=e.target.form.elements.count;
  const previous=Number(count.value);
  count.replaceChildren(...sizes.map(size=>new Option(String(size),String(size),false,size===previous)));
});
let draftSave;
view.addEventListener('input',e=>{
  if(e.target.id!=='written' || !quiz) return;
  quiz.typed=e.target.value;
  clearTimeout(draftSave);
  draftSave=setTimeout(()=>{draftSave=undefined;save();},300);
});
window.addEventListener('pagehide',()=>{if(draftSave) save();});
view.addEventListener('click',e=>{
  const el=e.target.closest('button');
  if(!el || el.disabled) return;
  const r=route();
  if(el.dataset.answer!==undefined){
    const n=Number(el.dataset.answer);
    if(r==='quiz' && !quiz.done){
      const q=byId(quiz.ids[quiz.i]);
      quiz.selected=n;quiz.done=true;quiz.shown++;
      record(q,n===q.answer);save();render();query('.feedback')?.scrollIntoView({block:'nearest'});
    }else if(r==='exam' && state.exam && !state.exam.finished){
      const q=byId(state.exam.ids[state.exam.i]);state.exam.answers[q.id]=n;
      examSheet=query('.exam-sheet')?.open;save();render();query(`[data-answer="${n}"]`)?.focus({preventScroll:true});
    }
    return;
  }
  const [action,arg]=el.dataset.action?.split(':') || [];
  if(!action) return;
  const q=quiz&&byId(quiz.ids[quiz.i]);
  switch(action){
    case 'offline-download':
      if(offlineState.phase==='update-ready')location.reload();
      else void downloadOffline();
      break;
    case 'sanji-exam':
      selectedExamMode=sanjiExamMode;examReview=false;go('exam');break;
    case 'select-exam':
      selectedExamMode=Number(arg);examReview=false;go('exam');break;
    case 'knowledge-page': knowledgeFilters.page=Number(arg);render(true);query('#knowledge-results')?.scrollIntoView();break;
    case 'history-focus':
      historyFilters={search:'',group:'',status:'',priority:priorities[Number(arg)]};
      render(true);query('.history-group')?.scrollIntoView({block:'start'});break;
    case 'history-clear':
      historyFilters={search:'',group:'',status:'',priority:''};render();break;
    case 'history-random':
      startQuiz(shuffle(filterHistory(historical()).flatMap(t=>t.items)).slice(0,15),'history');break;
    case 'history-retry':
      startQuiz(shuffle(pool('history').filter(q=>state.records[q.id]?.due)).slice(0,30),'history');break;
    case 'history-topic':{
      const t=historical().find(x=>x.id===arg);
      if(t?.items.length) startQuiz(t.items,'history/'+t.id);
      break;
    }
    case 'history-use':{
      const t=historical().find(x=>x.id===arg);
      const original=t?.items.find(q=>q.historyMode==='原理题');
      if(!historyDraft || !original) break;
      Object.assign(historyDraft,{topic:t,answer:original.answer,explanation:original.explanation,
        memory:original.memory,reference:refs[original.ref]?.url||refs[original.ref]?.title||''});
      render();query('#history-add')?.scrollIntoView({block:'nearest'});break;
    }
    case 'history-detach':
      if(historyDraft){historyDraft.topic=null;render();}
      break;
    case 'star':
      if(state.stars[arg]) delete state.stars[arg]; else state.stars[arg]=true;
      save();render();break;
    case 'single': startQuiz([byId(arg)],r);break;
    case 'variant': {
      const existing=quiz.ids.indexOf(arg,quiz.i+1);
      if(existing>=0) quiz.ids.splice(existing,1);
      quiz.ids.splice(quiz.i+1,0,arg);
      quiz.i++;quiz.done=false;quiz.selected=null;quiz.typed='';quiz.self=null;save();render(true);break;
    }
    case 'next': quiz.i++;quiz.done=false;quiz.selected=null;quiz.typed='';quiz.self=null;save();render(true);break;
    case 'reveal': quiz.done=true;quiz.shown++;save();render();query('.feedback')?.scrollIntoView({block:'nearest'});break;
    case 'self': if(quiz.self===null){quiz.self=arg==='yes';record(q,quiz.self);save();render();}break;
    case 'reviewed': dayLog().review=1;save();showNotice('已标记今日浏览完成。');break;
    case 'exam-index': if(Number(arg)>=0 && Number(arg)<state.exam.count){examSheet=query('.exam-sheet')?.open;state.exam.i=Number(arg);save();render(true);}break;
    case 'submit-exam': {
      const current=state.exam;
      const remaining=current.count-Object.keys(current.answers).length;
      if(!window.confirm(remaining?`仍有 ${remaining} 题未作答。确定交卷？`:'确定交卷并查看评分？')) break;
      const missed=[];
      let right=0;
      for(const id of current.ids){
        const item=byId(id);
        if(!item)continue;
        const correct=current.answers[id]===item.answer;
        if(correct)right++;else missed.push(id);
        if(Object.hasOwn(current.answers,id)) record(item,correct);
      }
      dayLog().exam++;current.finished=Date.now();
      state.exams.push({mode:current.mode,count:current.count,right,finished:current.finished,missed});
      examReview=true;save();render(true);break;
    }
    case 'last-exam': examReview=true;render(true);break;
    case 'exam-menu': examReview=false;render(true);break;
    case 'discard-exam': state.exam=null;save();render(true);break;
    case 'export': download(encodeBackup(state),`核磁学习备份-${today()}.json`);break;
    case 'pre-import':
      studyStore.previous().then(snapshot=>{
        if(snapshot)download(encodeBackup(snapshot),`核磁导入前备份-${today()}.json`);
        else showNotice('当前设备还没有导入前备份。');
      }).catch(()=>showNotice('导入前备份暂时无法读取。'));break;
    case 'template': {
      const sample={...bank[0],id:'local-example-001'};
      download(JSON.stringify([sample],null,2),'题库导入模板.json');break;
    }
    case 'csv-template':{
      const s=bank[0], h=['id','chapter','type','difficulty','topic','stem','options','answer','explanation','distractors','memory','sourceLabel','sourceTitle','sourceUrl','sourceFile','sourcePage','context'];
      const a=['local-example-001',s.chapter,s.type,s.difficulty,s.topic,s.stem,s.options.join('|'),s.answer,s.explanation,s.distractors.join('|'),s.memory,s.source.label,s.source.title,s.source.url||'','','',s.context||''];
      download('\uFEFF'+h.join(',')+'\n'+a.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(','),'题库导入模板.csv','text/csv');break;
    }
    case 'pdf-export': download(pdfReport.map(p=>`${p.file} · 第${p.page}页\n${p.issue||p.text}`).join('\n\n'),'PDF逐页校对-'+pdfName+'.txt','text/plain');break;
    case 'from-pdf':{
      const p=pdfReport[Number(arg)],form=query('#manual-form');
      form.elements.sourceLabel.value='PDF改编题';form.elements.sourceTitle.value='个人 PDF 资料';
      form.elements.sourceFile.value=p.file;form.elements.sourcePage.value=p.page;
      form.elements.stem.focus();query('#manual').scrollIntoView(); break;
    }
  }
});

async function setup(){
  try{
    const [core,pdf,historical,sanji,junior206,junior104,coursework,outline,references,tables,knowledge,steps,saved]=await Promise.all([
      get('./data/questions.json'),get('./data/pdf-bank.json'),get('./data/history-bank.json'),
      get('./data/sanji-bank.json'),
      get('./data/junior-206.json?v=20261214-coursework-1'),get('./data/junior-104.json?v=20261214-coursework-1'),
      get('./data/coursework-bank.json?v=20261214-coursework-1'),
      get('./data/junior-outline.json?v=20261214-coursework-1'),get('./data/references.json?v=20261214-coursework-1'),
      get('./data/review.json'),get('./data/knowledge.json'),
      get('./data/calculation-steps.json'),studyStore.load(state)
    ]);
    state=saved;
    bank=[...core,...pdf.questions,...historical.questions,...sanji.questions,...junior206,...junior104,...coursework.questions];
    sanjiSections=sanji.sections;
    juniorOutline=outline;
    courseworkDocument=coursework.document;
    historyTopics=historical.topics;pdfDocuments=[...pdf.documents,courseworkDocument];refs=references;review=tables;
    guides=knowledge;calculationSteps=steps;
    historyCases=new Map(historical.questions.filter(q=>q.historyMode==='临床应用'&&isWritten(q)).map(q=>[q.historyId,q]));
    const released=new Set(bank.map(q=>q.id));
    state.custom=state.custom.filter(q=>!released.has(q.id));
    const available = new Set(questions().map(q=>q.id));
    if(state.practice?.ids?.every(id=>available.has(id))) quiz=state.practice;
    render();
  }catch{
    view.innerHTML=heading('题库暂时无法打开','请先联网刷新页面，等待题库加载完成。')+btn('刷新页面','reload');
    query('[data-action=reload]').onclick=()=>location.reload();
    return;
  }
  monitorOffline(updateOfflineUI);
}
void setup();
