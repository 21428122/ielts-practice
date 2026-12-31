'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const GENRE = { advantages_disadvantages: 'Advantages and disadvantages', problem_solution: 'Problem and solution', two_part: 'Two-part question', mixed: 'Two charts together', true_false_not_given: 'True, False, Not Given', yes_no_not_given: 'Yes, No, Not Given', summary_completion_bank: 'Summary with a word list' };
const cap = s => GENRE[s] || (s = s.replace(/_/g, ' ')).charAt(0).toUpperCase() + s.slice(1);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const clock = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const fmt = (t, o) => new Intl.DateTimeFormat(undefined, o).format(t);
const day = t => fmt(t, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const iso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const say = t => { $('#live').textContent = t; };
let toastT, toastAt = 0; function toast(t, ms = 4000) { const e = $('#toast'); toastAt = Date.now(); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, ms); }
const NAMES = { listening: 'Listening', reading: 'Reading', writing: 'Writing', speaking: 'Speaking' };

/* ---------- storage ---------- */
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('ielts:' + k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem('ielts:' + k, JSON.stringify(v)); } catch { toast('Your browser could not save this. Copy your work before closing.'); } };
const drop = k => localStorage.removeItem('ielts:' + k);
const results = () => load('results', []);
function addResult(r) { r.id = Date.now(); r.at = r.id; save('results', [r, ...results()]); studied(r.secs); return r.id; }
function patch(id, o) { save('results', results().map(r => r.id === id ? { ...r, ...o } : r)); }
function studied(secs) { const d = load('days', {}); d[iso()] = (d[iso()] || 0) + Math.round(secs || 0); save('days', d); }
const logged = (k, score) => save('log:' + k, [[iso(), score], ...load('log:' + k, [])].slice(0, 60)), log = k => load('log:' + k, []); // scores of short drills, newest first
function streak() { const d = load('days', {}), t = new Date(); let n = 0; if (!d[iso(t)]) t.setDate(t.getDate() - 1); while (d[iso(t)]) { n++; t.setDate(t.getDate() - 1); } return n; }
// recordings live in IndexedDB because they are too large for localStorage
const db = (mode, fn) => new Promise((ok, no) => { const o = indexedDB.open('ielts', 1); o.onupgradeneeded = () => o.result.createObjectStore('clips'); o.onerror = () => no(o.error); o.onsuccess = () => { const t = o.result.transaction('clips', mode), q = fn(t.objectStore('clips')); t.oncomplete = () => { ok(q.result); o.result.close(); }; t.onerror = () => no(t.error); }; });

/* ---------- difficulty ---------- */
const LEVELS = [
  { name: 'Real exam', time: 1, rate: 1, gap: 1, check: 120, prep: 60, about: 'Real exam timing. Use this for full mocks, so your band means something.' },
  { name: 'Hard', time: .85, rate: 1.1, gap: .6, check: 60, prep: 45, about: '15% less time. Listening is 10% faster with shorter reading pauses. Speaking gives you 45 seconds to prepare.' },
  { name: 'Extreme', time: .7, rate: 1.2, gap: .35, check: 30, prep: 30, noise: true, about: '30% less time. Listening is 20% faster with room noise. Writing hides the word count. Speaking gives you 30 seconds to prepare and adds follow-up questions.' }];
const scores = skill => results().filter(r => r.skill === skill && (r.total ? r.total >= 10 : r.band)).map(r => ({ level: r.level || 0, share: r.total ? r.raw / r.total : r.band >= 7.5 ? .9 : r.band < 6 ? .5 : .7 }));
const levelMode = () => load('level', 'auto');
const levelFor = skill => levelMode() === 'auto' ? Mark.nextLevel(scores(skill)) : +levelMode();
const badge = l => l ? `<span class="lv">${LEVELS[l].name}</span>` : '';
function levelSwitch() {
  const m = String(levelMode()), auto = Object.keys(NAMES).map(s => `${NAMES[s]}: ${LEVELS[Mark.nextLevel(scores(s))].name}`).join(', ');
  return `<section aria-labelledby="lvT"><h2 id="lvT">Difficulty</h2><fieldset class="seg"><legend class="sr">Difficulty</legend>${[['auto', 'Auto'], ...LEVELS.map((l, i) => [String(i), l.name])].map(([v, n]) => `<label><input type="radio" name="level" value="${v}" ${m === v ? 'checked' : ''}>${n}</label>`).join('')}</fieldset>
  <p class="soft" id="lvA" style="margin:.75rem 0 0;max-width:68ch">${m === 'auto' ? `Moves you up after two scores of 85% or more, and down after two under 60%. Now: ${auto}.` : LEVELS[+m].about} Full mocks always use real exam conditions.</p></section>`;
}
document.addEventListener('change', e => { if (e.target.name === 'level' && e.target.closest('.seg')) { save('level', e.target.value === 'auto' ? 'auto' : +e.target.value); const s = e.target.closest('section'), v = e.target.value; s.outerHTML = levelSwitch(); $(`[name=level][value="${v}"]`).focus(); } });

