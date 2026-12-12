import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { validate } from '../model.js';

const input = new URL('./sanji/', import.meta.url);
const root = new URL('../', import.meta.url);
const references = JSON.parse(readFileSync(new URL('data/references.json', root), 'utf8'));
const sections = [];
const questions = [];

for (const file of readdirSync(input).filter(name => name.endsWith('.txt')).sort()) {
  const [header, ...lines] = readFileSync(new URL(file, input), 'utf8').trim().split(/\r?\n/);
  const [key, name, defaultChapter, initialReference] = header.split('|');
  assert.match(key, /^[a-z]+$/);
  const section = { key, name, highlights: [] };
  sections.push(section);
  let ref = initialReference;
  let chapter = Number(defaultChapter);
  for (const [index, line] of lines.entries()) {
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('@')) {
      const [nextReference, nextChapter] = line.slice(1).split('|');
      ref = nextReference;
      if (nextChapter !== undefined) chapter = Number(nextChapter);
      continue;
    }
    const fields = line.split('|');
    assert.equal(fields.length, 8, file + ':' + (index + 2));
    const [number, topic, stem, ...tail] = fields;
    const [first, second, third, fourth, memory] = tail;
    assert.match(number, /^\d{2}!?$/);
    const serial = number.slice(0, 2);
    const choices = [first, second, third, fourth].map(field => field.split('~'));
    assert.ok(choices.every(parts => parts.length === 2 && parts.every(x => x.trim())), key + '-' + serial);
    assert.ok(Object.hasOwn(references, ref), ref);
    const id = 'sanji-' + key + '-' + serial;
    const answer = createHash('sha256').update(id).digest()[0] % 4;
    const ordered = choices.slice(1);
    ordered.splice(answer, 0, choices[0]);
    const high = number.endsWith('!');
    const q = {
      id, sanji: key, chapter, topic, stem,
      type: /患者|受检者|技师|医师|检查中|抢救中/.test(stem) ? 'A2' : 'A1',
      difficulty: '基础', high, options: ordered.map(x => x[0]), answer,
      explanation: choices[0][1], distractors: ordered.map((choice, i) => i === answer ? '' : choice[1]),
      memory, ref, source: { label: '原创模拟题', title: '三基三严专项 · 依据公开资料编写' }
    };
    assert.equal(validate(q), '', id);
    if (high) section.highlights.push(id);
    questions.push(q);
  }
}

writeFileSync(new URL('data/sanji-bank.json', root), JSON.stringify({sections, questions}, null, 2) + '\n');
console.log(`已生成 ${questions.length} 道三基三严专项题。`);
