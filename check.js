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
for (const t of ['9.30', '9:30', '9.30 a.m.', '9:30pm', '21:30', 'nine thirty', 'half past nine', 'half nine']) ok(t, ['9.30'], [2, true]); ok('quarter to ten', ['9.45']); ok('a quarter past two', ['2.15']); no('9.20', ['9.30']); no('930', ['9.30']); no('half past nine', ['9.30'], [1, true]); ok('9.30 a.m.', ['9.30'], [1, true]);
no('10.30 pm', ['10.30', '10.30 am']); no('22:30', ['10.30', '10.30 am']); ok('10.30', ['10.30', '10.30 am']); ok('half past ten', ['10.30', '10.30 am']); ok('3 thousand', ['3000']); assert.equal(M.dictation('it costs 25 pounds', 'It costs twenty-five pounds.').right, M.dictation('it costs 25 pounds', 'It costs twenty-five pounds.').total);
ok('PT 4419', ['PT4419']); ok('07114362904', ['0711 436 2904']); no('PT 4418', ['PT4419']); ok('color ring', ['colour ring']); ok('licenses', ['licences']); ok('organized', ['organised']); no('exercize', ['exercise']); no('flor', ['flour']); ok('fibers', ['fibres']); ok('traveling', ['travelling']); no('filing', ['filling']);
ok('520kg', ['520 kg']); ok('1.8 metres', ['1.8 meters']); ok('1.8m', ['1.8 meters']); no('1.8 cm', ['1.8 meters']); for (const t of ['14 November', '14th November', 'November 14', 'Nov 14', 'the 14th of November']) ok(t, ['14 November']); no('15 November', ['14 November']); ok('March', ['march']); ok('may', ['may']);
ok('the threshold', ['threshold']); assert(!M.mark('the threshold', ['threshold'], null, true)); assert(M.mark('threshold', ['threshold'], null, true));
assert.equal(M.band('reading', 36), 8); assert.equal(M.band('listening', 32), 7.5); assert.equal(M.band('reading', 32), 7);
assert.equal(M.words(' one  two\nthree '), 3);
assert.equal(M.overall([6.5, 6.5, 5, 7]), 6.5); assert.equal(M.overall([6.5, 6.5, 5.5, 6]), 6); assert.equal(M.overall([9, 9, 8, 8.5]), 8.5); assert.equal(M.writingBand(7, 8), 7.5); assert.equal(M.writingBand(8.25, 8.75), 8.5); assert.equal(M.writingBand(7.25, 0), 7.5); assert.equal(M.writingBand(0, 7), 7);
const lv = (...a) => M.nextLevel(a.map(([level, share]) => ({ level, share })));
assert.equal(lv(), 0); assert.equal(lv([0, 1]), 0); assert.equal(lv([0, .9], [0, .9]), 1); assert.equal(lv([1, .9], [0, .9]), 1); assert.equal(lv([2, .5], [2, .5]), 1); assert.equal(lv([2, 1], [2, 1]), 2); assert.equal(lv([0, .1], [0, .1]), 0); assert.equal(lv([2, .5], [1, .9], [1, .9]), 1); assert.equal(lv([2, .7], [1, .9]), 2);
assert.equal(M.dictation('', 'I missed one of them.').out[2][0], 'one'); assert.equal(M.essay('The percentage of elderly people was 14%. Tourism is having a serious impact. It rose from 65 years in 1960.').slips.length, 0); assert.equal(M.essay('People says that. It is having many visitors. I live here since ten years.').slips.length, 3);
assert(M.near('libary', ['library'])); assert(M.near('accomodation', ['accommodation'])); for (const [g, a] of [['library', 'library'], ['15', '16'], ['cat', 'car'], ['museum', 'library']]) assert(!M.near(g, [a]), g);
assert.deepStrictEqual(M.odd('The goverment planned new parks for Ravi.', new Set(['the', 'government', 'plan', 'new', 'park'])), ['goverment']);
const base = new Set('begin occur city make stop visit study true public basic offer watch write university use using truly'.split(' '));
assert.deepStrictEqual(M.odd('begining occured citys makeing stoped studys truely basicly writeing useing', base).length, 10);
assert.deepStrictEqual(M.odd('beginning occurred cities making stopped studies truly publicly basically visited offered watches writing universities using', base), []);
const e = M.essay("Some people believe that private cars should be banned. I don't agree.\n\nHowever, it is good.", 'Some people believe that private cars should be banned completely.');
assert.equal(e.paras, 2); assert.equal(e.sents, 3); assert.deepStrictEqual(e.short, ["don't"]); assert.equal(e.links[0][0], 'however'); assert.equal(e.copied.length, 1);
const d = M.dictation('we got places on most', "We've still got places on most of them."); assert.equal(d.right, 4); assert.equal(d.total, 8);
const ids = [...DATA.writing, ...DATA.reading, ...DATA.listening].map(x => x.id); assert.equal(new Set(ids).size, ids.length); assert(DATA.writing.every(w => w.prompt && (w.task === 2 || w.chart)));
require('./vocab.js'); assert(VOCAB.length > 3000 && VOCAB.every(v => v[1] && v[4]) && new Set(VOCAB.map(v => v[0])).size === VOCAB.length);
require('./grammar.js'); let ex = 0;
for (const p of GRAM.points) for (const q of p.q) { assert(q.s && (q.o ? q.o[q.k] != null && new Set(q.o).size === q.o.length : q.a.every(a => M.norm(a))), `${p.id}: ${q.s}`); ex++; }
require('./speak.js'); for (const t of TOPICS.sets) assert(t.p1.length && t.p2.bullets.length && t.p3.themes.every(h => h.qs.length), t.id);
require('./guide.js'); const TY = s => new Set(DATA[s].flatMap(t => t.parts.flatMap(p => p.groups.map(g => g.type)))), PAGES = new Set(['mock', 'listening', 'reading', 'writing', 'speaking', 'warmup', 'grammar', 'vocab', 'sounds', 'dictation', 'mistakes', 'progress', 'marking', 'topics', 'techniques', 'test', '']);
const goes = (g, k) => g[0] === ':' ? TY(k).has(g.slice(1)) : /^\d:/.test(g) ? DATA.writing.some(w => w.task === +g[0] && w.genre === g.slice(2)) : g === 'W' || g === 'S' || (PAGES.has(g.split('/')[0]) && (!/^grammar\/(?!check)/.test(g) || GRAM.points.some(p => p.id === g.split('/')[1])));
for (const [k, a] of Object.entries(GUIDE.tech)) for (const t of a) assert(t.s.length && t.d && t.ev.length && goes(t.go, k), `technique "${t.n}" -> ${t.go}`);
for (const x of GUIDE.stages.flatMap(s => s.do)) { assert(goes(x.go), x.t); assert(!x.k || new RegExp(`\\b${x.k}: \\(\\) =>`).test(require('fs').readFileSync(__dirname + '/study.js', 'utf8')), 'no check for ' + x.k); } for (const p of GUIDE.india.parts) assert(goes(p[3]), p[0]);
for (const w of DATA.writing) for (const m of w.models) if (m.band === 9) { const c = M.words(m.text); assert(w.task === 1 ? c >= 150 && c <= 200 : c >= 270 && c <= 360, `${w.id} band 9 sample has ${c} words`); }
for (const t of DATA.listening) for (const p of t.parts) for (const g of p.groups) if (g.type === 'choose_two') assert(new Set(g.qs.map(q => q.a[0])).size === g.qs.length && g.qs.every(q => g.options.some(o => o.key === q.a[0])), t.id);
const page = require('fs').readFileSync(__dirname + '/index.html', 'utf8').replace(/\r\n/g, '\n'); // the security policy lists the page's one inline script by its hash
assert(page.includes(`'sha256-${require('crypto').createHash('sha256').update(page.match(/<script>([\s\S]*?)<\/script>/)[1]).digest('base64')}'`), 'index.html: update the script hash in the security policy');
console.log(`OK: ${n} answer keys, ${DATA.writing.length} writing tasks, ${VOCAB.length} words, ${ex} grammar exercises, ${TOPICS.sets.length} speaking topics, ${[...DATA.reading, ...DATA.listening].filter(t => !t.extra).length} full tests and ${[...DATA.reading, ...DATA.listening].filter(t => t.extra).length} extra sets`);