/* ---------- dialog and settings ---------- */
function ask(title, html, yes, fn, extra) {
  const d = $('#dlg'); $('#dlgT').textContent = title; $('#dlgB').innerHTML = html; $('#dlgY').textContent = yes; d.onclose = null;
  $('#dlgY').onclick = () => { d.close(); fn(); }; $('#dlgN').onclick = () => d.close(); $('#dlgN').hidden = yes === 'Done';
  $('#dlgX').hidden = !extra; if (extra) { $('#dlgX').textContent = extra[0]; $('#dlgX').onclick = () => { d.close(); extra[1](); }; } d.showModal();
}
const SIZE = ['1rem', '1.125rem', '1.3rem'];
function look() { document.documentElement.style.setProperty('--fs', SIZE[load('size', 0)]); document.documentElement.dataset.theme = load('theme', 'light'); }
let onVolume = null;
function settings() {
  const pick = (name, now, opts) => `<fieldset><legend>${name}</legend><div class="seg" data-k="${name === 'Text size' ? 'size' : 'theme'}">${opts.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}" ${String(now) === String(v) ? 'checked' : ''}>${t}</label>`).join('')}</div></fieldset>`;
  ask('Settings', pick('Text size', load('size', 0), [[0, 'Normal'], [1, 'Large'], [2, 'Extra large']]) + pick('Colours', load('theme', 'light'), [['light', 'Black on white'], ['dark', 'White on black'], ['yellow', 'Yellow on black']]) + `<p style="margin-top:1rem"><label for="vol"><b>Volume</b></label><br><input id="vol" type="range" min="0" max="1" step=".05" value="${load('volume', 1)}" style="width:100%;height:32px"></p>`, 'Done', () => {});
  $('#dlgB').oninput = e => { if (e.target.id === 'vol') { save('volume', +e.target.value); onVolume?.(+e.target.value); return; } const k = e.target.closest('.seg')?.dataset.k; if (k) { save(k, k === 'size' ? +e.target.value : e.target.value); look(); } };
}

/* ---------- router ---------- */
let leave = null;
const MENU = [['', 'Today'], ['route', 'Study route'], ['mock', 'Full mock exam'], null, ['listening', 'Listening'], ['reading', 'Reading'], ['writing', 'Writing'], ['speaking', 'Speaking'], null, ['techniques', 'Techniques'], ['warmup', 'Warm-up'], ['grammar', 'Grammar'], ['vocab', 'Vocabulary'], ['sounds', 'Pronunciation'], ['dictation', 'Dictation'], null, ['mistakes', 'My mistakes'], ['progress', 'Progress'], null, ['test', 'The test in 2027'], ['marking', 'Automatic marking'], ['sources', 'Sources and backup']];
function route() {
  if (leave) { leave(); leave = null; }
  $('#pop').hidden = true; if (Date.now() - toastAt > 300) $('#toast').hidden = true; if ($('#dlg').open) $('#dlg').close(); document.body.classList.remove('exam-on');
  let seg; try { seg = decodeURIComponent(location.hash.slice(2)).split('/'); } catch { seg = ['']; }
  const [a, id, part, type] = seg;
  $('#side').innerHTML = '<b>IELTS practice</b>' + MENU.map(m => m ? `<a href="#/${m[0]}" ${m[0] === (a === 'topics' ? 'speaking' : a || '') ? 'aria-current="page"' : ''}>${m[1]}</a>` : '<hr>').join('');
  $('#side [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); // on a phone the menu scrolls sideways
  const wait = libsFor(a, id); if (wait.length) { const h = location.hash; page('Loading…', ''); Promise.all(wait.map(lib)).then(() => { if (location.hash === h) route(); }, () => { if (location.hash === h) { page('This page did not load', '<p class="lead">Check your connection, then try again.</p><p><button class="btn main" id="re">Try again</button></p>'); $('#re').onclick = route; } }); return; }
  const go = { reading: () => id ? examIntro('reading', id, part, type) : testList('reading'), listening: () => id ? examIntro('listening', id, part, type) : testList('listening'), writing: () => id ? writingIntro(id) : writingList(), speaking: () => id ? speaking(id) : speakingList(),
    result: () => result(+id), sources, mock, mistakes: () => mistakes(id), progress, vocab: () => vocab(id), dictation: () => dictation(id), warmup, grammar: () => grammar(id, part), topics: () => topics(id), sounds: () => sounds(id, part), marking, techniques: () => techniques(id), route: studyRoute, test: testFacts }[a] || home;
  try { go(); } catch (e) { console.error(e); page('Not found', '<p class="lead">That page does not exist, or its data is missing.</p><p><a class="btn" href="#/">Go to Today</a></p>'); }
  scrollTo(0, 0);
}
addEventListener('hashchange', () => { route(); app.focus({ preventScroll: true }); });
addEventListener('pagehide', () => leave?.()); // save on refresh or close
addEventListener('pageshow', e => { if (e.persisted) route(); });
function page(title, html, back = '') { document.title = title + ' · IELTS practice'; app.innerHTML = `<div class="page">${back}<h1>${esc(title)}</h1>${html}</div>`; }
const back = (s, t) => `<a class="crumb" href="#/${s}">${t || NAMES[s]}</a>`;

/* ---------- today ---------- */
const testDay = () => { const t = load('testday', ''); return t ? new Date(t + 'T00:00') : null; };
const FOCUS = [['Final checks. Nothing new.'], ['Simulate the exam: two full mocks this week.'], ['Simulate the exam: two full mocks this week.'], ['Everything timed. No repeated errors.'], ['Band 8 and 9 writing features. A wider speaking vocabulary.'], ['Two-part questions and mixed charts.', 'two_part', 'mixed'], ['Advantages, problems and solutions. Maps and processes.', 'problem_solution', 'map'], ['Discussion essays. Pie charts and tables.', 'discussion', 'pie'], ['Opinion essays. Line and bar charts.', 'opinion', 'line']];
const doneIds = skill => new Set(results().filter(r => r.skill === skill).flatMap(r => r.route.split('/')[1].split('+')));
const nextSet = (skill, extra) => { // an unseen set first, then the one done longest ago
  const a = DATA[skill].filter(t => !!t.extra === extra && t.parts.every((_, i) => skill === 'reading' || hasAudio(t, i))), seen = doneIds(skill), order = [...seen]; return a.find(t => !seen.has(t.id)) || [...a].sort((x, y) => order.indexOf(y.id) - order.indexOf(x.id))[0]; };
const nextTest = skill => nextSet(skill, false), nextExtra = skill => `${skill}/${nextSet(skill, true).id}/1`;
function nextTask(task, genre) { const used = doneIds('writing'), a = DATA.writing.filter(w => w.task === task), g = a.filter(w => w.genre === genre); return g.find(w => !used.has(w.id)) || a.find(w => !used.has(w.id)) || a[0]; }
const nextWriting = (e, c) => `writing/${nextTask(1, c).id}+${nextTask(2, e).id}`;
const weakestEssay = () => { const w = results().filter(r => r.skill === 'writing'), b = w.filter(r => r.band).sort((x, y) => x.band - y.band)[0] || w[0]; return b ? [{ s: 'rw', t: b.band ? 'Rewrite your weakest essay' : 'Get your last essay marked', h: 'result/' + b.id }] : []; };
const DRILL = [['Dictation', 'dictation', 'dict'], ['One grammar lesson', 'grammar', 'gram'], ['Dictation', 'dictation', 'dict'], ['Shadowing', 'sounds', 'shadow'], ['One grammar lesson', 'grammar', 'gram'], ['Word stress', 'sounds/stress', 'stress'], ['Similar sounds', 'sounds/pairs', 'pairs']];
const dueCount = () => Object.values(load('srs', {})).filter(x => x.d <= iso()).length;
function plan() { // tasks for today, from the weeks left and the day of the week
  const t = testDay(), left = t ? Math.round((t - new Date(iso() + 'T00:00')) / 864e5) : 60, wk = Math.max(0, Math.ceil(left / 7)), f = FOCUS[wk > 8 ? 5 + wk % 4 : wk], d = new Date().getDay();
  const L = () => ({ s: 'listening', t: 'One timed Listening section', h: nextExtra('listening') }), T2 = () => ({ s: 'writing', t: 'One timed Task 2 essay', h: `writing/${nextTask(2, f[1]).id}` }), T1 = () => ({ s: 'writing', t: 'One timed Task 1 report', h: `writing/${nextTask(1, f[2]).id}` }),
    S = () => ({ s: 'speaking', t: 'One Speaking mock', h: mockSpeaking() }), R = () => ({ s: 'reading', t: 'One timed Reading passage', h: nextExtra('reading') }), M = () => ({ s: 'mock', t: 'Full mock exam', h: 'mock' }), X = () => ({ s: 'x', t: 'Review your mistakes', h: 'mistakes' });
  if (t && left < 0) return { left, focus: 'Your test date has passed. Set a new one on this page if you are retaking.', tasks: [] };
  if (left === 0) return { left, focus: 'Test day. Eat first, arrive early and do nothing new.', tasks: [] };
  if (left === 1) return { left, focus: 'Check your booking, the address and your passport. Sleep early.', tasks: [] };
  const seen = new Set(results().map(r => r.skill)); if (seen.size < 4 && left > 14) return { left, focus: 'Find your starting level in all four skills.', tasks: [{ s: 'listening', t: 'One full Listening test', h: `listening/${nextTest('listening').id}` }, { s: 'reading', t: 'One full Reading test', h: `reading/${nextTest('reading').id}` }, { s: 'writing', t: 'One full Writing test', h: nextWriting('opinion', 'line') }, S()], base: true };
  if (d === 6 || (d === 3 && left <= 21)) return { left, focus: f[0], tasks: [M(), S(), X()] };
  if (d === 0) return { left, focus: f[0], tasks: [T2(), S(), X(), ...weakestEssay()] };
  return { left, focus: f[0], tasks: d % 2 ? [T2(), S(), L()] : [T1(), S(), R()] };
}
function home() {
  const p = plan(), rs = results(), today = new Set(rs.filter(r => iso(new Date(r.at)) === iso()).map(r => r.skill)), ever = new Set(rs.map(r => r.skill)), T = testDay(), tg = load('target', 8.5), n = streak();
  if (load('mock')?.finished && iso(new Date(load('mock').finished)) === iso()) today.add('mock'); if (load('warm') === iso()) today.add('w'); const due = dueCount(), dr = DRILL[new Date().getDay()]; if (log('due')[0]?.[0] === iso() && !due) today.add('v'); if (log(dr[2])[0]?.[0] === iso()) today.add('d');
  if (p.tasks.length && !p.base) { p.tasks.unshift({ s: 'w', t: 'Warm-up: 10 quick questions', h: 'warmup' }, ...(due || today.has('v') ? [{ s: 'v', t: due ? `Review ${plural(due, 'due word')}` : 'Review your due words', h: 'vocab/due' }] : [])); p.tasks.push({ s: 'd', t: dr[0], h: dr[1] }); }
  const stale = rs.length > 4 && (Date.now() - load('backup', 0)) > 7 * 864e5;
  const last = Object.fromEntries(Object.keys(NAMES).map(s => [s, rs.find(r => r.skill === s && r.band && !r.level)]));
  const all = Object.values(last).every(Boolean) ? Mark.overall(Object.values(last).map(r => r.band)) : null;
  page('Today', `<p class="lead">${T && p.left > 0 ? `<b class="num" style="color:var(--ink)">${plural(p.left, 'day')}</b> until your test on ${fmt(T, { day: 'numeric', month: 'long', year: 'numeric' })}. ` : ''}${n > 1 ? `${n} days in a row. ` : ''}${esc(p.focus)}</p><p id="stg"><a href="#/route">See your study route</a></p>
  ${p.tasks.length ? `<div class="today"><h2>${p.base ? 'Start with these four' : 'Your plan for today'}</h2><ul class="rows">${p.tasks.map((t, i) => { const ok = (p.base ? ever : today).has(t.s), first = p.tasks.findIndex(x => !(p.base ? ever : today).has(x.s)) === i; return `<li><span class="tick" aria-hidden="true">${ok ? '✓' : ''}</span><div class="grow">${t.t}${ok ? '<span class="sr"> (done)</span>' : ''}</div><a class="btn ${first ? 'main' : ''}" href="#/${t.h}">${ok ? 'Do another' : t.s === 'x' ? 'Open' : 'Start'}</a></li>`; }).join('')}</ul>${stale ? '<p class="soft" style="margin-top:.75rem">Your progress is saved only in this browser. <a href="#/sources">Download a backup</a> this week.</p>' : ''}</div>` : ''}
  <section><h2>Latest bands</h2><div class="bands num">${Object.keys(NAMES).map(s => `<div><a href="#/${s}">${NAMES[s]}</a><strong>${last[s] ? esc(last[s].band) : '–'}</strong><span class="soft">${last[s] ? 'Real exam level' : 'No Real exam score yet'}</span></div>`).join('')}</div><p class="soft" style="margin-top:.75rem">${all ? `Overall <b>${all}</b>. ` : ''}Target ${tg}.${all && all < tg ? ` You need ${tg - all} more.` : ''}</p></section>
  ${fixNext()}${levelSwitch()}
  <section><h2>Your test</h2><form id="td" class="crit" style="align-items:end"><label>Test date<input class="field" style="width:auto" type="date" name="d" value="${esc(load('testday', ''))}"></label><label>Target band<input class="field" type="number" inputmode="decimal" name="t" min="4" max="9" step=".5" value="${esc(tg)}"></label><button class="btn">Save</button></form></section>
  <section><h2>Recent results</h2>${resTable(rs.slice(0, 6))}</section>`);
  $('#td').onsubmit = e => { e.preventDefault(); save('testday', e.target.d.value); save('target', Math.min(9, Math.max(4, +e.target.t.value || 8.5))); home(); toast('Saved. Your plan is updated.'); };
  lib('guide').then(() => { const [i, n, of] = stageNow(); if ($('#stg')) $('#stg').innerHTML = `<a href="#/route">Stage ${i + 1} of 6: ${esc(GUIDE.stages[i].n)}</a>, <span class="num">${n} of ${of} steps done.</span>`; }, () => {});
}
function resTable(rs) {
  if (!rs.length) return '<p class="soft">Nothing yet. Finish any test and your score appears here.</p>';
  return `<div class="scroll"><table class="res"><thead><tr><th scope="col">When</th><th scope="col">Test</th><th scope="col">Score</th><th scope="col">Band</th><th scope="col">Time</th></tr></thead><tbody>${rs.map(r => `<tr class="num"><td>${day(r.at)}</td><td><a href="#/result/${+r.id}">${esc(r.title)}</a>${badge(r.level)}</td><td>${r.total ? `${+r.raw}/${+r.total}` : '–'}</td><td>${esc(r.band ?? '–')}</td><td>${clock(r.secs)}</td></tr>`).join('')}</tbody></table></div>`;
}

/* ---------- lists ---------- */
function testList(skill) {
  const isR = skill === 'reading', unit = isR ? 'Passage' : 'Part', seen = new Set(results().map(r => r.route)), best = rt => { const b = results().filter(r => r.route === rt && r.band).map(r => r.band); return b.length ? Math.max(...b) : null; };
  const st = typeStats(skill), li = t => { const r = `${skill}/${t.id}`, b = best(r), ready = isR || t.parts.every((_, i) => hasAudio(t, i));
    return `<li><div class="grow"><h3>${t.extra ? esc(t.parts[0].title) : t.title}</h3><span class="soft">${t.extra ? (isR && isShort(t.parts[0]) ? `Short passage, ${passageMins(t.parts[0])} minutes. ` : '') + t.parts[0].groups.map(g => cap(g.type)).join(', ') : t.parts.map(p => esc(p.title)).join(', ')}</span></div><div class="links">${b ? `<span class="num">Best band ${b}</span>` : seen.has(r + '/1') && t.extra ? '<span class="soft">Done</span>' : ''}${!ready ? '<span class="soft">Audio not recorded yet</span>' : t.extra ? `<a class="btn" href="#/${r}/1">Start</a>` : t.parts.map((p, i) => `<a href="#/${r}/${i + 1}" aria-label="${t.title}, ${unit} ${i + 1}">${unit} ${i + 1}</a>`).join('') + `<a class="btn" href="#/${r}">${load('draft:' + r) ? 'Resume' : 'Full test'}</a>`}</div></li>`; };
  page(NAMES[skill], `<p class="lead">${isR ? 'A full test is 60 minutes for 40 questions. A single passage gets 20 minutes.' : 'Use headphones. The audio plays once, then you get two minutes to check, as in the computer test. These recordings run for 21 to 24 minutes, a little less than the real 30.'} <a href="#/techniques/${skill}">${NAMES[skill]} techniques</a></p>${levelSwitch()}
  <section><h2>Full tests</h2><ul class="rows">${DATA[skill].filter(t => !t.extra).map(li).join('')}</ul></section>
  <section><h2>Extra ${isR ? 'passages' : 'sections'}</h2><p class="soft">Not used in any full test, so you can practise without spoiling a mock.</p><ul class="rows">${DATA[skill].filter(t => t.extra).map(li).join('')}</ul></section>
  <section><h2>Practise one question type</h2><p class="soft">Uses the extra sets, plus full tests you have already finished. Accuracy counts your latest 30 answers of each type.</p>${typeTable(skill, st)}</section>`);
}
const passageWords = p => p.paras.reduce((n, x) => n + Mark.words(x.t), 0), isShort = p => passageWords(p) < 800;
const passageMins = p => isShort(p) ? Math.min(20, Math.round(10 * (passageWords(p) / 850 + p.groups.reduce((n, g) => n + g.qs.length, 0) / 13.5))) : 20; // a real passage has about 850 words and 13 or 14 questions
function pool(skill, type) { // sets that contain this type and do not spoil an unseen mock
  const seen = doneIds(skill); return DATA[skill].filter(t => t.extra || seen.has(t.id)).flatMap(t => t.parts.map((p, i) => ({ t, p, i, n: p.groups.filter(g => g.type === type).reduce((s, g) => s + g.qs.length, 0) }))).filter(x => x.n && (skill === 'reading' || hasAudio(x.t, x.i)));
}
const typesOf = skill => [...new Set(DATA[skill].flatMap(t => t.parts.flatMap(p => p.groups.map(g => g.type))))];
function drill(skill, type) { const n = {}; results().forEach(r => { n[r.route] = (n[r.route] || 0) + 1; }); return pool(skill, type).map(x => `${skill}/${x.t.id}/${x.i + 1}/${type}`).sort((a, b) => (n[a] || 0) - (n[b] || 0))[0]; } // the set of this type you have used least
function typeTable(skill, st) {
  const types = typesOf(skill).sort((a, b) => (st[a] ? st[a].ok / st[a].n : 2) - (st[b] ? st[b].ok / st[b].n : 2));
  return `<div class="scroll"><table class="res"><thead><tr><th scope="col">Type, weakest first</th><th scope="col">Your accuracy</th><th scope="col"></th><th scope="col"></th></tr></thead><tbody>${types.map(k => { const s = st[k], pct = s ? Math.round(s.ok / s.n * 100) : 0, go = drill(skill, k);
    return `<tr class="num"><td>${cap(k)}</td><td>${s ? `${pct}% (${s.ok} of ${s.n})` : 'Not tried'}</td><td><div class="meter" aria-hidden="true"><i style="width:${pct}%"></i></div></td><td>${go ? `<a href="#/${go}" aria-label="Practise ${cap(k)}">Practise</a>` : '<span class="soft">Finish a full test first</span>'}</td></tr>`; }).join('')}</tbody></table></div>`;
}
const gist = w => w.task === 1 ? w.prompt.split('\n')[0] : w.prompt.split('\n').filter(Boolean)[1];
function writingList() {
  const used = doneIds('writing'), grp = (t, title) => { const by = {}; DATA.writing.filter(w => w.task === t).forEach(w => (by[w.genre] ??= []).push(w));
    return `<section><h2>${title}</h2>${Object.entries(by).map(([g, a]) => `<details><summary>${cap(g)} <span class="soft num">${a.filter(w => used.has(w.id)).length} of ${a.length} done</span></summary><ul class="rows">${a.map(w => `<li><div class="grow">${esc(gist(w))}</div><div class="links">${used.has(w.id) ? '<span class="soft">Done</span>' : ''}${w.models.length ? `<span class="soft">${w.models.some(m => m.band === 9) ? 'Samples up to band 9' : 'Sample answers'}</span>` : ''}<a href="#/writing/${w.id}">${load('draft:writing/' + w.id) ? 'Resume' : 'Start'}</a></div></li>`).join('')}</ul></details>`).join('')}</section>`; };
  page('Writing', `<p class="lead">Task 1 gets 20 minutes and Task 2 gets 40. When you finish, the tool checks your writing habits. You can then have it marked for free, and compare it with sample answers where there are any. <a href="#/techniques/writing2">Essay techniques</a> · <a href="#/techniques/writing1">Report techniques</a></p><p style="margin-bottom:2.5rem"><a class="btn main" href="#/${nextWriting()}">Start full test (60 minutes)</a></p>${levelSwitch()}${grp(2, 'Task 2 essays')}${grp(1, 'Task 1 reports')}`);
}
function mockSpeaking() {
  const used = doneIds('speaking'), any = a => a[Math.floor(Math.random() * a.length)], fresh = a => { const f = a.filter(x => !used.has(x.id)); return f.length > 1 ? f : a; };
  const core = any(DATA.p1.filter(t => t.status === 'core')), rest = fresh(DATA.p1.filter(t => t.status !== 'core')), t1 = any(rest), t2 = any(rest.filter(t => t !== t1)), f = fresh(DATA.p2), nw = f.filter(c => c.status === 'new');
  return `speaking/${core.id}+${t1.id}+${t2.id}+${any(nw.length ? nw : f).id}`;
}
function speakingList() {
  const used = doneIds('speaking'), li = (x, t) => `<li><div class="grow">${esc(t)}</div><div class="links">${used.has(x.id) ? '<span class="soft">Done</span>' : ''}<a href="#/speaking/${x.id}">Practise</a></div></li>`, nw = DATA.p2.filter(c => c.status === 'new'), old = DATA.p2.filter(c => c.status !== 'new');
  page('Speaking', `<p class="lead">Questions that test takers reported between September and December 2026. Test takers believe the questions change in January, May and September. IELTS does not publish this. <a href="#/techniques/speaking">Speaking techniques</a></p><p style="margin-bottom:2.5rem"><a class="btn main" href="#/${mockSpeaking()}">Start a full mock (about 14 minutes)</a></p>${levelSwitch()}
  <section><h2>Learn a topic first</h2><ul class="rows"><li><div class="grow"><h3>108 topics with advice</h3><span class="soft">All three parts, how to answer each question, mistakes to avoid and follow-up questions</span></div><a class="btn" href="#/topics">Browse topics</a></li></ul></section>
  <section><h2>Part 2 cards, with Part 3</h2><ul class="rows">${nw.map(c => li(c, c.prompt)).join('')}</ul><details><summary>Cards carried over from the previous season (${old.length})</summary><ul class="rows">${old.map(c => li(c, c.prompt)).join('')}</ul></details></section><section><h2>Part 1 topics</h2><ul class="rows">${DATA.p1.map(t => li(t, t.topic)).join('')}</ul></section>`);
}

/* ---------- full mock ---------- */
function mock() {
  const m = load('mock'), names = ['Listening', 'Reading', 'Writing'];
  if (m && !m.finished) return page('Full mock exam', `<p class="lead">${m.ids.length ? `${names[m.ids.length - 1]} is finished. Your scores appear at the end, as in the real test.` : 'Your mock is ready.'} Next: ${names[m.ids.length]}.</p><div class="acts"><a class="btn main" href="#/${m.routes[m.ids.length]}">${load('draft:' + m.routes[m.ids.length]) ? 'Continue' : 'Start'} ${names[m.ids.length]}</a><button class="btn" id="quit">Cancel this mock</button></div>`), $('#quit').onclick = () => ask('Cancel this mock?', '<p>Finished sections stay in your results.</p>', 'Cancel the mock', () => { drop('mock'); mock(); });
  const used = ['listening', 'reading'].filter(s => doneIds(s).has(nextTest(s).id)).map(s => NAMES[s]), rs = m ? m.ids.map(i => results().find(r => r.id === i)).filter(Boolean) : [];
  page('Full mock exam', `<p class="lead">Listening, Reading and Writing in one sitting, about 2 hours 40 minutes, always at real exam difficulty. Your scores stay hidden until you finish. There are no breaks between the three sections in the real test. Do the Speaking mock separately, as many centres do.</p>${rs.length ? `<section><h2>Your last mock</h2>${resTable(rs)}<p class="soft" style="margin-top:.75rem">Open the Writing result to get it marked and save its band.</p></section>` : ''}${used.length ? `<p class="soft">You have already used every ${used.join(' and ')} test here, so this mock repeats the one you did longest ago. Do not count that band.</p>` : ''}<button class="btn main" id="new">Start a new mock</button>`);
  $('#new').onclick = () => { if (!nextReady()) return toast('The Listening audio for the next test is not ready yet.'); save('mock', { routes: [`listening/${nextTest('listening').id}`, `reading/${nextTest('reading').id}`, nextWriting()], ids: [] }); mock(); };
}
const nextReady = () => { const t = nextTest('listening'); return t.parts.every((_, i) => hasAudio(t, i)); };
const inMock = rt => { const m = load('mock'); return !!m && !m.finished && m.routes[m.ids.length] === rt; };
function finished(rt, id) { // after any section: next mock step, or the result
  if (!inMock(rt)) { location.hash = '#/result/' + id; return; }
  const m = load('mock'); m.ids.push(id); if (m.ids.length === m.routes.length) m.finished = Date.now(); save('mock', m); location.hash = '#/mock';
}

/* ---------- mistakes, statistics, progress ---------- */
const find = (skill, id) => DATA[skill].find(t => t.id === id);
function answered(skill) { // every marked question, newest first
  return results().filter(r => r.skill === skill && r.ans).flatMap(r => { const [, id, part, type] = r.route.split('/'), t = find(skill, id); if (!t) return [];
    return t.parts.flatMap((p, i) => part && +part !== i + 1 ? [] : p.groups.filter(g => !type || g.type === type).flatMap(g => g.qs.map(q => ({ r, t, p, i, g, q, ok: isRight(q, g, r.ans), key: `${id}:${q.n}` })))); });
}
function typeStats(skill) { return answered(skill).reduce((o, x) => { const s = o[x.g.type] ??= { n: 0, ok: 0 }; if (s.n === 30) return o; s.n++; if (x.ok) s.ok++; return o; }, {}); }
const WHY = ['Could not find it', 'Misread the question', 'Did not know a word', 'Fell for the trap', 'Spelling or word limit', 'Ran out of time'];
function mistakes(skill) {
  const tabs = `<div class="acts" style="margin:0 0 1.5rem">${[['reading', 'Reading'], ['listening', 'Listening'], ['language', 'Writing and Speaking']].map(([s, n]) => `<a class="btn" href="#/mistakes/${s}" ${s === (skill || 'reading') ? 'aria-current="true" style="border-color:var(--accent);color:var(--accent)"' : ''}>${n}</a>`).join('')}</div>`;
  if (skill === 'language') { const a = results().filter(r => r.ai).flatMap(r => Object.values(r.ai).flatMap(x => (x.mistakes || []).map(m => ({ ...m, why: `${m.why || ''} (${r.title}, ${day(r.at)})` })))); return page('My mistakes', `<p class="lead">Corrections from your marked essays and Speaking tests, newest first. Read them before you write again.</p>${tabs}${a.length ? fixList(a.slice(0, 80)) : `<p>No corrections yet. ${aiKey() ? 'Open a Writing or Speaking result and press “Mark it for me”.' : '<a href="#/marking">Set up automatic marking</a> to see them here.'}</p>`}`); }
  const S = skill === 'listening' ? 'listening' : 'reading', fixed = load('fixed', {}), seen = new Set(), rows = answered(S).filter(x => !seen.has(x.key) && seen.add(x.key)).filter(x => !x.ok && fixed[x.key] !== 1 && !(fixed[x.key] > iso())), why = {};
  answered(S).forEach(x => { const w = x.r.why?.[x.q.n]; if (!x.ok && w) why[w] = (why[w] || 0) + 1; }); const top = Object.entries(why).sort((a, b) => b[1] - a[1])[0];
  page('My mistakes', `<p class="lead">Every question whose latest answer was wrong. Work out why, then tick it off. It comes back once, a week later, to check that you still know it. ${top ? `Your most common reason: <b>${esc(top[0].toLowerCase())}</b>.` : 'In a test review, choose why you missed each question to see your pattern here.'}</p>
  ${tabs}
  ${rows.length ? `<ul class="rows">${rows.slice(0, 60).map(x => `<li data-k="${x.key}"><div class="grow"><span class="soft">${cap(x.g.type)}, ${x.t.extra ? esc(x.p.title) : x.t.title}, question ${x.q.n}${fixed[x.key] ? '. Back after a week' : ''}</span><br>${esc(clean(x.q.p)) || 'Label on the plan'}<details><summary>Show answer</summary><p>Answer: <b>${esc(x.q.a[0])}</b>. You wrote: ${esc(x.r.ans[x.q.n] || 'nothing')}.</p><p class="soft">${esc(x.q.why)}</p></details></div><div class="links"><a href="#/result/${+x.r.id}">Open the test</a><button class="btn" data-fix>I understand it</button></div></li>`).join('')}</ul>${rows.length > 60 ? `<p class="soft">Showing 60 of ${rows.length}.</p>` : ''}` : `<p>No open ${NAMES[S]} mistakes. ${results().some(r => r.skill === S) ? 'Try a harder level.' : 'Finish a test first.'}</p>`}`);
  app.onclick = e => { const b = e.target.closest('[data-fix]'); if (!b) return; const li = b.closest('li'); const f = load('fixed', {}), k = li.dataset.k, twice = !!f[k]; f[k] = twice ? 1 : addDays(7); save('fixed', f); li.remove(); toast(twice ? 'Ticked off for good.' : 'Ticked off. It comes back once, in a week.'); }; leave = () => { app.onclick = null; };
}
const clean = s => s.replace(/\|[-|\s:]+\|/g, ' ').replace(/\{\{gap\}\}|_{3,}/g, '…').replace(/[|*]/g, ' ').replace(/\s+/g, ' ').trim();
function trend(skill) {
  const a = results().filter(r => r.skill === skill && r.band).slice(0, 12).reverse(), tg = load('target', 8.5), x = i => 28 + (a.length > 1 ? i * 160 / (a.length - 1) : 80), y = b => 92 - (Math.max(4, b) - 4) * 16;
  return `<figure><figcaption>${NAMES[skill]}</figcaption>${a.length ? `<svg class="chart" viewBox="0 0 210 104" role="img" aria-label="${NAMES[skill]} bands, oldest first: ${a.map(r => +r.band).join(', ')}. Target ${tg}." font-size="10" fill="#444">${[5, 7, 9].map(b => `<line x1="22" x2="204" y1="${y(b)}" y2="${y(b)}" stroke="#e3e3e3"/><text x="4" y="${y(b) + 3}">${b}</text>`).join('')}<line x1="22" x2="204" y1="${y(tg)}" y2="${y(tg)}" stroke="#777" stroke-dasharray="3 3"/><polyline points="${a.map((r, i) => x(i) + ',' + y(+r.band)).join(' ')}" fill="none" stroke="#257de0" stroke-width="2"/>${a.map((r, i) => `<circle cx="${x(i)}" cy="${y(+r.band)}" r="4" fill="${r.level ? '#fff' : '#257de0'}" stroke="#257de0" stroke-width="2"><title>${day(r.at)}: band ${+r.band}, ${LEVELS[r.level || 0].name}</title></circle>`).join('')}</svg>` : '<p class="soft">No band yet.</p>'}</figure>`;
}
function progress() {
  const d = load('days', {}), tot = Object.values(d).reduce((a, b) => a + b, 0), rs = results(), week = Array.from({ length: 7 }, (_, i) => { const t = new Date(); t.setDate(t.getDate() - i); return d[iso(t)] || 0; }).reduce((a, b) => a + b, 0);
  const hard = answered('reading').filter(x => x.q.d).reduce((o, x) => { const k = (x.q.d || 0) >= 7.5 ? 2 : x.q.d >= 6.5 ? 1 : 0; o[k].n++; if (x.ok) o[k].ok++; return o; }, [0, 1, 2].map(() => ({ n: 0, ok: 0 })));
  page('Progress', `<p class="lead num">${rs.length ? `${plural(rs.length, 'result')}, ${(tot / 3600).toFixed(1)} hours in total, ${(week / 3600).toFixed(1)} in the last 7 days.` : 'Your progress appears here after your first test.'}</p>
  ${fixNext()}<section><h2>Bands over time</h2><div class="trends">${Object.keys(NAMES).map(trend).join('')}</div><p class="soft">The dashed line is your target. Hollow points were taken at Hard or Extreme, so expect them to be lower.</p></section>
  <section><h2>Reading accuracy by question difficulty</h2><div class="scroll"><table class="res num"><thead><tr><th scope="col">Questions aimed at</th><th scope="col">Your accuracy</th></tr></thead><tbody>${['Band 6 or below', 'Band 6.5 to 7', 'Band 7.5 or above'].map((t, i) => `<tr><td>${t}</td><td>${hard[i].n ? `${Math.round(hard[i].ok / hard[i].n * 100)}% (${hard[i].ok} of ${hard[i].n})` : 'Not tried'}</td></tr>`).join('')}</tbody></table></div></section>
  <section><h2>Reading question types</h2>${typeTable('reading', typeStats('reading'))}</section><section><h2>Listening question types</h2>${typeTable('listening', typeStats('listening'))}</section>
  <section><h2>All results</h2>${resTable(rs)}</section>`);
}

/* ---------- vocabulary ---------- */
const STEP = [0, 1, 3, 7, 16, 35, 80]; // days until the next review, by box
const myWords = () => load('words', []).map(w => [w.id, w.w, '', '', w.m || 'No meaning added yet', w.s, [], 'My words', '']);
const addDays = n => { const t = new Date(); t.setDate(t.getDate() + n); return iso(t); };
function vocab(deck) {
  const all = [...myWords(), ...VOCAB], srs = load('srs', {}), due = v => srs[v[0]] && srs[v[0]].d <= iso(), decks = [...new Set(all.map(v => v[7]))];
  if (!deck) return page('Vocabulary', `<p class="lead">Recall the word from its meaning. Words you know come back later, and words you miss come back tomorrow. Select any word in a Reading passage to save it here, or add one you met somewhere else.</p><p style="margin-bottom:2.5rem"><a class="btn main" href="#/vocab/due">Review due words (${all.filter(due).length})</a></p>
  <form id="aw" class="crit" style="align-items:end;margin-bottom:2.5rem"><label>Word or short phrase<input class="field" style="width:14rem" name="w" autocomplete="off" autocapitalize="off" required maxlength="60"></label><label style="flex:1 1 16rem">The sentence you met it in<input class="field" style="width:100%" name="s" autocomplete="off" maxlength="300"></label><button class="btn">Add word</button></form>
  <ul class="rows">${decks.map(k => { const a = all.filter(v => v[7] === k); return `<li><div class="grow"><h3>${cap(k.replace(/-/g, ' '))}</h3><span class="soft num">${a.filter(v => srs[v[0]]).length} of ${a.length} started</span></div><a class="btn" href="#/vocab/${encodeURIComponent(k)}">Learn 10</a></li>`; }).join('')}</ul>`), $('#aw').onsubmit = e => { e.preventDefault(); saveWord(e.target.w.value, e.target.s.value.trim()); };
  const list = (deck === 'due' ? all.filter(due) : [...all.filter(v => v[7] === deck && due(v)), ...all.filter(v => v[7] === deck && !srs[v[0]])]).slice(0, deck === 'due' ? 20 : 10), t0 = Date.now(); let i = 0, right = 0;
  const show = () => { if (i >= list.length && deck === 'due') logged('due', right); if (i >= list.length) return page('Done', `<p class="lead">${list.length ? `You knew ${right} of ${list.length}.` : 'Nothing to review here right now.'}</p><p><a class="btn main" href="#/vocab">Back to vocabulary</a></p>`);
    const [id, w, pos, ipa, def, sent, col] = list[i], blank = sent.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\w*', 'i'), '_____');
    page(deck === 'due' ? 'Review' : cap(deck.replace(/-/g, ' ')), `<p class="lead num">Card ${i + 1} of ${list.length}</p><div class="card"><p><b>${esc(def)}</b>${pos ? ` <span class="soft">(${esc(pos)})</span>` : ''}</p>${blank !== sent || !sent ? `<p class="soft">${esc(blank)}</p>` : ''}<form id="vf"><label for="va">Your answer</label><br><input id="va" class="field" style="width:100%;max-width:340px" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Starts with ${esc(w[0])}…"><div class="acts"><button class="btn main">Check</button></div></form><div id="vr" role="status"></div></div>`, back('vocab', 'Vocabulary'));
    $('#va').focus(); $('#vf').onsubmit = e => { e.preventDefault(); const ok = Mark.norm($('#va').value) === Mark.norm(w); $('#vf').hidden = true;
      $('#vr').innerHTML = `<p class="${ok ? 'good' : 'bad'}">${ok ? '✓ Correct' : '✗ Not quite'}</p><p class="word">${esc(w)}</p>${ipa ? `<p class="soft">/${esc(ipa)}/</p>` : ''}<p>${esc(sent)}</p>${col.length ? `<p class="soft">Use it in: ${col.slice(0, 4).map(esc).join(', ')}</p>` : ''}<div class="acts"><button class="btn ${ok ? '' : 'main'}" id="no">Again tomorrow</button><button class="btn ${ok ? 'main' : ''}" id="yes">I know it</button></div>`;
      const grade = k => { const s = load('srs', {}), b = k ? Math.min(6, (s[id]?.b || 0) + 1 + (s[id] ? 0 : 1)) : 1; s[id] = { b, d: addDays(STEP[b]) }; save('srs', s); if (k) right++; i++; show(); }; $('#no').onclick = () => grade(false); $('#yes').onclick = () => grade(true); $(ok ? '#yes' : '#no').focus(); }; };
  show(); leave = () => studied((Date.now() - t0) / 1000);
}
async function saveWord(w, s) { await lib('vocab').catch(() => {});  w = w.trim().replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''); if (!w || w.split(' ').length > 5) return toast('Select one word or a short phrase to save it.'); const k = globalThis.VOCAB?.find(v => v[1].toLowerCase() === w.toLowerCase()); const a = load('words', []); if (a.some(x => x.w.toLowerCase() === w.toLowerCase())) return toast('You already saved that word.');
  ask(`Save “${w}”`, `<label for="wm">Meaning, in your own words</label><textarea id="wm" rows="2">${esc(k ? k[4] : '')}</textarea>`, 'Save word', () => { const id = 'my' + Date.now(); save('words', [{ id, w, s, m: $('#wm').value.trim() }, ...load('words', [])]); const r = load('srs', {}); r[id] = { b: 1, d: addDays(1) }; save('srs', r); toast('Saved. It comes back tomorrow in Vocabulary.'); }); }

