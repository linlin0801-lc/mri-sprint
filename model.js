export const chapters = ['MRI原理、序列、参数与伪影','MRI临床扫描、安全及增强','CT、CTA及后处理','影像解剖和诊断基础','X线、DR及放射防护','设备、质控及医学法规'];
export const types = ['A1','A2','A3/A4','B1','简答','病例分析','计算'];
export const sources = ['原创模拟题','公开练习题','PDF改编题','真实来源题目','个人学习记录改编'];
export const examModes = ['核磁科技师专项卷','放射医学技术综合卷','中级主管技师难度卷','考前高频考点冲刺卷','个人薄弱知识点卷','三基三严专项模拟卷','初级技师 206 模拟卷','初级技士 104 模拟卷','基础知识高频卷','MRI 初级专项卷'];
export const juniorSubjects=['基础知识','相关专业知识','专业知识','专业实践能力'];
export const isWritten = q => ['简答','病例分析'].includes(q.type) || (q.type === '计算' && !q.options?.length);

export function validate(q) {
  if (!q || typeof q !== 'object') return '题目格式无效';
  const filled = v => typeof v === 'string' && v.trim().length > 0;
  for (const field of ['id','stem','topic','explanation','memory']) {
    if (!filled(q[field])) return `缺少 ${field}`;
  }
  if (!/^[a-zA-Z0-9_-]{2,90}$/.test(q.id) || q.id in Object.prototype || !types.includes(q.type) || !Number.isInteger(q.chapter) || !chapters[q.chapter] ||
      !['基础','中级','提高'].includes(q.difficulty)) return '题目 ID、题型、章节或难度无效';
  if (!sources.includes(q.source?.label) || !filled(q.source.title)) return '需要来源分类和出处';
  if (q.source.url && !/^https?:\/\//i.test(q.source.url)) return '来源链接只支持 HTTP 或 HTTPS';
  if (['公开练习题','真实来源题目'].includes(q.source.label) && !q.source.url) return '公开来源需提供原始链接';
  if (q.source.label === 'PDF改编题' && (!filled(q.source.file) || !Number.isInteger(q.source.page) || q.source.page < 1)) return 'PDF改编题需提供文件名和页码';
  if (q.source.relatedPdf != null && (!Array.isArray(q.source.relatedPdf) || q.source.relatedPdf.some(p=>!filled(p?.file) || !Number.isInteger(p.page) || p.page<1))) return '关联 PDF 须提供文件名和页码';
  if (q.historyId != null && (!/^H\d{3}$|^HX-[a-zA-Z0-9-]{2,60}$/.test(q.historyId) || !filled(q.historyMode))) return '历史考点编号或练习类型无效';
  if (q.context != null && typeof q.context !== 'string') return '共用题干须为文本';
  if (['A3/A4','B1'].includes(q.type) && !filled(q.context)) return '需要共用题干或选项组说明';
  if (isWritten(q)) return filled(q.answer) && !q.options?.length ? '' : '主观题需提供参考答案';
  if (!Array.isArray(q.options) || q.options.length < 3 || q.options.length > 6 || q.options.some(x => !filled(x)) ||
      new Set(q.options.map(x => x.trim())).size !== q.options.length) return '单选题需有 3–6 条互异选项';
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) return '正确选项无效';
  if (!Array.isArray(q.distractors) || q.distractors.length !== q.options.length ||
      q.options.some((_,i) => i !== q.answer && !filled(q.distractors[i]))) return '需逐项说明错误选项';
  return '';
}
export function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i],result[j]] = [result[j],result[i]];
  }
  return result;
}
export const stemKey = q => (q.context || '').trim() + '|' + q.stem.replace(/\s+/g,'').replace(/[。！？?]/g,'');
export function parseTable(text, delimiter=',') {
  const rows = []; let row = [], field = '', quoted = false;
  for (let i=0; i<text.length; i++) {
    const c=text[i];
    if (quoted) {
      if (c === '"' && text[i+1] === '"') {field+='"'; i++;}
      else if (c === '"') quoted=false;
      else field+=c;
    } else if (c === '"' && !field) quoted=true;
    else if (c === delimiter) {row.push(field); field='';}
    else if (c === '\n') {row.push(field.replace(/\r$/,'')); rows.push(row); row=[]; field='';}
    else field+=c;
  }
  if (quoted) throw Error('表格中存在未闭合引号');
  if (row.length || field.trim()) rows.push([...row,field.replace(/\r$/,'')]);
  const headers = rows.shift()?.map(x=>x.trim()) || [];
  if (!headers.includes('stem')) throw Error('表头需要 stem 字段。请下载导入模板。');
  return rows.filter(r=>r.some(x=>x.trim())).map((r,i) => {
    if (r.length !== headers.length) throw Error(`第 ${i+2} 行列数不匹配`);
    const q = Object.fromEntries(headers.map((h,j) => [h,r[j]]));
    const source={label:q.sourceLabel,title:q.sourceTitle,url:q.sourceUrl,file:q.sourceFile,page:Number(q.sourcePage)||undefined};
    const answer = q.answer?.trim();
    const idx = /^[A-F]$/i.test(answer) ? answer.toUpperCase().charCodeAt(0) - 65 : /^\d+$/.test(answer) ? Number(answer) : NaN;
    return {...q, chapter:Number(q.chapter), options:q.options? q.options.split('|'):undefined, answer:q.options? idx:q.answer,
      distractors:q.distractors?.split('|'), source};
  });
}
export function chapterStats(questions, records) {
  return chapters.map((name,i) => {
    const pool = questions.filter(q=>q.chapter===i);
    return {name,total:pool.length,seen:pool.filter(q=>records[q.id]).length,
      correct:pool.filter(q=>records[q.id]?.correct).length};
  });
}
