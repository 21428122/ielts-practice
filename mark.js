// Marking rules: exact spelling, word limits enforced, case/hyphen/number-word differences forgiven.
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
    const out = []; let run = [];
    const flush = () => { if (run.length) { const and = run[run.length - 1] === 'and' && run.pop(); out.push(value(run)); if (and) out.push('and'); run = []; } };
    for (const w of s.split(' ')) {
      if (w in NUM || w in SCALE || (w === 'and' && run.some(x => SCALE[x]))) run.push(w); else { flush(); out.push(w); }
    }
    flush(); return out.join(' ');
  }
  const norm = s => digits(clean(s).replace(/-/g, ' ').replace(/\s+/g, ' ').trim())
    .replace(/(\d)\s*%/g, '$1 percent').replace(/per cent/g, 'percent')
    .replace(/£\s*([\d.]+)/g, '$1 pounds').replace(/\$\s*([\d.]+)/g, '$1 dollars').replace(/€\s*([\d.]+)/g, '$1 euros');
  const ART = /^(a|an|the) /;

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
  function mark(given, accepted, limit) {
    if (!String(given ?? '').trim() || !withinLimit(given, limit)) return false;
    const keys = accepted.map(norm); let g = norm(given);
    if (!keys.some(k => ART.test(k))) g = g.replace(ART, '');
    return keys.includes(g);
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
  const writingBand = (t1, t2) => t1 && t2 ? half((t1 + 2 * t2) / 3) : t1 || t2;
  // Move difficulty up or down one step from the last two scores at the current level. share = 0..1
  function nextLevel(history) { // [{ level, share }], newest first
    if (!history.length) return 0;
    const cur = history[0].level || 0, same = history.slice(0, 2).filter(h => (h.level || 0) === cur);
    if (same.length < 2) return cur;
    const m = mean(same.map(h => h.share));
    return m >= .85 ? Math.min(2, cur + 1) : m < .6 ? Math.max(0, cur - 1) : cur;
  }
  const STOP = new Set('the a an and or but of to in on at for with by from as is are was were be been being it its this that these those they them their there he she we you i his her our your not no do does did have has had will would can could should may might must than then so if when which who whom what how all any some more most many much such also very only other into over about between because while'.split(' '));
  const LINK = /\b(however|therefore|moreover|furthermore|in addition|for example|for instance|as a result|consequently|nevertheless|on the other hand|in contrast|by contrast|whereas|although|while|overall|in conclusion|firstly|secondly|finally|similarly|meanwhile)\b/gi;
  const LOOSE = /\b(a lot of|lots of|kids|stuff|things|gonna|wanna|really|okay|ok|big|nowadays|good|bad|get|got)\b/gi;
  const tally = a => Object.entries(a.reduce((o, w) => (o[w = w.toLowerCase()] = (o[w] || 0) + 1, o), {})).sort((x, y) => y[1] - x[1]);
  function essay(text, prompt = '') {
    const toks = text.toLowerCase().match(/[a-z][a-z'’-]*/g) || [], sents = text.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=[A-Z"“])/).filter(x => words(x) > 1), ptoks = ' ' + (prompt.toLowerCase().match(/[a-z']+/g) || []).join(' ') + ' ';
    const copied = []; for (let i = 0; i + 6 <= toks.length; i++) { let n = 6; if (!ptoks.includes(' ' + toks.slice(i, i + n).join(' ') + ' ')) continue; while (i + n < toks.length && ptoks.includes(' ' + toks.slice(i, i + n + 1).join(' ') + ' ')) n++; copied.push(toks.slice(i, i + n).join(' ')); i += n - 1; }
    return { words: words(text), paras: text.split(/\n\s*\n|\n/).filter(x => x.trim()).length, sents: sents.length, avg: sents.length ? Math.round(mean(sents.map(words))) : 0,
      long: sents.filter(x => words(x) > 40), repeats: tally(toks.filter(w => w.length > 3 && !STOP.has(w))).filter(x => x[1] >= 5).slice(0, 8), links: tally(text.match(LINK) || []), loose: tally(text.match(LOOSE) || []),
      short: [...new Set(text.match(/\b\w+(?:n['’]t|['’](?:re|ve|ll|m|d))\b/gi) || [])], copied };
  }
  // Word-by-word comparison for dictation (longest common subsequence).
  function dictation(given, target) {
    const w = s => clean(s.replace(/-/g, ' ')).split(' ').filter(Boolean), a = w(given), b = w(target), m = a.length, n = b.length, L = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--) for (let k = n - 1; k >= 0; k--) L[i][k] = a[i] === b[k] ? 1 + L[i + 1][k + 1] : Math.max(L[i + 1][k], L[i][k + 1]);
    const out = []; let i = 0, k = 0; while (k < n) { if (i < m && a[i] === b[k]) { out.push([b[k], true]); i++; k++; } else if (i < m && L[i + 1][k] >= L[i][k + 1]) i++; else { out.push([b[k], false]); k++; } }
    return { out, right: L[0][0], total: n };
  }
  const api = { mark, withinLimit, norm, band, words, overall, writingBand, nextLevel, essay, dictation };
  if (typeof module !== 'undefined') module.exports = api; else root.Mark = api;
})(globalThis);
