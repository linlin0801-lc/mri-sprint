export const priorities=['SE / GRE','T1 / T2 / T2*','K 空间','压脂','伪影','CMR 定位'];
export const normalizeHistory = value => String(value ?? '').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');

export function historyCoverage(topics, items, records) {
  const index=new Map(topics.map(t=>[t.id,{...t,items:[],done:0,right:0,due:0}]));
  for (const q of items) {
    if (!q.historyId) continue;
    if (!index.has(q.historyId) && q.historyId.startsWith('HX-')) {
      index.set(q.historyId,{id:q.historyId,title:q.historyLabel||q.stem,category:'后来添加的提问',
        chapter:q.chapter,priority:[],relatedPdf:[],items:[],done:0,right:0,due:0});
    }
    const topic=index.get(q.historyId);
    if (!topic) continue;
    topic.items.push(q);
    const record=records[q.id];
    if (!record) continue;
    topic.done++;
    topic.right+=Number(record.correct);
    topic.due+=Number(record.due);
  }
  return [...index.values()];
}

// Character pairs tolerate spacing and punctuation differences in Chinese queries.
// The match only suggests a source. It never publishes an inferred answer.
export function suggestHistory(query, topics) {
  const normalized=normalizeHistory(query).replace(/^(为什么|什么是|如何|怎样|请问)/,'');
  const pairs = x => new Set([...x].slice(1).map((c,i)=>x[i]+c));
  const given=pairs(normalized);
  if (!given.size) return [];
  return topics.map(t=>{
    const target=normalizeHistory(t.title).replace(/^(为什么|什么是|如何|怎样|请问)/,'');
    const expected=pairs(target);
    const shared=[...given].filter(pair=>expected.has(pair)).length;
    const score=2*shared/(given.size+expected.size);
    return {t,score};
  }).filter(x=>x.score>=.16).sort((a,b)=>b.score-a.score).slice(0,5).map(x=>x.t);
}