/* ---------- dictation ---------- */
function dictation(ref) {
  const src = lineSets();
  if (!ref) return page('Dictation', `<p class="lead">Hear one sentence, type exactly what you heard, and see each missed word. It trains spelling, word endings and fast speech, which are common reasons for lost marks. Full tests appear here after you finish them.</p>${src.length ? `<ul class="rows">${src.map(x => `<li><div class="grow"><h3>${esc(x.p.title)}</h3><span class="soft">${x.t.extra ? 'Extra section' : `${x.t.title}, Part ${x.i + 1}`}</span></div><a class="btn" href="#/dictation/${audioId(x.t, x.i)}">Start</a></li>`).join('')}</ul>` : '<p>No audio is available yet. Finish a Listening test first.</p>'}`);
  const { x, L, a, play: at } = linePlayer(ref, 24), t0 = Date.now(), play = r => at(i, r); let i = 0, ok = 0, tot = 0;
  const show = () => { if (i >= L.length) { a.pause(); logged('dict', ok / tot); return page('Dictation finished', `<p class="lead num">You caught ${ok} of ${tot} words (${Math.round(ok / tot * 100)}%).</p><p><a class="btn main" href="#/dictation">More dictation</a></p>`); }
    page(x.p.title, `<p class="lead num">Sentence ${i + 1} of ${L.length}</p><div class="acts" style="margin:0 0 1rem"><button class="btn main" id="pl">Play</button><button class="btn" id="sl">Play slowly</button></div><form id="df"><label for="da">What did you hear?</label><textarea id="da" rows="3" spellcheck="false" autocomplete="off"></textarea><div class="acts"><button class="btn">Check</button></div></form><div id="dr" role="status" style="margin-top:1.5rem"></div>`, back('dictation', 'Dictation'));
    $('#pl').onclick = () => play(LEVELS[levelFor('listening')].rate); $('#sl').onclick = () => play(.75); $('#da').focus(); if (i) play(LEVELS[levelFor('listening')].rate);
    $('#da').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#df').requestSubmit(); } };
    $('#df').onsubmit = e => { e.preventDefault(); const d = Mark.dictation($('#da').value, L[i][0]); ok += d.right; tot += d.total; $('#df button').hidden = true; $('#da').readOnly = true;
      $('#dr').innerHTML = `<p class="words" style="font-size:1.25rem">${d.out.map(([w, r]) => `<span class="${r ? '' : 'bad'}" ${r ? '' : 'style="text-decoration:underline"'}>${esc(w)}</span>`).join(' ')}</p><p class="soft num">${d.right} of ${d.total} words. Missed words are red and underlined.</p><button class="btn main" id="nx">Next sentence</button>`; $('#nx').onclick = () => { i++; show(); }; $('#nx').focus(); }; };
  show(); leave = () => { a.pause(); studied((Date.now() - t0) / 1000); };
}

