// Run: node check.js  - every answer key must mark itself correct, and wrong answers must fail.
const assert = require('assert'), M = require('./mark.js'); require('./data.js');
let n = 0;
for (const s of ['reading', 'listening']) for (const t of DATA[s]) {
  const nums = [];
  for (const p of t.parts) for (const g of p.groups) for (const q of g.qs) {
    nums.push(q.n);
    for (const a of q.a) { assert(M.mark(a, q.a, g.limit), `${t.id} Q${q.n} rejects its own key "${a}" (limit ${g.limit})`); n++; }
    assert(!M.mark('', q.a, g.limit)); assert(!M.mark('zzz', q.a, g.limit));
    const o = q.opts || g.options; if (o) assert(o.some(x => x.key === q.a[0]), `${t.id} Q${q.n} key not an option`);
    if (s === 'reading') assert(q.ev && q.why, `${t.id} Q${q.n} has no evidence or explanation`);
    if (q.ev) assert(p.paras.some(x => x.t.includes(q.ev)), `${t.id} Q${q.n} evidence not in passage`);
    if (q.cue != null) assert(p.lines[q.cue], `${t.id} Q${q.n} bad cue`);
  }
  if (!t.extra) assert.deepStrictEqual(nums.sort((a, b) => a - b), Array.from({ length: 40 }, (_, i) => i + 1), t.id);
}
const ok = (g, a, l) => assert(M.mark(g, a, l), g), no = (g, a, l) => assert(!M.mark(g, a, l), g);
ok('1500', ['1,500']); ok('Twenty-Four', ['24']); ok('eighteen ninety two', ['1892']); ok('two hundred and five', ['205']);
ok('the coal mine', ['coal mine']); no('the coal mine', ['coal mine'], [2, true]); ok('28 days', ['28 days'], [1, true]);
no('enviroment', ['environment']); ok('6:45', ['6.45', '6:45']); no('645', ['6.45']); ok('10%', ['10 percent']); ok('well being', ['well-being']); ok('three hundred and ten', ['310'], [1, true]); ok('80 to 100', ['80 to 100'], [3, true]); no('red and blue', ['red and blue'], [2, true]);
assert.equal(M.band('reading', 36), 8); assert.equal(M.band('listening', 32), 7.5); assert.equal(M.band('reading', 32), 7);
assert.equal(M.words(' one  two\nthree '), 3);
assert.equal(M.overall([6.5, 6.5, 5, 7]), 6.5); assert.equal(M.overall([6.5, 6.5, 5.5, 6]), 6); assert.equal(M.overall([9, 9, 8, 8.5]), 8.5); assert.equal(M.writingBand(7, 8), 7.5); assert.equal(M.writingBand(0, 7), 7);
const lv = (...a) => M.nextLevel(a.map(([level, share]) => ({ level, share })));
assert.equal(lv(), 0); assert.equal(lv([0, 1]), 0); assert.equal(lv([0, .9], [0, .9]), 1); assert.equal(lv([1, .9], [0, .9]), 1); assert.equal(lv([2, .5], [2, .5]), 1); assert.equal(lv([2, 1], [2, 1]), 2); assert.equal(lv([0, .1], [0, .1]), 0);
const e = M.essay("Some people believe that private cars should be banned. I don't agree.\n\nHowever, it is good.", 'Some people believe that private cars should be banned completely.');
assert.equal(e.paras, 2); assert.equal(e.sents, 3); assert.deepStrictEqual(e.short, ["don't"]); assert.equal(e.links[0][0], 'however'); assert.equal(e.copied.length, 1);
const d = M.dictation('we got places on most', "We've still got places on most of them."); assert.equal(d.right, 4); assert.equal(d.total, 8);
const ids = [...DATA.writing, ...DATA.reading, ...DATA.listening].map(x => x.id); assert.equal(new Set(ids).size, ids.length); assert(DATA.writing.every(w => w.prompt && (w.task === 2 || w.chart)));
require('./vocab.js'); assert(VOCAB.length > 3000 && VOCAB.every(v => v[1] && v[4]) && new Set(VOCAB.map(v => v[0])).size === VOCAB.length);
require('./grammar.js'); let ex = 0;
for (const p of GRAM.points) for (const q of p.q) { assert(q.s && (q.o ? q.o[q.k] != null && new Set(q.o).size === q.o.length : q.a.every(a => M.norm(a))), `${p.id}: ${q.s}`); ex++; }
require('./speak.js'); for (const t of TOPICS.sets) assert(t.p1.length && t.p2.bullets.length && t.p3.themes.every(h => h.qs.length), t.id);
console.log(`OK: ${n} answer keys, ${DATA.writing.length} writing tasks, ${VOCAB.length} words, ${ex} grammar exercises, ${TOPICS.sets.length} speaking topics, ${[...DATA.reading, ...DATA.listening].filter(t => !t.extra).length} full tests and ${[...DATA.reading, ...DATA.listening].filter(t => t.extra).length} extra sets`);
