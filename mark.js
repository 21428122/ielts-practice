// Marking rules: exact spelling (British or American), word limits enforced, and differences in capitals, hyphens, number words, units, dates and clock times forgiven.
(function (root) {
  const NUM = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const SCALE = { hundred: 100, thousand: 1000, million: 1e6 };
  const clean = s => String(s ?? '').normalize('NFKC').toLowerCase()
    .replace(/[‘’′]/g, "'").replace(/[‐‑‒–—−]/g, '-')
    .replace(/(\d),(?=\d{3}(\D|$))/g, '$1')
    .replace(/(\d)([.:])(?=\d)/g, (m, d, c) => d + (c === '.' ? '\u0001' : '\u0002'))
    .replace(/[.,;:!?"“”()\[\]*_]/g, ' ').replace(/\u0001/g, '.').replace(/\u0002/g, ':')
    .replace(/\s+/g, ' ').trim();

  function value(run) { // "eighteen ninety two" -> 1892, "two hundred and five" -> 205
    if (run.some(w => SCALE[w])) {
      let total = 0, cur = 0;
      for (const w of run) {
        if (SCALE[w]) { cur = Math.max(cur, 1) * SCALE[w]; if (SCALE[w] >= 1000) { total += cur; cur = 0; } }
        else if (w !== 'and') cur += NUM[w];
      }
      return String(total + cur);
    }
    let out = '', prev = null;
    for (const w of run) {
      const v = NUM[w];
      if (prev >= 20 && v > 0 && v < 10) out = out.slice(0, -1) + v; else out += v;
      prev = v;
    }
    return out;
  }
  function digits(s) {
    s = s.replace(/(\d+(?:\.\d+)?) (hundred|thousand|million)\b/g, (_, n, k) => String(n * SCALE[k]));
    const out = []; let run = [];
    const flush = () => { if (run.length) { const and = run[run.length - 1] === 'and' && run.pop(); out.push(value(run)); if (and) out.push('and'); run = []; } };
    for (const w of s.split(' ')) {
      if (w in NUM || w in SCALE || (w === 'and' && run.some(x => SCALE[x]))) run.push(w); else { flush(); out.push(w); }
    }
    flush(); return out.join(' ');
  }
  // British and American spellings become one form, on both sides of the comparison.
  // ponytail: common families only; add a pair here if a key needs one. Pairs that are also different words (tyre/tire, cheque/check) stay out.
  const WORDS = { grey: 'gray', plough: 'plow', programme: 'program', programmes: 'programs', catalogue: 'catalog', dialogue: 'dialog', aluminium: 'aluminum', sceptical: 'skeptical', mould: 'mold', kerb: 'curb', ageing: 'aging', judgement: 'judgment', artefact: 'artifact', artefacts: 'artifacts', sulphur: 'sulfur', archaeology: 'archeology', manoeuvre: 'maneuver', jewellery: 'jewelry', cosy: 'cozy', yoghurt: 'yogurt', towards: 'toward', fulfil: 'fulfill', enrol: 'enroll', enrolment: 'enrollment', centred: 'centered' };
  const spell = s => s.replace(/[a-z]+/g, w => WORDS[w] || w)
    .replace(/\b(col|fav|flav|harb|lab|neighb|behavi|hon|hum|rum|vap|od|arm|endeav|sav)our/g, '$1or')
    .replace(/\b(cent|theat|fib|lit|(?:kilo|centi|milli)?met|calib)re(s?)\b/g, '$1er$2')
    .replace(/\b(licen|defen|offen)ce(s|d)?\b/g, '$1se$2').replace(/\bpractis/g, 'practic').replace(/\b(anal|paral)yz/g, '$1ys')
    .replace(/\b(?!exerci|surpri|enterpri|adverti|franchi|compri|compromi|supervi|televi|revi|experti|promi|premi|preci|improvi|disgui)([a-z]{3,})iz(e|es|ed|er|ers|ing|ation|ations)\b/g, '$1is$2')
    .replace(/\b(trave|labe|mode|cance|fue|tunne|channe|signa|leve|counse|equa)ll(ed|ing|er|ers|or|ors)\b/g, '$1l$2');
  const UNITS = [['kg', 'kilos?|kilogram(?:me)?s?'], ['km', 'kilometers?'], ['cm', 'centimeters?'], ['mm', 'millimeters?'], ['m', 'meters?'], ['g', 'gram(?:me)?s?'], ['l', 'liters?'], ['min', 'mins|minutes?'], ['hr', 'hrs|hours?']].map(([u, w]) => [new RegExp(`(\\d) ?(?:${u}|${w})\\b`, 'g'), '$1 ' + u]);
  const MON = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?', DM = new RegExp(`\\b(?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?: of)? (${MON})\\b`), MD = new RegExp(`\\b(${MON}) (?:the )?(\\d{1,2})(?:st|nd|rd|th)?(?![\\d.:])\\b`);
  const norm = s => UNITS.reduce((t, [a, b]) => t.replace(a, b), spell(digits(clean(s).replace(/[-‐‑‒–—−]/g, ' ').replace(/\s+/g, ' ').trim())
    .replace(/(\d)\s*%/g, '$1 percent').replace(/per cent/g, 'percent')
    .replace(/£\s*([\d.]+)/g, '$1 pounds').replace(/\$\s*([\d.]+)/g, '$1 dollars').replace(/€\s*([\d.]+)/g, '$1 euros')))
    .replace(DM, (_, d, m) => d + ' ' + m.slice(0, 3)).replace(MD, (_, m, d) => d + ' ' + m.slice(0, 3));
  const ART = /^(a|an|the) /, HALFDAY = /(\d|\s)\s*(?:a ?m|p ?m|o'clock)$/;
  function time(s) { // "9.30", "21:30", "nine thirty", "half past nine", "quarter to ten" -> "9:30"; null if it is not a clock time
    const t = clean(s).replace(HALFDAY, '$1').trim(), d = digits(t.replace(/-/g, ' ')), out = (h, m) => h < 25 && m < 60 ? ((+h + 11) % 12 + 1) + ':' + String(m).padStart(2, '0') : null; let x;
    if ((x = d.match(/^(\d{1,2})[.: ](\d{2})$/)) || (!/\d/.test(t) && (x = d.match(/^(\d{1,2})(\d{2})$/)))) return out(x[1], x[2]);
    if (x = d.match(/^(half|a quarter|quarter|\d{1,2})(?: minutes)?( past| to)? (\d{1,2})$/)) { const m = x[1] === 'half' ? 30 : /quarter/.test(x[1]) ? 15 : +x[1]; if (!x[2] && m !== 30) return null; return x[2] === ' to' ? out((+x[3] + 11) % 12 || 12, 60 - m) : out(x[3], m); }
    return null;
  }
  const code = s => /^[a-z]{0,4} ?\d[\d ]+[a-z]?$/.test(s) ? s.replace(/ /g, '') : s; // booking codes and phone numbers: spaces do not matter

  function withinLimit(raw, limit) { // limit = [maxWords, numberAllowed]
    if (!limit) return true;
    const toks = clean(raw).split(' ').filter(Boolean);
    if (!limit[1]) return toks.length <= limit[0];
    let words = 0, nums = 0, was = false;
    for (const [i, t] of toks.entries()) {
      if (t === 'and' && was && toks[i + 1] in NUM) continue; // "three hundred and ten" is one number
      const isNum = /^[£$€]?\d/.test(t) || t.split('-').every(x => x in NUM || x in SCALE);
      if (isNum) { if (!was) nums++; } else words++;
      was = isNum;
    }
    return words + Math.max(0, nums - 1) <= limit[0];
  }
  const half12 = s => { const t = clean(s), h = t.match(/[\d\s]([ap]) ?m$/); return h ? h[1] : /^(?:1[3-9]|2[0-4])[.:]\d\d/.test(t) ? 'p' : ''; }; // "a", "p" or unknown
  function mark(given, accepted, limit, article) { // article: "a", "an" or "the" is already printed before the gap, so it must not be repeated
    if (!String(given ?? '').trim()) return false;
    const at = time(given), hd = accepted.map(half12).find(Boolean), gd = half12(given); if (at && hd && gd && hd !== gd) return false; const when = at && accepted.some(k => /^\d{1,2}[.:]\d{2}/.test(k.trim()) && time(k) === at);
    if (!withinLimit(when ? clean(given).replace(HALFDAY, '$1').trim() : given, limit)) return false; if (when) return true;
    const keys = accepted.map(norm); let g = norm(given);
    if (!keys.some(k => ART.test(k))) { if (article && ART.test(g)) return false; g = g.replace(ART, ''); }
    return keys.some(k => k === g || code(k) === code(g));
  }
  const T = {
    reading: [[39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [0, 2]],
    listening: [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [0, 2]]
  };
  const band = (skill, raw) => T[skill].find(r => raw >= r[0])[1];
  const words = s => (s.trim().match(/\S+/g) || []).length;
  // Task 2 counts double, as in the real test.
  const half = x => Math.floor(x * 2 + .5) / 2;
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const overall = bands => half(mean(bands));
  const writingBand = (t1, t2) => half(t1 && t2 ? (t1 + 2 * t2) / 3 : t1 || t2 || 0); // give it unrounded task averages, so the score is rounded only once
  // Move difficulty up or down one step from the last two scores at the current level. share = 0..1
  function nextLevel(history) { // [{ level, share }], newest first
    if (!history.length) return 0;
    const cur = history[0].level || 0, same = history.slice(0, 2).filter(h => (h.level || 0) === cur);
    if (same.length < 2) return cur && history[0].share < .6 ? cur - 1 : cur; // one bad result after stepping up is enough to step back
    const m = mean(same.map(h => h.share));
    return m >= .85 ? Math.min(2, cur + 1) : m < .6 ? Math.max(0, cur - 1) : cur;
  }
  const STOP = new Set('the a an and or but of to in on at for with by from as is are was were be been being it its this that these those they them their there he she we you i his her our your not no do does did have has had will would can could should may might must than then so if when which who whom what how all any some more most many much such also very only other into over about between because while'.split(' '));
  const LINK = /\b(however|therefore|moreover|furthermore|in addition|for example|for instance|as a result|consequently|nevertheless|on the other hand|in contrast|by contrast|whereas|although|while|overall|in conclusion|to conclude|to begin with|firstly|secondly|thirdly|lastly|finally|similarly|meanwhile)\b/gi;
  const OPENER = /^(first(ly)?|second(ly)?|third(ly)?|finally|lastly|also|so|yet|moreover|furthermore|besides|additionally|in addition|however|therefore)\b/i;
  const LOOSE = /\b(a lot of|lots of|kids|stuff|things|gonna|wanna|really|okay|ok|big|nowadays|good|bad|get|got)\b/gi;
  const SET = /\bin (?:this|today['’]s) (?:modern|fast|hectic|competitive)[\w -]{0,20}(?:era|world|age|times?)\b|\b(?:plays?|played|playing) an? (?:vital|crucial|pivotal|important|significant|key) roles?\b|\b(?:every|each) coin has two sides\b|\bdouble[- ]edged sword\b|\bundeniable fact\b|\bwell[- ]known fact\b|\ba plethora of\b|\belucidate\b|\bin a nutshell\b|\bburning (?:issue|topic)\b|\bfirst and foremost\b|\bheated debate\b|\bneedless to say\b|\bpros and cons\b/gi;
  const SLIPS = [ // [pattern, lesson, what to do]: only forms that are almost never right in an essay
    [/\b(?:am|is|are|was|were) (?:agree|disagree|belongs?|depends?|believe|think|want|need)\b/gi, 'be_present', 'use one verb, not “am” or “are” plus another'], [/\b(?:can|could|cannot|can['’]t|will can) able to\b/gi, 'modal_ability', 'use “can” or “is able to”'],
    [/\b(?:did|does|do)(?:n['’]t| not) (?:went|knew|came|had|saw|got|took|gave|made|has|goes|knows|comes)\b/gi, 'past_aux_did', 'use the plain verb after “did not” or “does not”'], [/\b(?:am|is|are|was|were) (?:having(?! (?:an? )?(?:\w+ )?(?:effects?|impacts?|influence|difficult(?:y|ies)|problems?|trouble|lunch|dinner|breakfast|meals?|part(?:y|ies)|baby|to)\b)|knowing|preferring|belonging|understanding|wanting|needing)\b/gi, 'ind_having', 'facts take the simple form: has, knows, prefers'],
    [/\b(?:informations|advices|feedbacks|researches|equipments|furnitures|knowledges|staffs|homeworks|luggages|childrens|garbages|childs)\b/gi, 'ind_nouns', 'these words have no plural with -s'], [/\bone of (?:the|my|our|their) (?:most |best |main |biggest |major )*(?:friend|reason|problem|way|city|country|factor|advantage|benefit|cause|example|person|thing)\b(?!['’]s| (?!(?:is|was|has)\b)\w+s\b)/gi, 'ind_nouns', '“one of the” needs a plural noun'],
    [/\bmore (?:better|worse|easier|cheaper|faster|higher|lower|bigger|smaller|stronger|healthier|safer)\b/gi, 'comparatives', 'use “more” or “-er”, not both'], [/\b(?:should|must|can|could|would) to\b/gi, 'modal_grammar', 'no “to” after these verbs'], [/\b(?:will|would|should|can|could|must|may|might) (?:gives|helps|makes|goes|takes|leads|gets|has|becomes|improves|increases|reduces|affects|provides)\b/gi, 'modal_grammar', 'use the plain verb after will, can or should'],
    [/(?:\bof (?:\w+ )?)?\b(?:(?:they|we) (?:says|thinks|believes|wants|goes|needs|feels|knows|gets|makes|is|was|has)|(?:people|children|students|parents|governments) (?:says|thinks|believes|wants|goes|feels|knows))\b/gi, 'sv_agreement_core', 'check that the verb matches: people say, they are'], [/\bdiscuss(?:ed|es|ing)? about\b|\bcomprises? of\b|\bemphasi[sz]e on\b/gi, 'ind_prep', 'no preposition after this verb'],
    [/\b(?:since|from) (?:the last |last |past )?(?:\d+|two|three|four|five|six|seven|eight|nine|ten|many|several|few) years\b(?! (?:to|ago|old|of|in))/gi, 'pp_for_since', 'use “for” with a length of time'], [/\baccording to me\b/gi, 'ind_essay', 'write “in my opinion”'], [/\b(?:do the needful|kindly|as per|time ?pass|by this way|upto some extent|up to some extent|fastly|very less)\b/gi, 'ind_words', 'see the standard form'],
    [/\blakhs?\b|\bcrores?\b/gi, 'ind_words', 'write the number in words used everywhere: one lakh is a hundred thousand, one crore is ten million'], [/\bneed of the hour\b|\bprepone\w*|\bpassed out (?:from|of) (?:college|school|university)\b/gi, 'ind_words', 'an Indian English phrase'], [/\bnow a days\b/gi, 'ind_essay', 'write “today” or “now”']];
  const tally = a => Object.entries(a.reduce((o, w) => (o[w = w.toLowerCase()] = (o[w] || 0) + 1, o), {})).sort((x, y) => y[1] - x[1]);
  function essay(text, prompt = '', chart) {
    const toks = text.toLowerCase().match(/[a-z][a-z'’-]*/g) || [], sents = text.replace(/\s+/g, ' ').replace(/([.!?])\s+(?=[A-Z"“])/g, '$1\n').split('\n').filter(x => words(x) > 1), flat = s => ' ' + (s.toLowerCase().match(/[a-z']+/g) || []).join(' ') + ' ', ptoks = flat(prompt + ' ' + (chart ? JSON.stringify({ ...chart, src: '' }) : ''));
    const copied = [], copy = (src, k) => { for (let i = 0; i + k <= toks.length; i++) { let n = k; if (!src.includes(' ' + toks.slice(i, i + n).join(' ') + ' ')) continue; while (i + n < toks.length && src.includes(' ' + toks.slice(i, i + n + 1).join(' ') + ' ')) n++; copied.push(toks.slice(i, i + n).join(' ')); i += n - 1; } }; copy(flat(prompt), chart ? 9 : 6); if (chart?.steps) copy(flat(chart.steps.map(s => s.label).join(' # ')), 6); // a report has to reuse a few words of its question
    return { words: words(text), paras: text.split(/\n\s*\n|\n/).filter(x => x.trim()).length, sents: sents.length, avg: sents.length ? Math.round(mean(sents.map(words))) : 0,
      long: sents.filter(x => words(x) > 40), repeats: tally(toks.filter(w => w.length > 3 && !STOP.has(w) && !ptoks.includes(' ' + w.replace(/s$/, '')))).filter(x => x[1] >= 5).slice(0, 8), links: tally(text.match(LINK) || []), openers: Math.max(0, ...text.split(/\n+/).map(p => p.replace(/([.!?])\s+/g, '$1\n').split('\n').filter(x => OPENER.test(x.trim())).length)), // most sentences in one paragraph that open with a linking word
      loose: tally(text.match(LOOSE) || []), set: [...new Set((text.match(SET) || []).map(x => x.toLowerCase()))], thin: text.split(/\n+/).filter(x => x.trim()).slice(1, -1).filter(x => (x.match(/[.!?](?=\s|$)/g) || []).length < 2).length,
      short: [...new Set(text.match(/\b\w+(?:n['’]t|['’](?:re|ve|ll|m|d))\b/gi) || [])], copied, slips: SLIPS.flatMap(([re, go, tip]) => { const m = [...new Set((text.match(re) || []).map(x => x.toLowerCase()))].filter(x => !x.startsWith('of ') && !ptoks.includes(' ' + x + ' ')); return m.length ? [{ m, go, tip }] : []; }) };
  }
  // Words in an essay that the site has never used. Names in capitals are skipped, and a known word may take a common ending.
  const wordset = texts => new Set(texts.flatMap(s => s.toLowerCase().replace(/’/g, "'").match(/[a-z']+/g) || []).map(w => w.replace(/'s?$/, '')));
  function odd(text, known) {
    const twice = b => /^(?:[^aeiou]|qu)*[aeiou][^aeiouwxy]$/.test(b) || /^(?:begin|occur|prefer|refer|confer|infer|transfer|commit|admit|permit|submit|omit|regret|control|patrol|forget|upset|equip|deter|expel|compel|propel|rebel|excel)$/.test(b), changes = (b, e) => e !== 'ing' && /[^aeiou]y$/.test(b) || /^(?:ed|ing|er)$/.test(e) && (/[^eoy]e$/.test(b) || twice(b)) || e === 's' && /(?:s|x|z|ch|sh)$/.test(b) || e === 'es' && !/(?:s|x|z|ch|sh|o)$/.test(b) || /^[dr]$/.test(e) && !b.endsWith('e') || e === 'ally' && !b.endsWith('ic') || e === 'ly' && /[^aeiou]le$|[^l]ic$|^(?:un)?true$|^due$|^whole$/.test(b); // the spelling has to change before this ending: citys, begining, makeing
    const ok = w => known.has(w) || ['s', 'es', 'd', 'ed', 'ing', 'ly', 'ally', 'er', 'r'].some(e => { if (!w.endsWith(e) || w.length - e.length < 3) return false; const b = w.slice(0, -e.length); return known.has(b) && !changes(b, e) || known.has(b + 'e') && !b.endsWith('e') && /^(?:es|ed|ing|er)$/.test(e) || b.endsWith('i') && /^(?:es|ed|er|ly)$/.test(e) && known.has(b.slice(0, -1) + 'y') || b.at(-1) === b.at(-2) && /^(?:ed|ing|er)$/.test(e) && known.has(b.slice(0, -1)); });
    return [...new Set([...text.replace(/’/g, "'").matchAll(/(^|[.!?]\s+|\n\s*)?([A-Za-z][A-Za-z']*[A-Za-z])/g)].filter(m => m[2].length > 3 && (m[1] !== undefined || m[2][0] === m[2][0].toLowerCase()) && !m[2].includes("'")).map(m => m[2].toLowerCase()))].filter(w => !ok(w));
  }
  // The right word with one or two wrong letters: one letter up to six letters long, two in a longer answer.
  function near(given, accepted) {
    const g = norm(given), dist = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let k = 1; k <= b.length; k++) c[k] = Math.min(p[k] + 1, c[k - 1] + 1, p[k - 1] + (a[i - 1] !== b[k - 1])); p = c; } return p[b.length]; };
    return /^[a-z' -]{4,}$/.test(g) && accepted.map(norm).some(a => /^[a-z' -]{4,}$/.test(a) && a !== g && dist(g, a) <= (a.length > 6 ? 2 : 1));
  }
  // Word-by-word comparison for dictation (longest common subsequence).
  function dictation(given, target) {
    const w = s => digits(clean(s).replace(/[-‐‑‒–—−]/g, ' ').replace(/\s+/g, ' ').trim()).replace(/(^|[^\w'])((?:[a-z] ){2,}[a-z])\b/g, (m, a, b) => a + b.replace(/ /g, '')).split(' ').filter(Boolean).map(t => /^\d$/.test(t) ? 'zero one two three four five six seven eight nine'.split(' ')[t] : t), same = (x, y) => x === y || x.replace(/'/g, '') === y.replace(/'/g, ''), a = w(given), b = w(target), m = a.length, n = b.length, L = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--) for (let k = n - 1; k >= 0; k--) L[i][k] = same(a[i], b[k]) ? 1 + L[i + 1][k + 1] : Math.max(L[i + 1][k], L[i][k + 1]);
    const out = []; let i = 0, k = 0; while (k < n) { if (i < m && same(a[i], b[k])) { out.push([b[k], true]); i++; k++; } else if (i < m && L[i + 1][k] >= L[i][k + 1]) i++; else { out.push([b[k], false]); k++; } }
    return { out, right: L[0][0], total: n };
  }
  const api = { mark, withinLimit, norm, band, words, mean, overall, writingBand, nextLevel, essay, dictation, odd, wordset, near };
  if (typeof module !== 'undefined') module.exports = api; else root.Mark = api;
})(globalThis);