/* ---------- sources and backup ---------- */
function sources() {
  page('Sources and backup', `<section style="max-width:68ch;margin-top:1.5rem"><h2>Back up your progress</h2><p>Your scores, essays, notes and saved words are stored only in this browser. Clearing browser data deletes them, so download a backup every week. Recordings are not included.</p><div class="acts"><button class="btn main" id="ex">Download backup</button><label class="btn" for="im">Restore a backup…</label><input class="sr" id="im" type="file" accept="application/json"></div></section>
  <section style="max-width:68ch"><h2>What this is</h2><p>None of these are official IELTS papers, and their difficulty has not been checked against real tests. Confirm your level with official or Cambridge tests.</p>
  <ul><li><b>Reading Tests 1 to 8, Listening Tests 1 to 7, Extra passages 1 to 6, Extra listening 1 to 15, 80 Writing questions, vocabulary, grammar, Speaking topics and sound pairs:</b> <a href="https://github.com/Luxshan2000/ielts-prep">BandReady’s question bank</a>, original material written with AI help and dedicated to the public domain (CC0). Some lessons and lists were shortened or renamed here. In December 2026 every question in these sets was solved again without its key, and the lessons, words, sample answers and speaking advice were checked. Several hundred corrections were made.</li>
  <li><b>Study route, techniques, the grammar unit “If you learned English in India” 12 band 9 Writing answers and five full Speaking answers:</b> written for this project. Each technique links to the pages it is based on.</li>
  <li><b>Reading Tests 9 to 12, Listening Tests 8 to 11 and 76 Writing questions:</b> original questions written for this project. Every answer was checked by solving the paper again without the key.</li>
  <li><b>Reading Tests 13 and 14, Extra listening 16 to 19 and 18 Writing questions:</b> <a href="https://github.com/miguel-arias-sv/ielts-2027-lab">ielts-2027-lab</a> by Miguel Arias (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), reformatted.</li>
  <li><b>Extra passages 7 to 18 and Extra listening 20 to 23:</b> <a href="https://github.com/LuchoBazz/ielts-ai-dataset">IELTS AI Dataset</a> by LuchoBazz (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), generated by AI. These passages are shorter than real ones. Explanations were added and faulty questions were corrected.</li></ul>
  <p>The sample answers were written for a target band. No IELTS examiner has marked them.</p>
  <p>Speaking questions are from Ashore, <a href="https://tryashore.com/ielts/speaking/questions/2026-september-december">IELTS Speaking questions, September–December 2026</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), checked 28 November 2026 and reformatted here. Test takers rebuilt them from memory.</p>
  <p>The Listening audio was generated with Kokoro-82M (Apache 2.0). Australian speakers use British voices, so practise real Australian accents elsewhere too.</p><p>Band conversions use commonly published approximate tables. IELTS adjusts them slightly for each paper. Only the “Real exam” level is comparable with a real band.</p>
  <p>IELTS is a trademark of its owners, who have no connection with this tool.</p></section>`);
  $('#ex').onclick = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('ielts:') && k !== 'ielts:aikey') o[k] = localStorage.getItem(k); } const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: 'application/json' })); a.download = `ielts-backup-${iso()}.json`; a.click(); save('backup', Date.now()); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $('#im').onchange = async e => { try { const o = JSON.parse(await e.target.files[0].text()), ks = Object.keys(o).filter(k => k.startsWith('ielts:') && k !== 'ielts:aikey' && typeof o[k] === 'string'); ks.forEach(k => JSON.parse(o[k])); if (!ks.length) throw 0; ask('Replace your progress?', '<p>This backup replaces everything saved in this browser.</p>', 'Replace', () => { Object.keys(localStorage).filter(k => k.startsWith('ielts:') && k !== 'ielts:aikey').forEach(k => localStorage.removeItem(k)); ks.forEach(k => localStorage.setItem(k, o[k])); look(); location.hash = '#/progress'; toast('Backup restored.'); }); } catch { toast('That file is not a backup from this tool.'); } e.target.value = ''; };
}

/* ---------- questions ---------- */
const LETTER = new Set(['multiple_choice', 'choose_two', 'matching', 'matching_headings', 'matching_information', 'matching_features', 'matching_sentence_endings', 'summary_completion_bank']);
const HEAD = { true_false_not_given: 'Do the following statements agree with the information in the passage?', yes_no_not_given: 'Do the following statements agree with the claims of the writer?', matching_headings: 'Choose the correct heading for each paragraph from the list below.', matching_information: 'Which paragraph contains the following information?', matching_features: 'Match each statement with the correct option.', matching_sentence_endings: 'Complete each sentence with the correct ending.' };
function limitText(l) {
  if (!l) return ''; const w = { 1: 'ONE WORD', 2: 'TWO WORDS', 3: 'THREE WORDS' }[l[0]] || l[0] + ' WORDS';
  return l[0] === 1 ? `Write ONE WORD ${l[1] ? 'AND/OR A NUMBER' : 'ONLY'} for each answer.` : `Write NO MORE THAN ${w}${l[1] ? ' AND/OR A NUMBER' : ''} for each answer.`;
}
function groupHTML(g, ctx) {
  const { ans, review, skill } = ctx, dis = review ? 'disabled' : '', by = Object.fromEntries(g.qs.map(q => [q.n, q])), seen = new Set();
  const cls = q => review ? (isRight(q, g, ans) ? 'ok' : 'no') : '';
  const gap = n => { const q = by[n]; if (!q) return ''; seen.add(n);
    const body = g.options ? `<select id="q${n}" name="${n}" ${dis}><option value="">Choose</option>${g.options.map(o => `<option ${ans[n] === o.key ? 'selected' : ''}>${esc(o.key)}</option>`).join('')}</select>`
      : `<input id="q${n}" name="${n}" value="${esc(ans[n])}" autocomplete="off" autocapitalize="off" spellcheck="false" ${review ? 'readonly' : ''}>`;
    return `<span class="gap ${cls(q)}"><label for="q${n}"><span class="sr">Question </span>${n}</label>${body}</span>`; };
  const fill = (s, n) => esc(s).replace(/\{\{(\w+)\}\}/g, (m, k) => gap(k === 'gap' ? n : +k)).replace(/(?:\*\*(\d+)\*\*\s*)?_{3,}/g, (m, k) => gap(k ? +k : n)).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const radios = (q, opts) => `<fieldset id="q${q.n}" tabindex="-1"><legend><b>${q.n}</b>&ensp;${esc(q.p)}</legend>${opts.map(o => `<label class="choice"><input type="radio" name="${q.n}" value="${esc(o.key)}" ${ans[q.n] === o.key ? 'checked' : ''} ${dis}><span>${o.text ? `<b>${esc(o.key)}</b>&ensp;${esc(o.text)}` : esc(o.key)}</span></label>`).join('')}</fieldset>`;
  const list = g.options?.some(o => o.text) && !['matching_information', 'choose_two'].includes(g.type) ? `<div class="box"><ul class="opts">${g.options.map(o => `<li><b>${esc(o.key)}</b><span>${esc(o.text)}</span></li>`).join('')}</ul></div>` : '';
  const y = g.layout; let h = '';
  if (/not_given/.test(g.type)) { const k = g.type[0] === 't' ? ['TRUE', 'FALSE', 'NOT GIVEN'] : ['YES', 'NO', 'NOT GIVEN']; h = g.qs.map(q => radios(q, k.map(key => ({ key })))).join(''); }
  else if (g.type === 'multiple_choice') h = g.qs.map(q => radios(q, q.opts)).join('');
  else if (g.type === 'choose_two') h = `<fieldset id="q${g.qs[0].n}" tabindex="-1" data-two="${g.qs.map(q => q.n).join()}"><legend class="sr">Choose two answers</legend>${g.options.map(o => `<label class="choice"><input type="checkbox" value="${esc(o.key)}" ${g.qs.some(q => ans[q.n] === o.key) ? 'checked' : ''} ${dis}><span><b>${esc(o.key)}</b>&ensp;${esc(o.text)}</span></label>`).join('')}</fieldset>`;
  else if (y && y.kind === 'note') h = `<div class="box lay"><h4>${esc(y.title)}</h4>${y.lines.map(l => `<p>${fill(l)}</p>`).join('')}</div>`;
  else if (y && y.kind === 'table') h = `<div class="lay scroll"><h4>${esc(y.title)}</h4><table><thead><tr>${y.columns.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${y.rows.map(r => `<tr>${r.map(c => `<td>${fill(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  else if (y && y.kind === 'flow_chart') h = `<div class="lay"><h4>${esc(y.title)}</h4><ol class="flow">${y.steps.map(s => `<li>${fill(s)}</li>`).join('')}</ol></div>`;
  else if (y && y.kind === 'diagram') h = `<h4>${esc(y.title)}</h4><img class="pic" src="${y.image}" alt="${esc(y.alt)}">${g.qs.map(q => `<p>${gap(q.n)} ${esc(q.p)}</p>`).join('')}`;
  else if (g.img) h = `<img class="pic" src="${g.img}" alt="${esc(g.alt)}">${g.qs.map(q => `<p>${gap(q.n)}</p>`).join('')}`;
  else if (skill === 'listening' && /form|note|table|sentence|short/.test(g.type)) {
    let out = '', prev = ''; for (const q of g.qs) { if (q.p === prev) continue; prev = q.p; const L = q.p.split('\n').filter(l => l.trim());
      if (L[0].startsWith('|')) { const rows = L.filter(l => !/^\|[-|\s:]+\|$/.test(l)).map(l => l.split('|').slice(1, -1)); out += `<div class="scroll"><table><thead><tr>${rows[0].map(c => `<th scope="col">${fill(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map(r => `<tr>${r.map(c => `<td>${fill(c, q.n)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; }
      else out += L.map((l, i) => { const has = /_{3,}/.test(l); return !has && i < L.length - 1 && !/^[-•]|:/.test(l) ? `<h4>${esc(l)}</h4>` : `<p>${fill(l.replace(/^[-•]\s*/, '• '), q.n)}</p>`; }).join('');
      if (!seen.has(q.n)) out += `<p>${gap(q.n)}</p>`; }
    h = `<div class="box lay">${out}</div>`;
  }
  else h = g.qs.map(q => /\{\{gap\}\}/.test(q.p) ? `<p class="lay" style="line-height:2.3">${fill(q.p, q.n)}</p>` : `<div class="lay" style="margin-bottom:.9rem">${esc(q.p)}<br>${gap(q.n)}</div>`).join('');
  const a = g.qs[0].n, z = g.qs[g.qs.length - 1].n;
  return `<section class="group"><h3>Questions ${a}${z > a ? '–' + z : ''}</h3><p class="ins">${[skill === 'reading' ? HEAD[g.type] : '', skill === 'reading' && /not_given/.test(g.type) ? '' : g.ins, skill === 'reading' ? limitText(g.limit) : ''].filter(Boolean).map(esc).join(' ')}</p>${list}${h}${review ? reviewHTML(g, ans, skill, ctx.why) : ''}</section>`;
}
const GAP_ART = (n, solo) => new RegExp(`\\b(an?|the)\\s+(?:\\{\\{(?:gap|${n})\\}\\}|\\*\\*${n}\\*\\*\\s*_{3,}${solo ? '|_{3,}' : ''})`, 'i');
const printedArticle = (q, g) => g.options ? '' : (GAP_ART(q.n, g.qs.filter(x => x.p === q.p).length === 1).exec(q.p) || GAP_ART(q.n).exec(JSON.stringify(g.layout || '')))?.[1] || ''; // "the" already printed before the gap
const optText = (g, k) => g.options?.find(o => o.key === k)?.text || '';
const isRight = (q, g, ans) => g.type === 'choose_two' ? g.qs.some(x => x.a[0] === ans[q.n]) : LETTER.has(g.type) || /not_given/.test(g.type) ? ans[q.n] === q.a[0] : Mark.mark(ans[q.n], q.a, g.limit, printedArticle(q, g));
function reviewHTML(g, ans, skill, why) {
  return `<div class="review">${g.qs.map(q => { const ok = isRight(q, g, ans), given = (ans[q.n] || '').trim(), over = given && !ok && !LETTER.has(g.type) && !Mark.withinLimit(given, g.limit), art = given && !ok && printedArticle(q, g), twice = art && Mark.mark(ans[q.n], q.a, g.limit);
    return `<div class="rv"><p><b>${q.n}</b>&ensp;<span class="${ok ? 'good' : 'bad'}">${ok ? '✓ Correct' : given ? '✗ Wrong' : '✗ No answer'}</span>${ok ? '' : `&ensp;Answer: <b>${esc(g.type === 'choose_two' ? g.qs.map(x => x.a[0]).join(' and ') : q.a[0])}</b>${g.type !== 'choose_two' && optText(g, q.a[0]) ? ` (${esc(optText(g, q.a[0]))})` : ''}${given ? `. You wrote: ${esc(given)}` : ''}${over ? ' (over the word limit)' : twice ? `. “${esc(art)}” is already printed before the gap, so do not write it again` : ''}`}</p><p class="soft">${esc(q.why)}${q.trap && !ok ? ' ' + esc(q.trap) : ''}</p>${skill === 'reading' ? `<div class="links"><button type="button" class="link" data-ev="${q.n}">Show in passage</button>` : `<div class="links"><button type="button" class="link" data-cue="${q.n}">Replay the answer</button>`}${ok ? '' : `<label>Why did you miss it? <select data-why="${q.n}"><option value="">Choose a reason</option>${WHY.map(w => `<option ${why[q.n] === w ? 'selected' : ''}>${w}</option>`).join('')}</select></label>`}</div></div>`; }).join('')}</div>`;
}

/* ---------- before the test ---------- */
const audioId = (t, i) => `${t.id}-${i + 1}`;
const hasAudio = (t, i) => !!globalThis.TIMES?.[audioId(t, i)];
const fullscreen = () => { if ($('#fs')?.checked) document.documentElement.requestFullscreen?.().catch(() => {}); };
function introPage(title, lv, facts, rules, resume, go, extra = '', exit = '') {
  page(title, `<div class="intro" style="margin-top:.5rem"><p>${badge(lv).replace('margin-left:.5rem', '') || '<span class="soft">Real exam conditions</span>'}</p><h2 style="margin:1.5rem 0 .5rem">Instructions</h2><ul>${rules.map(r => `<li>${r}</li>`).join('')}</ul><h2 style="margin-bottom:.5rem">Information</h2><ul>${facts.map(r => `<li>${r}</li>`).join('')}</ul>${extra}<label class="choice" style="padding-left:0"><input type="checkbox" id="fs">Use full screen, like the test centre</label><div class="acts"><button class="btn main" id="begin">${resume ? 'Continue' : 'Start test'}</button>${resume ? '<button class="btn" id="fresh">Start again</button>' : ''}</div></div>`, exit);
  $('#begin').onclick = () => { fullscreen(); go(); };
}
function examIntro(skill, id, only, type) {
  const test = find(skill, id); if (!test || (only && !test.parts[only - 1])) throw Error('no test');
  const idx = only ? [only - 1] : test.parts.map((_, i) => i), rt = [skill, id, only, type].filter(Boolean).join('/'), draft = load('draft:' + rt), R = skill === 'reading', m = inMock(rt), lv = draft ? draft.level || 0 : m ? 0 : levelFor(skill), V = LEVELS[lv];
  const n = idx.reduce((s, i) => s + test.parts[i].groups.filter(g => !type || g.type === type).reduce((a, g) => a + g.qs.length, 0), 0); if (!n) throw Error('no questions');
  const title = `${test.extra ? test.parts[0].title : test.title}${only && !test.extra ? `, ${R ? 'Passage' : 'Part'} ${only}` : ''}${type ? `: ${cap(type)}` : ''}`;
  if (!R && !idx.every(i => hasAudio(test, i))) return page(title, '<p class="lead">The audio for this one is not ready yet. Try another test, or reload this page later.</p>', back(skill));
  const left = Math.round((R ? (type ? n * 100 : 60 * idx.reduce((s, i) => s + passageMins(test.parts[i]), 0)) * V.time : V.check));
  introPage(title, lv, [`${plural(n, 'question')}, one mark each. Wrong answers lose nothing, so never leave a blank.`, R ? `Time: ${plural(Math.round(left / 60), 'minute')}. Warnings appear at 10 and 5 minutes. Click the clock to hide it.` : `The recording plays once. You then have ${V.check >= 60 ? plural(V.check / 60, 'minute') : V.check + ' seconds'} to check.`, 'The test ends by itself when the time is up.'],
    ['Answer all the questions. You can change an answer at any time.', R ? 'Select words in the passage to highlight them, add a note or save a word. You can highlight words in the questions too.' : 'Use the pauses to read the next questions. Select words in a question to highlight them.', 'Use Flag, or right-click a question number, to mark a question you want to return to.', 'Spelling counts. Going over the word limit makes an answer wrong.'],
    !!draft, () => exam(skill, id, only, type, null, lv, title, left), R ? '' : '<p><button class="btn" id="snd">Test the sound</button> <label for="iv" class="sr">Volume</label><input id="iv" type="range" min="0" max="1" step=".05" style="vertical-align:middle;height:44px"></p>', back(m ? 'mock' : skill, m ? 'Full mock exam' : ''));
  if (type) $('.intro h2').insertAdjacentHTML('beforebegin', tipBox(type, skill));
  if (draft) $('#fresh').onclick = () => { drop('draft:' + rt); route(); };
  if (!R) { const a = new Audio(`audio/${audioId(test, idx[0])}.mp3`), end = TIMES[audioId(test, idx[0])][0][1]; a.ontimeupdate = () => { if (a.currentTime > Math.min(end, 6)) a.pause(); }; $('#iv').value = load('volume', 1); $('#iv').oninput = e => { a.volume = +e.target.value; save('volume', +e.target.value); };
    $('#snd').onclick = () => { a.volume = load('volume', 1); a.currentTime = 0; a.play().catch(() => toast('The audio did not play. Check that the audio folder is next to this page.')); }; leave = () => a.pause(); const b = $('#begin').onclick; $('#begin').onclick = () => { a.pause(); b(); }; }
}

/* ---------- reading and listening exam ---------- */
function timeWarning(before, now) { for (const m of [600, 300]) if (before > m && now <= m) { toast(`${plural(m / 60, 'minute')} left`, 6000); say(`${plural(m / 60, 'minute')} left`); } }
function markText(text, marks = [], ev) { // text with highlights and notes, as safe HTML
  const cuts = [...new Set([0, text.length, ...marks.flatMap(m => [m.s, m.e]), ...(ev ? [ev.s, ev.e] : [])])].sort((a, b) => a - b); let h = '';
  for (let i = 0; i < cuts.length - 1; i++) { const s = cuts[i], e = cuts[i + 1], m = marks.find(m => m.s <= s && m.e >= e), v = ev && ev.s <= s && ev.e >= e, t = esc(text.slice(s, e)); h += v ? `<mark class="ev">${t}</mark>` : m ? `<mark class="${m.n ? 'note' : ''}" data-m="${m.id}" title="${esc(m.n || 'Click to remove')}">${t}</mark>` : t; }
  return h;
}
function exam(skill, id, only, type, past, lv, title, limit) {
  const test = find(skill, id), R = skill === 'reading', V = LEVELS[lv], idx = only ? [only - 1] : test.parts.map((_, i) => i), rt = [skill, id, only, type].filter(Boolean).join('/'), unit = R ? 'Passage' : 'Part', groups = i => test.parts[i].groups.filter(g => !type || g.type === type), qsOf = i => groups(i).flatMap(g => g.qs.map(q => ({ q, g })));
  const review = !!past, st = past || load('draft:' + rt) || { ans: {}, left: limit, secs: 0, k: 0, pos: 0, checking: false, level: lv }; st.marks ??= []; st.flags ??= {};
  const all = idx.flatMap(qsOf), one = idx.length === 1; let cur = idx[0], here = all[0].q.n, tick, player, noise;
  document.title = title + ' · IELTS practice'; document.body.classList.add('exam-on');
  const para = (i, x, ev) => markText(x.t, st.marks.filter(m => m.p === i && m.a === x.id), ev);
  const left = i => { const p = test.parts[i]; return R ? `<h2>${esc(p.title)}</h2>${p.paras.map(x => `<div class="para"><b>${esc(x.id)}</b><p data-i="${i}" data-a="${esc(x.id)}">${para(i, x)}</p></div>`).join('')}` : `<h2>Transcript, Part ${i + 1}</h2>${p.lines.map((l, k) => `<p><b>${esc(p.speakers.find(s => s.id === l[0]).name)}:</b> <span data-line="${k}">${esc(l[1])}</span></p>`).join('')}`; };
  app.innerHTML = `<div class="exam"><header class="bar"><h1>${esc(title)}${badge(lv)}</h1>${review ? `<span class="num"><b>${+past.raw}/${+past.total}</b>${past.band ? `, band ${+past.band}` : ''}</span>` : '<button class="time num" id="time" title="Hide or show the clock"></button>'}
    <div class="right"><button class="btn" id="set">Settings</button>${review ? `<a class="btn" href="#/${rt}">Try again</a><a class="btn main" href="#/">Close</a>` : `<a class="btn" href="#/${inMock(rt) ? 'mock' : skill}">Save and exit</a><button class="btn main" id="finish">Finish</button>`}</div></header>
    <div class="split ${!R && !review ? 'single' : ''}">${R || review ? `<div class="pane a" id="left" tabindex="0" role="region" aria-label="${R ? 'Passage' : 'Transcript'}">${idx.map(i => `<article data-part="${i}">${left(i)}</article>`).join('')}</div>` : ''}
    <form class="pane b" id="qs" tabindex="0" role="region" aria-label="Questions" autocomplete="off">${idx.map(i => `<div data-part="${i}">${!R ? `<h2>Part ${i + 1}</h2>` : ''}${groups(i).map(g => groupHTML(g, { ans: st.ans, review, skill, why: past?.why || {} })).join('')}</div>`).join('')}</form></div>
    <div><div class="qtools"><span class="soft num" id="cnt"></span>${review ? '' : '<button class="btn" id="flag" aria-pressed="false">Flag</button>'}<button class="btn" id="prev">Previous</button><button class="btn" id="next">Next</button></div>
    <nav class="nav" aria-label="Questions">${idx.map(i => `<div><button class="part" data-go="${i}">${unit} ${i + 1}</button>${qsOf(i).map(({ q, g }) => { const ok = review && isRight(q, g, st.ans); return `<button data-q="${q.n}" data-p="${i}" class="${review ? (ok ? 'right' : 'wrong') : ''}" aria-label="Question ${q.n}${review ? (ok ? ', correct' : ', wrong') : ''}">${q.n}</button>`; }).join('')}</div>`).join('')}</nav></div></div>`;
  const show = i => { cur = i; $$('[data-part]').forEach(e => { e.hidden = +e.dataset.part !== i; }); $$('.nav .part').forEach(b => b.setAttribute('aria-current', +b.dataset.go === i)); $('.nav .part[aria-current=true]').scrollIntoView({ block: 'nearest', inline: 'start' }); $$('.pane').forEach(p => { p.scrollTop = 0; }); };
  const store = () => { if (!review) save('draft:' + rt, st); };
  const has = n => !!(st.ans[n] || '').trim();
  const paint = () => { $$('.nav [data-q]').forEach(b => { const n = b.dataset.q; b.classList.toggle('here', +n === here && !review); if (review) return; b.classList.toggle('done', has(n)); b.classList.toggle('flag', !!st.flags[n]); b.setAttribute('aria-label', `Question ${n}, ${has(n) ? 'answered' : 'not answered'}${st.flags[n] ? ', flagged' : ''}`); });
    if (review) { $('#cnt').textContent = `Question ${here}`; return; } $('#cnt').textContent = `${all.filter(x => has(x.q.n)).length} of ${all.length} answered`; $('#flag').setAttribute('aria-pressed', !!st.flags[here]); $('#flag').textContent = st.flags[here] ? `Unflag ${here}` : `Flag ${here}`; };
  const goto = n => { const b = $(`.nav [data-q="${n}"]`); if (!b) return; here = +n; if (+b.dataset.p !== cur) show(+b.dataset.p); const t = $('#q' + n) || $(`[data-two~="${n}"], [data-two$=",${n}"]`); (t.matches('fieldset') ? $('input:checked', t) || $('input', t) : t).focus({ preventScroll: true }); t.scrollIntoView({ block: 'center' }); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); paint(); };
  const step = d => goto(all[Math.min(all.length - 1, Math.max(0, all.findIndex(x => x.q.n === here) + d))].q.n);
  show(cur); paint(); $('#set').onclick = settings; $('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1);
  $('#qs').onsubmit = e => e.preventDefault(); $('#qs').onkeydown = e => { if (e.key === 'Enter' && e.target.matches('.gap input')) step(1); };
  $('#qs').addEventListener('focusin', e => { const n = e.target.name; if (n && +n !== here && $(`.nav [data-q="${n}"]`)) { here = +n; paint(); } });
  $('#qs').oninput = e => { const two = e.target.closest('[data-two]'); if (two && !review) { const on = $$('input:checked', two); if (on.length > two.dataset.two.split(',').length) { e.target.checked = false; toast('Choose two. Untick one first.'); return; } two.dataset.two.split(',').forEach((n, i) => { if (on[i]) st.ans[n] = on[i].value; else delete st.ans[n]; }); store(); paint(); return; } if (!review && e.target.name) { st.ans[e.target.name] = e.target.value; store(); paint(); } };
  $('.nav').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.go) { show(+b.dataset.go); here = qsOf(cur)[0].q.n; paint(); } else goto(b.dataset.q); };
  const redraw = (i, a, ev) => { $(`[data-i="${i}"][data-a="${a}"]`).innerHTML = para(i, test.parts[i].paras.find(x => x.id === a), ev); };
  if (R) selection(st, () => { review ? patch(past.id, { marks: st.marks }) : store(); }, redraw); if (!review) questionMarks(st, store);

  if (review) {
    $('#qs').onclick = e => { const v = e.target.dataset.ev, c = e.target.dataset.cue; if (!v && !c) return; const { q } = all.find(x => x.q.n === +(v || c)), p = test.parts[cur];
      if (v) { p.paras.forEach(x => redraw(cur, x.id)); const x = p.paras.find(x => x.t.includes(q.ev)), s = x.t.indexOf(q.ev); redraw(cur, x.id, { s, e: s + q.ev.length }); $('mark.ev').scrollIntoView({ block: 'center' }); }
      else { $$('mark.ev').forEach(m => m.replaceWith(...m.childNodes)); const h = $(`[data-part="${cur}"] [data-line="${q.cue}"]`); h.innerHTML = `<mark class="ev">${h.innerHTML}</mark>`; h.scrollIntoView({ block: 'center' }); const L = globalThis.TIMES?.[audioId(test, cur)]; if (!L) return; player?.stop(); player = new Player(test); player.play([cur], 0, L[Math.max(0, q.cue - 1)][0], L[q.cue][1] + .3); } };
    $('#qs').onchange = e => { if (e.target.dataset.why) { past.why = { ...past.why, [e.target.dataset.why]: e.target.value }; patch(past.id, { why: past.why }); toast('Saved to My mistakes.', 2000); } };
    leave = () => player?.stop(); return;
  }
  const flag = n => { st.flags[n] ? delete st.flags[n] : st.flags[n] = 1; store(); paint(); }; $('#flag').onclick = () => flag(here);
  $('.nav').oncontextmenu = e => { const n = e.target.dataset.q; if (n) { e.preventDefault(); flag(n); } };
  const finish = () => { clearInterval(tick); player?.stop(); noise?.(); onVolume = null; leave = null; if (document.fullscreenElement && !inMock(rt)) document.exitFullscreen(); const raw = all.filter(({ q, g }) => isRight(q, g, st.ans)).length; drop('draft:' + rt);
    finished(rt, addResult({ route: rt, skill, title, level: lv, raw, total: all.length, band: only ? null : Mark.band(skill, raw), secs: st.secs, ans: st.ans, marks: st.marks })); };
  $('#finish').onclick = () => { const b = all.filter(x => !has(x.q.n)).map(x => x.q.n), f = Object.keys(st.flags); ask('Finish this test?', `<p>${b.length ? `Not answered: <b>${b.join(', ')}</b>. There is no penalty for guessing.` : 'Every question has an answer.'}</p>${f.length ? `<p>Flagged: <b>${f.map(esc).join(', ')}</b>.</p>` : ''}`, 'Finish and mark', finish); };
  const T = $('#time'); let last = Date.now(), n = 0; T.onclick = () => T.classList.toggle('off');
  const timed = () => R || st.checking;
  const draw = () => { T.textContent = timed() ? (st.left > 60 ? `${Math.ceil(st.left / 60)} minutes left` : `${Math.ceil(Math.max(0, st.left))} seconds left`) : player?.status || ''; T.classList.toggle('low', timed() && st.left < (R ? 300 : 30)); };
  tick = setInterval(() => { const d = (Date.now() - last) / 1000; last = Date.now(); st.secs += d; if (timed()) { const b = st.left; st.left -= d; timeWarning(b, st.left); if (st.left <= 0) return finish(); } if (++n % 10 === 0) store(); draw(); }, 500);
  if (!R && !st.checking) {
    player = new Player(test, V); onVolume = v => { player.a.volume = v; }; if (V.noise) noise = roomNoise();
    player.onpart = i => { if (i !== cur) { show(i); here = qsOf(i)[0].q.n; paint(); } }; player.at = (k, t) => { st.k = k; st.pos = t; };
    player.play(idx, st.k, st.pos).then(() => { st.checking = true; noise?.(); noise = null; toast(`The recording has finished. Check your answers.`, 6000); store(); draw(); });
  }
  draw(); leave = () => { clearInterval(tick); player?.stop(); noise?.(); onVolume = null; store(); if (document.fullscreenElement) document.exitFullscreen(); };
}
function roomNoise() { // soft brown noise, like a busy test room
  try { const c = new AudioContext(), b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = b.getChannelData(0); let x = 0; for (let i = 0; i < d.length; i++) { x = (x + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = x * 3.5; } const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = .22 * load('volume', 1); s.connect(g).connect(c.destination); s.start(); return () => { if (c.state !== 'closed') c.close(); }; } catch { return () => {}; }
}
function popAt(r, act, only) { // the small toolbar above selected text
  const P = $('#pop'), b = r.getBoundingClientRect(); $$('button', P).forEach(x => { x.hidden = !!only && x.dataset.act !== 'hl'; }); $('[data-act=hl]', P).textContent = only || 'Highlight'; P.hidden = false; P.style.left = Math.min(innerWidth - P.offsetWidth - 8, Math.max(8, b.left)) + 'px'; P.style.top = Math.max(8, b.top - 54) + 'px';
  P.onpointerdown = e => e.preventDefault(); P.onclick = e => { const k = e.target.dataset.act; if (!k) return; P.hidden = true; getSelection().removeAllRanges(); act(k); };
}
function questionMarks(st, store) { // highlights in the questions: the browser paints them, so the form fields are not touched
  if (!window.Highlight || !CSS.highlights) return; const Q = $('#qs'), P = $('#pop'), H = new Highlight(); CSS.highlights.set('mine', H); st.qm ??= [];
  const nodes = []; let end = 0; for (let w = document.createTreeWalker(Q, NodeFilter.SHOW_TEXT), n; (n = w.nextNode());) { nodes.push([n, end]); end += n.length; }
  const pos = (n, o) => { const r = document.createRange(); r.selectNodeContents(Q); r.setEnd(n, o); return r.toString().length; }, spot = p => { const i = nodes.findLastIndex(x => x[1] <= p), [n, at] = nodes[Math.max(0, i)]; return [n, Math.min(n.length, p - at)]; };
  const paint = () => { H.clear(); for (const [s, e] of st.qm) { const r = document.createRange(); r.setStart(...spot(s)); r.setEnd(...spot(e)); H.add(r); } }; paint();
  Q.addEventListener('pointerup', () => setTimeout(() => { const g = getSelection(); if (g.isCollapsed || !Q.contains(g.anchorNode)) { P.hidden = true; return; } const r = g.getRangeAt(0), s = pos(r.startContainer, r.startOffset), e = pos(r.endContainer, r.endOffset), hit = st.qm.filter(m => m[0] < e && m[1] > s); if (e <= s) return;
    popAt(r, () => { st.qm = st.qm.filter(m => !hit.includes(m)); if (!hit.length) st.qm.push([s, e]); paint(); store(); }, hit.length ? 'Remove highlight' : 'Highlight'); }));
  Q.addEventListener('scroll', () => { P.hidden = true; });
}
function selection(st, store, redraw) {
  const P = $('#pop'), L = $('#left'); let sel;
  const at = (p, node, off) => { const r = document.createRange(); r.selectNodeContents(p); r.setEnd(node, off); return r.toString().length; };
  const check = () => setTimeout(() => { const s = getSelection(); if (s.isCollapsed || !L.contains(s.anchorNode)) { P.hidden = true; return; } const r = s.getRangeAt(0); sel = [];
    for (const p of $$('article:not([hidden]) [data-a]', L)) if (r.intersectsNode(p)) { const a = p.contains(r.startContainer) ? at(p, r.startContainer, r.startOffset) : 0, z = p.contains(r.endContainer) ? at(p, r.endContainer, r.endOffset) : p.textContent.length; if (z > a) sel.push({ p: +p.dataset.i, a: p.dataset.a, s: a, e: z, t: p.textContent }); }
    if (!sel.length) { P.hidden = true; return; } popAt(r, act); });
  L.addEventListener('pointerup', check); L.addEventListener('keyup', check); L.addEventListener('scroll', () => { P.hidden = true; });
  const add = n => { for (const x of sel) { let { s, e } = x; st.marks = st.marks.filter(m => { const hit = m.p === x.p && m.a === x.a && m.s < e && m.e > s; if (hit && !n && !m.n) { s = Math.min(s, m.s); e = Math.max(e, m.e); } return !hit; }); st.marks.push({ id: Date.now() + '' + Math.random().toString().slice(2, 6), p: x.p, a: x.a, s, e, n }); redraw(x.p, x.a); } store(); };
  const act = k => { const x = sel[0]; if (k === 'hl') add(''); if (k === 'note') noteBox('', add); if (k === 'word') { const w = x.t.slice(x.s, x.e), S = x.t.match(/[^.!?]+[.!?]*/g) || [x.t]; let c = 0; saveWord(w, (S.find(q => (c += q.length) > x.s) || x.t).trim()); } };
  L.addEventListener('click', e => { const m = e.target.closest('[data-m]'); if (!m || !getSelection().isCollapsed) return; const x = st.marks.find(k => k.id === m.dataset.m); if (!x) return; const del = () => { st.marks = st.marks.filter(k => k !== x); redraw(x.p, x.a); store(); }; x.n ? noteBox(x.n, n => { n ? x.n = n : del(); redraw(x.p, x.a); store(); }, del) : del(); });
}
function noteBox(v, ok, del) { ask('Note', `<label for="nt" class="sr">Note</label><textarea id="nt" rows="3" maxlength="500">${esc(v)}</textarea>`, 'Save note', () => { const t = $('#nt').value.trim(); if (t || v) ok(t); }, del && ['Delete', del]); $('#nt').focus(); }
class Player { // plays the recorded parts in order; at(k, seconds) reports the position
  constructor(test, V = LEVELS[0]) { this.test = test; this.V = V; this.a = new Audio(); this.a.volume = load('volume', 1); }
  play(idx, k = 0, from = 0, to) {
    return new Promise(done => { const a = this.a; this.k = k; this.T = () => TIMES[audioId(this.test, idx[this.k])];
      const start = at => { a.src = `audio/${audioId(this.test, idx[this.k])}.mp3`; a.currentTime = at; a.playbackRate = this.V.rate; this.onpart?.(idx[this.k]); a.play().catch(e => { if (e.name !== 'AbortError') this.fail(); }); };
      a.onerror = () => this.fail();
      a.ontimeupdate = () => { const t = a.currentTime; if (to && t >= to) a.pause(); this.at?.(this.k, t); if (this.V.gap < 1) { const g = this.gapAt(t); if (g && g.e - g.s >= 5 && t - g.s >= (g.e - g.s) * this.V.gap && g.e - t > .6) a.currentTime = g.e - .3; } };
      a.onended = () => { if (to) return; if (++this.k < idx.length) start(0); else done(); }; start(from); });
  }
  gapAt(t) { const T = this.T(), i = T.findIndex(l => l[0] > t); return i > 0 && t > T[i - 1][1] ? { s: T[i - 1][1], e: T[i][0] } : null; }
  get status() { const g = this.gapAt(this.a.currentTime); if (this.broken) return 'No audio'; const w = g && (this.V.gap < 1 && g.e - g.s >= 5 ? g.s + (g.e - g.s) * this.V.gap : g.e) - this.a.currentTime; return w > 2 ? `Audio continues in ${Math.ceil(w / this.V.rate)} s` : 'Audio playing'; }
  fail() { this.broken = true; ask('The audio did not play', '<p>Check your connection, or that the audio folder is next to this page, then reload. Your answers are saved.</p>', 'Reload', () => location.reload()); }
  stop() { this.a.onerror = this.a.onended = this.a.ontimeupdate = null; this.a.pause(); }
}

/* ---------- writing ---------- */
const need = (t, lv) => Math.round((t.task === 1 ? 150 : 250) * (lv === 2 ? 1.1 : 1));
function writingTasks(ids) { const t = ids.split('+').map(i => DATA.writing.find(w => w.id === i)); if (t.some(x => !x)) throw Error('no task'); return t; }
function writingIntro(ids) {
  const tasks = writingTasks(ids), rt = 'writing/' + ids, draft = load('draft:' + rt), m = inMock(rt), lv = draft ? draft.level || 0 : m ? 0 : levelFor('writing'), left = Math.round(tasks.reduce((s, t) => s + (t.task === 1 ? 1200 : 2400), 0) * LEVELS[lv].time), title = tasks.length > 1 ? 'Writing full test' : `Writing Task ${tasks[0].task}: ${cap(tasks[0].genre)}`;
  introPage(title, lv, [`Time: ${plural(Math.round(left / 60), 'minute')}.`, tasks.length > 1 ? 'Task 2 is worth twice as much as Task 1.' : `Write at least ${need(tasks[0], lv)} words.`, 'The test ends by itself when the time is up.'], ['Write full sentences, not notes or bullet points.', 'There is no spelling check, as in the real test.', 'Leave the last three minutes for checking.'], !!draft, () => writing(ids, tasks, lv, title, left), '', back(m ? 'mock' : 'writing', m ? 'Full mock exam' : ''));
  if (draft) $('#fresh').onclick = () => { drop('draft:' + rt); route(); };
}
function writing(ids, tasks, lv, title, limit) {
  const rt = 'writing/' + ids, st = load('draft:' + rt) || { text: {}, left: limit, secs: 0, level: lv }; document.title = title + ' · IELTS practice'; document.body.classList.add('exam-on');
  app.innerHTML = `<div class="exam"><header class="bar"><h1>${esc(title)}${badge(lv)}</h1><button class="time num" id="time" title="Hide or show the clock"></button><div class="right"><button class="btn" id="set">Settings</button><a class="btn" href="#/${inMock(rt) ? 'mock' : 'writing'}">Save and exit</a><button class="btn main" id="finish">Finish</button></div></header>
  <div class="split"><div class="pane a" tabindex="0" role="region" aria-label="Question">${tasks.map((t, i) => `<article data-part="${i}"><h2>Task ${t.task}</h2><p>Spend about ${Math.round((t.task === 1 ? 20 : 40) * LEVELS[lv].time)} minutes on this task.</p><p class="prompt">${esc(t.prompt)}</p>${t.chart ? chart(t.chart) : ''}</article>`).join('')}<details><summary>Notes (not marked)</summary><textarea id="wn" rows="6" aria-label="Notes, not marked">${esc(st.notes)}</textarea></details></div>
  <div class="pane b">${tasks.map((t, i) => `<div data-part="${i}" style="height:100%"><textarea class="essay" id="e${i}" aria-label="Your Task ${t.task} answer" spellcheck="false" autocomplete="off" autocorrect="off" placeholder="Start writing…">${esc(st.text[t.id])}</textarea><p class="num" id="c${i}" style="margin-top:.5rem"></p></div>`).join('')}</div></div>
  <nav class="nav" aria-label="Tasks" style="border-top:1px solid var(--line)">${tasks.map((t, i) => `<div><button class="part" data-go="${i}">Task ${t.task}</button></div>`).join('')}</nav></div>`;
  const show = i => { $$('[data-part]').forEach(e => { e.hidden = +e.dataset.part !== i; }); $$('.nav .part').forEach(b => b.setAttribute('aria-current', +b.dataset.go === i)); };
  const count = i => { $('#c' + i).textContent = lv === 2 ? 'Word count is hidden at this level.' : `Words: ${Mark.words($('#e' + i).value)}`; };
  tasks.forEach((t, i) => { count(i); $('#e' + i).oninput = e => { st.text[t.id] = e.target.value; count(i); save('draft:' + rt, st); }; }); $('#wn').oninput = e => { st.notes = e.target.value; save('draft:' + rt, st); }; show(0); $('#set').onclick = settings; $('.nav').onclick = e => { if (e.target.dataset.go) { show(+e.target.dataset.go); $('#e' + e.target.dataset.go).focus(); } };
  let last = Date.now(), n = 0; const T = $('#time'); T.onclick = () => T.classList.toggle('off');
  const finish = () => { clearInterval(tick); leave = null; if (document.fullscreenElement) document.exitFullscreen(); drop('draft:' + rt); finished(rt, addResult({ route: rt, skill: 'writing', title, level: lv, secs: st.secs, text: st.text })); };
  const draw = () => { T.textContent = st.left > 60 ? `${Math.ceil(st.left / 60)} minutes left` : `${Math.ceil(Math.max(0, st.left))} seconds left`; T.classList.toggle('low', st.left < 300); };
  const tick = setInterval(() => { const d = (Date.now() - last) / 1000; last = Date.now(); const b = st.left; st.left -= d; st.secs += d; if (++n % 10 === 0 && Object.values(st.text).some(t => t.trim())) save('draft:' + rt, st); timeWarning(b, st.left); if (st.left <= 0) return finish(); draw(); }, 500);
  $('#finish').onclick = () => { const short = tasks.filter(t => Mark.words(st.text[t.id] || '') < need(t, lv)); ask('Finish writing?', `<p>${short.length ? `Task ${short.map(t => t.task).join(' and Task ')} is under the word target. That often lowers the band, because there is less to mark.` : 'You cannot change your answer after this.'}</p>`, 'Finish', finish); };
  draw(); leave = () => { clearInterval(tick); if (Object.values(st.text).some(t => t.trim())) save('draft:' + rt, st); if (document.fullscreenElement) document.exitFullscreen(); };
}
function essayReport(text, t, lv) { // counts are advice: strong essays often have few linking words and a long sentence or two
  const e = Mark.essay(text, t.prompt), list = a => a.map(([w, n]) => `${esc(w)} (${n})`).join(', '), row = (ok, name, msg) => `<li><span class="tick ${ok ? '' : 'bad'}">${ok ? '✓' : '!'}</span><div class="grow"><b>${name}</b><br><span class="soft">${msg}</span></div></li>`, min = need(t, lv), links = e.links.reduce((s, x) => s + x[1], 0);
  return `<h3 style="margin-top:1.5rem">Automatic checks</h3><p class="soft">These count patterns. They cannot judge ideas or give a band.</p><ul class="rows">${row(e.words >= min, 'Length', `${e.words} words, target ${min} or more.`)}${row(e.paras >= (t.task === 1 ? 3 : 4), 'Paragraphs', `${e.paras}. ${t.task === 1 ? 'An introduction, an overview and one or two detail paragraphs work well.' : 'Four works well: introduction, two body paragraphs, conclusion.'}`)}${row(e.avg >= 12, 'Sentence length', `${e.avg} words on average.${e.long.length ? ` ${plural(e.long.length, 'sentence')} over 40 words. Check that each one is correct and easy to follow. The first starts: “${esc(e.long[0].slice(0, 70))}…”` : ''}`)}${row(!e.repeats.length, 'Repeated words', e.repeats.length ? `${list(e.repeats)}. Try “this” with a noun, or a pronoun, before you look for a synonym.` : 'Apart from the words of the question, no word is used five times or more.')}${row(e.openers < 4 && links <= e.sents * .5, 'Linking words', e.openers >= 4 || links > e.sents * .5 ? `${e.links.length ? list(e.links) + '. ' : ''}Many sentences lean on a linking word, which reads as mechanical. Let one idea lead to the next.` : `${e.links.length ? list(e.links) + '. ' : ''}${links < 3 ? 'Few linking words are fine if each sentence follows clearly from the one before.' : 'Check that each one is really needed.'}`)}${row(!e.short.length, 'Contractions', e.short.length ? `Write these in full: ${e.short.map(esc).join(', ')}` : 'None.')}${row(!e.loose.length, 'Informal or vague words', e.loose.length ? `${list(e.loose)}. Look for something more precise.` : 'None from the common list.')}${row(!e.copied.length, 'Copied from the question', e.copied.length ? `“${esc(e.copied[0])}”. Sentences copied from the question get no credit. Reword them, but keep key names and units.` : 'No long copied phrases.')}</ul>`;
}

/* ---------- results ---------- */
const CRIT = { writing: [['tr', 'Task response'], ['cc', 'Coherence'], ['lr', 'Vocabulary'], ['gra', 'Grammar']], speaking: [['fc', 'Fluency'], ['lr', 'Vocabulary'], ['gra', 'Grammar'], ['p', 'Pronunciation']] };
function critForm(r, sets) { return `<form id="bf"><p class="soft">Enter a whole band for each criterion. The overall band is worked out for you.</p>${sets.map(([k, name]) => `<fieldset class="crit" data-s="${k}"><legend><b>${name}</b></legend>${CRIT[r.skill].map(([c, n]) => `<label>${k === 't1' && c === 'tr' ? 'Task achievement' : n}<input class="field" name="${k}.${c}" type="number" inputmode="numeric" min="1" max="9" value="${esc(r.crit?.[k]?.[c] ?? '')}"></label>`).join('')}</fieldset>`).join('')}<label for="fb">Feedback to remember</label><textarea id="fb" rows="3" placeholder="The one thing to fix next time…">${esc(r.feedback)}</textarea><div class="acts"><button class="btn">Save bands</button><span id="bs" role="status" style="align-self:center">${r.band ? `Overall: band ${+r.band}` : ''}</span></div></form>`; }
function saveCrit(r, sets) {
  $('#bf').onsubmit = e => { e.preventDefault(); const crit = {}, bands = {}; for (const [k] of sets) { const v = Object.fromEntries(CRIT[r.skill].map(([c]) => [c, +e.target[`${k}.${c}`].value])), f = Object.values(v).filter(Boolean); if (f.length && f.length < 4) { $('#bs').textContent = 'Fill in all four boxes for a task, or leave all four empty.'; e.target[`${k}.${CRIT[r.skill].find(([c]) => !v[c])[0]}`].focus(); return; } if (f.length) { crit[k] = v; bands[k] = Mark.mean(f); } } // not rounded yet: the Writing band is rounded once
    const band = r.skill === 'writing' ? Mark.writingBand(bands.t1, bands.t2) || null : bands.s ? Mark.overall([bands.s]) : null; if (sets.length > 1 && Object.keys(bands).length === 1) { $('#bs').textContent = 'Fill in both tasks to get the Writing band.'; return; }
    patch(r.id, { crit, band, feedback: $('#fb').value.trim() }); $('#bs').textContent = band ? `Saved. Overall: band ${band}` : 'Saved.'; };
}
const selfCheck = (k, t) => `<details><summary>12 questions to ask yourself${t}</summary><p class="soft">A band 9 answer gets a yes to all of them.</p><ol>${GUIDE.checks[k].map(q => `<li>${esc(q)}</li>`).join('')}</ol></details>`;
async function result(id) {
  const r = results().find(x => x.id === id); if (!r) throw Error('no result'); const [skill, tid, part, type] = r.route.split('/');
  if (load('mock')?.ids?.includes(id) && !load('mock').finished) return page('Result hidden', '<p class="lead">You are in the middle of a full mock. Your score appears when you finish the last section.</p><p><a class="btn main" href="#/mock">Back to the mock</a></p>');
  if (skill === 'reading' || skill === 'listening') return exam(skill, tid, part, type, r, r.level || 0, r.title);
  if (skill === 'writing') {
    const tasks = writingTasks(tid), sets = tasks.map(t => ['t' + t.task, `Task ${t.task}`]);
    page(r.title, `<p class="lead num">${day(r.at)}, ${clock(r.secs)} used.${badge(r.level)}</p><section><h2>1. ${r.ai ? 'Your marking' : 'Get it marked'}</h2>${r.ai ? aiNote + tasks.filter(t => r.ai['t' + t.task]).map(t => `<h3 style="margin:1.5rem 0 .5rem">Task ${t.task}, about band ${Mark.overall(Object.values(bandsOf(r.ai['t' + t.task], 'writing')))}</h3>${aiReport(r.ai['t' + t.task], 'writing', t.task === 1)}`).join('') : aiKey() ? '<p>You get four bands, every correction and a rewritten paragraph in about a minute.</p>' : '<p><a href="#/marking">Set up automatic marking</a> once and every essay is marked here for free. Or copy your answer with marking instructions and send it to a teacher.</p>'}<div class="acts">${aiKey() ? `<button class="btn ${r.ai ? '' : 'main'}" id="ai">${r.ai ? 'Mark it again' : 'Mark it for me'}</button>` : ''}<button class="btn ${aiKey() || r.ai ? '' : 'main'}" id="copy">Copy for marking</button> <span id="cs" role="status" style="align-self:center"></span></div></section><section><h2>2. Save your bands</h2>${r.ai ? '<p class="soft">The bands below come from automatic marking. Change them if a teacher marks this answer.</p>' : ''}${tasks.map(t => selfCheck('writing' + t.task, tasks.length > 1 ? ` for Task ${t.task}` : '')).join('')}${critForm(r, sets)}</section>
    ${tasks.map((t, i) => `<section><h2>${i + 3}. Improve Task ${t.task}</h2><details><summary>The question</summary><p class="prompt">${esc(t.prompt)}</p>${t.chart ? chart(t.chart) : ''}</details><details open><summary>Your answer</summary><div class="essaytext">${esc(r.text[t.id] || 'Nothing written.')}</div>${r.text[t.id] ? essayReport(r.text[t.id], t, r.level) : ''}<div class="acts"><button class="btn" data-rw="${t.id}">Rewrite this answer</button></div></details>
    ${t.ideas?.length ? `<details><summary>${t.task === 1 ? 'A plan for this report' : 'Ideas you could use'}</summary><ul>${t.ideas.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}
    ${t.tip ? `<details><summary>How to approach this question</summary><p>${esc(t.tip.move)}</p>${t.tip.trap ? `<p><b>The trap:</b> ${esc(t.tip.trap)}</p>` : ''}<ul>${t.tip.check.map(c => `<li>${esc(c)}</li>`).join('')}</ul>${t.tip.watch.map(w => `<p><span class="bad">✗</span> ${esc(w.bad)}<br><span class="good">✓</span> ${esc(w.good)}<br><span class="soft">${esc(w.why)}</span></p>`).join('')}<p><b>Useful phrases:</b> ${t.tip.col.map(esc).join(', ')}</p></details>` : ''}
    ${t.models.map(m => `<details><summary>${m.band ? `Written for band ${m.band}: ${esc(m.label)}` : 'A strong sample answer'}</summary><div class="essaytext">${esc(m.text)}</div>${m.lifts.length ? `<p><b>What works</b></p><ul>${m.lifts.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${m.caps.length ? `<p><b>What holds it back</b></p><ul>${m.caps.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</details>`).join('')}</section>`).join('')}`, back('writing'));
    saveCrit(r, sets); aiButton(r, () => markEssay(r, tasks));
    $('#copy').onclick = () => copy(`Please mark this IELTS Academic Writing ${tasks.length > 1 ? 'test' : 'Task ' + tasks[0].task} accurately, as a real examiner would, using the public IELTS band descriptors updated in May 2023. Too high and too low are equally unhelpful. Choose the highest whole band whose positive features my answer fully shows, and use 5, 8 or 9 when they are earned. For each task give a band for Task ${tasks[0].task === 1 && tasks.length === 1 ? 'achievement' : 'achievement/response'}, Coherence and cohesion, Lexical resource, and Grammatical range and accuracy, with one quoted reason each. ${tasks.length > 1 ? 'Average the four bands for each task without rounding, count Task 2 twice, and round once to the nearest half band. ' : ''}Then list my mistakes with corrections, and rewrite my weakest paragraph at band 8 or above.\n\n` + tasks.map(t => `TASK ${t.task} QUESTION\n${t.prompt}\n${t.chart ? '\nCHART DATA\n' + JSON.stringify(t.chart) + '\n' : ''}\nMY ANSWER (${Mark.words(r.text[t.id] || '')} words)\n${r.text[t.id] || ''}`).join('\n\n---\n\n'), '#cs');
    $$('[data-rw]').forEach(b => { b.onclick = () => { const w = b.dataset.rw, t = DATA.writing.find(x => x.id === w), rt = 'writing/' + w, go = () => { save('draft:' + rt, { text: { [w]: r.text[w] || '' }, left: t.task === 1 ? 1200 : 2400, secs: 0, level: 0 }); location.hash = '#/' + rt; }; load('draft:' + rt) ? ask('Replace your unfinished answer?', '<p>You already have an unfinished answer to this question.</p>', 'Replace it', go) : go(); }; });
    return;
  }
  page(r.title, `<p class="lead num">${day(r.at)}, ${clock(r.secs)}.${badge(r.level)}</p>${r.talk ? `<section><h2>Fluency</h2>${talkHTML(r.talk)}</section>` : ''}<section><h2>${r.ai ? 'Your marking' : 'Get it marked'}</h2>${r.ai ? `${aiNote}<h3 style="margin:1.5rem 0 .5rem">About band ${Mark.overall(Object.values(bandsOf(r.ai.s, 'speaking')))}</h3>${aiReport(r.ai.s, 'speaking')}` : aiKey() ? '<p>You get four bands, a transcript of every answer, corrections and the words that were hard to understand.</p>' : '<p><a href="#/marking">Set up automatic marking</a> once and every recording is marked here for free.</p>'}<div class="acts">${aiKey() ? `<button class="btn ${r.ai ? '' : 'main'}" id="ai">${r.ai ? 'Mark it again' : 'Mark it for me'}</button>` : ''}<span id="cs" role="status" style="align-self:center"></span></div></section><section><h2>Your recordings</h2><div id="clips"><p class="soft">Loading…</p></div></section><section><h2>Score yourself</h2><p>Listen back once for each criterion. Official descriptors: <a href="https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail">IELTS scoring in detail</a>.</p>${selfCheck('speaking', '')}${critForm(r, [['s', 'Speaking']])}</section><p><a class="btn" href="#/${esc(r.route)}">Practise again</a></p>`, back('speaking')); saveCrit(r, [['s', 'Speaking']]);
  const c = await db('readonly', s => s.get(id)).catch(() => null), box = $('#clips'); if (!box) return; if (!c) { box.innerHTML = '<p class="soft">No recordings were saved for this one.</p>'; if ($('#ai')) { $('#ai').hidden = true; $('#cs').textContent = 'Marking needs a recording. Practise with your microphone on.'; } return; }
  aiButton(r, () => markSpeaking(c, r.talk));
  const urls = c.map(x => x.blob ? URL.createObjectURL(x.blob) : null); leave = () => urls.forEach(u => u && URL.revokeObjectURL(u));
  box.innerHTML = `<ul class="rows">${c.map((x, k) => `<li><div class="grow"><span class="soft">${esc(x.part)}</span><br>${esc(x.q)}${(a => a ? `<details><summary>What you said</summary><p>${esc(a.transcript)}</p><p><b>A stronger version:</b> ${esc(a.better)}</p></details>` : '')(r.ai?.s.answers?.find(a => a.n === k + 1))}</div>${urls[k] ? `<audio controls src="${urls[k]}"></audio><a href="${urls[k]}" download="speaking-${k + 1}.${/mp4/.test(x.blob.type) ? 'm4a' : 'webm'}">Save</a>` : '<span class="soft">Not recorded</span>'}</li>`).join('')}</ul>`;
}
async function copy(t, s) { try { await navigator.clipboard.writeText(t); } catch { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); } $(s).textContent = 'Copied.'; }

/* ---------- speaking ---------- */
const synth = window.speechSynthesis;
const voice = () => (synth ? synth.getVoices() : []).filter(v => /^en/i.test(v.lang)).map(v => [(v.localService ? 20 : 0) + (/GB/.test(v.lang) ? 4 : /AU|US/.test(v.lang) ? 2 : 0), v]).sort((a, b) => b[0] - a[0])[0]?.[1]; // local voices first: online ones can fail silently
let held; // some browsers lose the end event unless the utterance is referenced
const utter = t => new Promise(r => { const v = voice(); if (!v) return r(); const u = held = new SpeechSynthesisUtterance(t); u.voice = v; u.lang = v.lang; u.rate = .95; u.volume = load('volume', 1); const w = setTimeout(r, 5000 + t.length * 130); u.onend = u.onerror = () => { clearTimeout(w); r(); }; synth.speak(u); });
async function talkStats(blob) { // speaking time and long pauses, measured from loudness
  const c = new AudioContext(); try { const b = await c.decodeAudioData(await blob.arrayBuffer()), d = b.getChannelData(0), w = Math.round(b.sampleRate * .05), e = []; for (let i = 0; i + w <= d.length; i += w) { let s = 0; for (let k = i; k < i + w; k += 4) s += d[k] * d[k]; e.push(Math.sqrt(s / (w / 4))); }
    const th = Math.max(.006, [...e].sort((a, b) => a - b)[Math.floor(e.length * .95)] * .12), on = e.map(x => x > th), f = on.indexOf(true), l = on.lastIndexOf(true); if (f < 0) return { dur: b.duration, talk: 0, pauses: 0, longest: 0 }; let run = 0, p = 0, m = 0, talk = 0; for (let i = f; i <= l; i++) { if (on[i]) { if (run >= 20) p++; m = Math.max(m, run); run = 0; talk++; } else run++; } return { dur: b.duration, talk: talk * .05, pauses: p, longest: m * .05 }; } catch { return null; } finally { c.close(); }
}
const talkHTML = t => `<table class="res num"><thead><tr><th scope="col">Part</th><th scope="col">Recorded</th><th scope="col">Pauses over 1 second</th><th scope="col">Longest pause</th></tr></thead><tbody>${Object.entries(t).map(([k, x]) => `<tr><td>${esc(k)}</td><td>${clock(x.dur)}</td><td>${+x.pauses}</td><td>${(+x.longest).toFixed(1)} s</td></tr>`).join('')}</tbody></table><p class="soft" style="margin-top:.75rem">Measured from loudness, so background noise can hide pauses. Aim for fewer long pauses in the middle of a sentence. A short pause between ideas is normal, even at band 9.</p>`;
function speaking(ids) {
  const T = /^t\d/.test(ids) ? topicSteps(ids) : null, items = T ? [] : ids.split('+').map(i => DATA.p1.find(t => t.id === i) || DATA.p2.find(c => c.id === i)); if (items.some(x => !x) || (!T && /^t\d/.test(ids))) throw Error('no topic');
  const steps = [], isMock = items.length > 1, lv = isMock ? 0 : levelFor('speaking'), V = LEVELS[lv], PUSH = ['Why do you think that is?', 'Can you give me an example?', 'Would everyone agree with you?', 'Has that always been the case?', 'What might change that in the future?'];
  for (const x of items) if (x.qs) x.qs.slice(0, isMock ? 4 : 99).forEach(q => steps.push({ part: 'Part 1', topic: x.topic, q })); else { steps.push({ part: 'Part 2', topic: x.topic, card: x, q: x.prompt }); if (x.round) steps.push({ part: 'Part 2', topic: x.topic, q: x.round }); x.p3.forEach((q, i) => { steps.push({ part: 'Part 3', topic: x.topic, q }); if (lv === 2) steps.push({ part: 'Part 3', topic: x.topic, q: PUSH[i % PUSH.length], push: true }); }); }
  T?.steps.forEach((s, i) => { steps.push(s); if (lv === 2 && s.part === 'Part 3') steps.push({ part: 'Part 3', topic: s.topic, q: s.probe || PUSH[i % PUSH.length], push: true }); });
  const title = isMock ? 'Speaking mock' : 'Speaking: ' + (T || items[0]).topic; document.title = title + ' · IELTS practice'; let i = -1, stream, rec, tick, t0 = Date.now(), dead = false; const clips = [];
  const frame = h => { document.body.classList.add('exam-on'); app.innerHTML = `<div class="speak">${h}</div>`; }, guard = e => { if (clips.length) e.preventDefault(); };
  const stop = () => { clearInterval(tick); synth?.cancel(); if (rec?.state === 'recording') rec.stop(); stream?.getTracks().forEach(t => t.stop()); removeEventListener('beforeunload', guard); };
  page(title, `<p class="lead">${plural(steps.length, 'question')}. The examiner reads each one aloud, then records your answer.${badge(lv)}</p><div class="intro"><ul>${steps.some(s => s.card) ? `<li>Part 2 gives you ${V.prep} seconds to prepare and up to two minutes to speak.</li>` : ''}${voice() ? `<li>Questions are heard, not shown, as in the real test.${isMock ? '' : ' You can show one if you need it.'}</li>` : ''}${lv === 2 ? '<li>In Part 3 the examiner pushes back with a follow-up question.</li>' : ''}<li>Recordings are saved only in this browser. The newest 15 are kept.</li></ul>${aiKey() && steps.some(s => s.part === 'Part 3') ? '<label class="choice"><input type="checkbox" id="live3"><span>In Part 3, ask me follow-up questions about what I say. Each answer is sent to Google with your key.</span></label>' : ''}<div class="acts"><button class="btn main" id="go">Start with microphone</button><button class="btn" id="nomic">Start without recording</button></div><p id="err" role="alert" style="margin-top:1rem"></p></div>`, back('speaking'));
  leave = () => { dead = true; stop(); };
  let live3 = false; const begin = () => { live3 = !!$('#live3')?.checked; addEventListener('beforeunload', guard); t0 = Date.now(); next(); };
  $('#go').onclick = async () => { try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); if (dead) return stream.getTracks().forEach(t => t.stop()); begin(); } catch { $('#err').textContent = 'The microphone is blocked. Allow it in your browser’s address bar and try again, or start without recording.'; } }; $('#nomic').onclick = begin;
  const stopRec = () => new Promise(r => { if (rec?.state !== 'recording') return r(); rec.addEventListener('stop', r, { once: true }); rec.stop(); });
  const startRec = k => { if (!stream) return; const chunks = [], me = rec = new MediaRecorder(stream, { audioBitsPerSecond: 32000 }); me.ondataavailable = e => chunks.push(e.data); me.onstop = () => { clips[k] = new Blob(chunks, { type: me.mimeType }); }; me.start(); };
  const timer = (secs, up, end) => { clearInterval(tick); const s0 = Date.now(), f = () => { const e = (Date.now() - s0) / 1000; $('#ck').textContent = clock(up ? e : secs - e); if (secs && e >= secs) { clearInterval(tick); end(); } }; f(); tick = setInterval(f, 250); };
  async function next() {
    clearInterval(tick); synth?.cancel(); await stopRec(); if (dead) return; const was = steps[i];
    if (live3 && was?.part === 'Part 3' && !was.push && clips[i]) { const ready = steps[i + 1]?.push; frame('<h1 class="qtext">The examiner is thinking…</h1>'); const q = await followUp(was.q, clips[i]).catch(() => ''); if (dead) return; if (q) ready ? steps[i + 1].q = q : steps.splice(i + 1, 0, { part: 'Part 3', topic: was.topic, q, push: true }); }
    const k = ++i; if (k >= steps.length) return finish(); const s = steps[k], hide = !s.card && voice(), end = k === steps.length - 1 ? 'Finish' : 'Next question';
    frame(`<p class="soft num">${s.part}: ${esc(s.topic)}. Question ${k + 1} of ${steps.length}</p>${s.card ? `<div class="box"><p><b>${esc(s.card.prompt)}</b></p><p>You should say:</p><ul>${s.card.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul><p>${esc(s.card.closing)}</p></div><label for="notes">Your notes</label><textarea id="notes" rows="4"></textarea>` : hide ? `<h1 class="qtext" id="qt">Listen to the question.</h1><p class="links"><button class="link" id="rep">Repeat the question</button>${isMock ? '' : '<button class="link" id="shq">Show the question</button>'}</p>` : `<h1 class="qtext">${esc(s.q)}</h1>`}<p class="clock num" id="ck">0:00</p><p id="ph" role="status">Listen…</p><div class="acts"><button class="btn main" id="nx">Skip reading</button><a class="btn" href="#/speaking">Leave</a></div>`);
    if ($('#rep')) $('#rep').onclick = () => { synth?.cancel(); utter(s.q); }; if ($('#shq')) $('#shq').onclick = e => { $('#qt').textContent = s.q; e.target.remove(); };
    const talk = () => { if (dead || i !== k) return; $('#ph').textContent = (stream ? 'Recording. ' : '') + (s.card ? 'Speak for up to two minutes.' : s.part === 'Part 3' ? 'Practice target: 30 to 60 seconds.' : s.part === 'Part 2' ? 'One or two sentences are enough.' : 'Practice target: 15 to 30 seconds.'); $('#nx').textContent = end; $('#nx').onclick = next; startRec(k); if (s.card) timer(120, false, () => utter('Thank you.').then(() => { if (i === k) next(); })); else timer(0, true); };
    $('#nx').onclick = () => synth?.cancel(); await utter(s.card ? 'Now, I’m going to give you a topic. You have a short time to prepare, then you should speak for one to two minutes.' : s.q); if (dead || i !== k) return;
    if (s.card) { $('#ph').textContent = 'Preparation time. Make notes.'; $('#nx').textContent = 'Start speaking now'; $('#nx').onclick = () => { clearInterval(tick); talk(); }; $('#notes').focus(); timer(V.prep, false, talk); } else talk();
  }
  async function finish() {
    frame('<h1>Saving your recordings…</h1>'); stop(); const talk = {}; for (const p of ['Part 1', 'Part 2', 'Part 3']) for (const [k, s] of steps.entries()) if (s.part === p && clips[k]) { const x = await talkStats(clips[k]); if (x) { const o = talk[p] ??= { dur: 0, talk: 0, pauses: 0, longest: 0 }; o.dur += x.dur; o.talk += x.talk; o.pauses += x.pauses; o.longest = Math.max(o.longest, x.longest); } }
    const id = addResult({ route: 'speaking/' + ids, skill: 'speaking', title, level: lv, secs: (Date.now() - t0) / 1000, talk: Object.keys(talk).length ? talk : null });
    if (clips.some(Boolean)) try { await db('readwrite', s => s.put(steps.map((x, k) => ({ part: x.part, q: x.q, blob: clips[k] || null })), id)); const ks = await db('readonly', s => s.getAllKeys()); if (ks.length > 15) await db('readwrite', s => { ks.slice(0, -15).forEach(k => s.delete(k)); return s.count(); }); } catch { toast('The recordings could not be saved in this browser.'); }
    leave = null; if (!dead) location.hash = '#/result/' + id;
  }
}

/* ---------- charts (static on purpose, like the exam; exact figures sit in a table below) ---------- */
const HUE = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const wrap = (s, n) => String(s).split(' ').reduce((a, w) => { const l = a[a.length - 1]; if (l && (l + ' ' + w).length <= n) a[a.length - 1] = l + ' ' + w; else a.push(w); return a; }, []);
const txt = (x, y, s, o = '') => `<text x="${x}" y="${y}" ${o}>${esc(s)}</text>`;
const multi = (x, y, s, n, o = '', lh = 13) => wrap(s, n).map((l, i) => txt(x, y + i * lh, l, o)).join('');
const legend = names => `<ul class="legend">${names.map((n, i) => `<li><i style="background:${HUE[i]}"></i>${esc(n)}</li>`).join('')}</ul>`;
const dataTable = (head, rows) => `<div class="scroll lay"><table class="num"><thead><tr>${head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
function chart(c) {
  if (c.kind === 'image') return `<figure><figcaption>${esc(c.title)}</figcaption><img class="pic" src="${c.src}" alt="${esc(c.alt)}"></figure>`;
  if (c.panels) return c.panels.map(chart).join('') + (c.notes ? `<p class="soft">${esc(c.notes)}</p>` : '');
  const draw = { bar: bars, grouped_bar: bars, stacked_bar: bars, line, pie, process, map: maps, table: c => dataTable(c.rows[0], c.rows.slice(1)) }[c.kind];
  return `<figure><figcaption>${esc(c.title)}</figcaption>${draw(c)}${c.notes ? `<p class="soft">${esc(c.notes)}</p>` : ''}${c.series ? `<details><summary>Exact figures</summary>${dataTable([c.x_axis.label, ...c.series.map(s => s.name)], c.x_axis.categories.map((k, i) => [k, ...c.series.map(s => s.values[i])]))}</details>` : ''}</figure>`;
}
const G = { W: 640, H: 390, l: 52, r: 14, t: 26, b: 74 };
function axes(c) {
  const max = c.y_axis.max, min = c.y_axis.min || 0, raw = (max - min) / 5, m = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(k => k * m).find(s => s >= raw - 1e-9), y = v => G.H - G.b - (v - min) / (max - min) * (G.H - G.b - G.t); let g = '';
  for (let v = min; v <= max + 1e-9; v += step) g += `<line x1="${G.l}" x2="${G.W - G.r}" y1="${y(v)}" y2="${y(v)}" stroke="${v === min ? '#777' : '#ddd'}"/>` + txt(G.l - 7, y(v) + 4, +v.toFixed(2), 'text-anchor="end"');
  return { y, g: g + txt(4, 13, c.y_axis.label) };
}
const svg = (c, body, h = G.H) => `<svg class="chart" viewBox="0 0 ${G.W} ${h}" role="img" aria-label="${esc(c.title)}" font-size="12" fill="#333" font-family="Segoe UI,system-ui,sans-serif">${body}</svg>`;
function bars(c) {
  const { y, g } = axes(c), n = c.x_axis.categories.length, slot = (G.W - G.l - G.r) / n, S = c.series, stack = c.kind === 'stacked_bar', bw = Math.min(56, slot * .72 / (stack ? 1 : S.length)), base = y(c.y_axis.min || 0); let b = g;
  c.x_axis.categories.forEach((k, i) => { const cx = G.l + slot * (i + .5); let acc = 0;
    S.forEach((s, j) => { const v = s.values[i], x = stack ? cx - bw / 2 : cx - bw * S.length / 2 + j * bw, top = y(stack ? acc + v : v), h = (stack ? y(acc) : base) - top; acc += v;
      b += `<rect x="${x + 1}" y="${top + (stack ? 1 : 0)}" width="${bw - 2}" height="${Math.max(1, h - (stack ? 2 : 0))}" rx="${stack ? 0 : 2}" fill="${HUE[j]}"/>` + (stack ? (h > 14 ? txt(cx, top + h / 2 + 4, v, `text-anchor="middle" fill="${j === 3 ? '#0b0b0b' : '#fff'}" font-weight="600"`) : '') : txt(x + bw / 2, top - 5, v, 'text-anchor="middle" font-size="11"')); });
    b += multi(cx, G.H - G.b + 17, k, Math.floor(slot / 6.2), 'text-anchor="middle"'); });
  return svg(c, b) + (S.length > 1 ? legend(S.map(s => s.name)) : '');
}
function line(c) {
  const { y, g } = axes(c), K = c.x_axis.categories, x = i => G.l + 20 + (G.W - G.l - G.r - 40) * i / (K.length - 1);
  return svg(c, g + K.map((k, i) => txt(x(i), G.H - G.b + 18, k, 'text-anchor="middle"')).join('') + txt(G.W / 2, G.H - G.b + 40, c.x_axis.label, 'text-anchor="middle"') + c.series.map((s, j) => `<polyline points="${s.values.map((v, i) => x(i) + ',' + y(v)).join(' ')}" fill="none" stroke="${HUE[j]}" stroke-width="2.5" stroke-linejoin="round"${j ? ` stroke-dasharray="${['', '7 4', '2 4', '10 4 2 4'][j] || ''}"` : ''}/>` + s.values.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${HUE[j]}" stroke="#fff" stroke-width="2"/>`).join('')).join(''), G.H - 24) + legend(c.series.map(s => s.name));
}
function pie(c) {
  const one = s => { const sum = s.values.reduce((a, b) => a + b, 0); let a = -Math.PI / 2; return `<div>${c.series.length > 1 ? `<p style="text-align:center;margin:0"><b>${esc(s.name)}</b></p>` : ''}<svg class="chart" style="max-width:300px;margin:auto" viewBox="0 0 260 260" role="img" aria-label="${esc(c.title + ', ' + s.name)}" font-size="13" fill="#333">${s.values.map((v, i) => { const e = a + v / sum * 2 * Math.PI, m = (a + e) / 2, p = (t, r) => (130 + r * Math.cos(t)).toFixed(1) + ' ' + (130 + r * Math.sin(t)).toFixed(1), d = `M130 130L${p(a, 98)}A98 98 0 ${e - a > Math.PI ? 1 : 0} 1 ${p(e, 98)}Z`; a = e; const [tx, ty] = p(m, 114).split(' '); return `<path d="${d}" fill="${HUE[i]}" stroke="#fff" stroke-width="2"/>` + txt(tx, +ty + 4, v, 'text-anchor="middle" font-weight="600"'); }).join('')}</svg></div>`; };
  return `<p class="soft" style="margin:0">${esc(c.unit)}</p><div class="${c.series.length > 1 ? 'pies' : ''}">${c.series.map(one).join('')}</div>${legend(c.x_axis.categories)}`;
}
function process(c) {
  const at = id => c.steps.findIndex(s => s.id === id) + 1;
  return `<ol class="steps">${c.steps.map((s, i) => `<li><b>${i + 1}</b><br>${esc(s.label)}<br><span class="soft">${s.next.length ? '→ ' + s.next.map(at).join(' and ') : 'End'}</span></li>`).join('')}</ol>`;
}
function maps(c) {
  const F = { river: '#bcdcf5', road: '#d9d9d6', rect: '#f1e3cd', tree: '#cfe6c8', circle: '#e5d9f2' };
  return c.snapshots.map(s => `<p style="margin:.75rem 0 .25rem"><b>${esc(s.label)}</b></p>` + `<svg class="chart" viewBox="0 0 700 520" role="img" aria-label="${esc(s.label)}" font-size="12.5" fill="#222" font-family="Segoe UI,system-ui,sans-serif"><rect x=".5" y=".5" width="699" height="519" fill="#fcfcfa" stroke="#999"/>${s.features.map(f => { const x = f.x * 7, y = f.y * 5.2, w = f.w * 7, h = f.h * 5.2; return f.shape === 'circle' ? `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${F.circle}" stroke="#777"/>` : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${f.shape === 'tree' ? 14 : 2}" fill="${F[f.shape]}" stroke="#777"/>`; }).join('')}${s.features.map(f => { const x = f.x * 7, y = f.y * 5.2, w = f.w * 7, h = f.h * 5.2, tall = h > w * 2.2, n = Math.max(12, Math.floor(w / 6.4)), L = tall ? [f.label] : wrap(f.label, n), cx = f.shape === 'river' && w > 600 ? x + 70 : Math.min(700 - 45, Math.max(45, x + w / 2)), cy = y + h / 2 - (L.length - 1) * 7 + 4; return L.map((l, i) => txt(cx, cy + i * 14, l, `text-anchor="middle" paint-order="stroke" stroke="#fff" stroke-width="3" stroke-opacity=".8"${tall ? ` transform="rotate(-90 ${cx} ${cy})"` : ''}`)).join(''); }).join('')}</svg>`).join('');
}

look(); synth?.getVoices(); route();
