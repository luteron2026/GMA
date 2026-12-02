// Keeps chat (and player names) clean: bad words are swapped for ****.
//
// It sees through the usual tricks: CAPS, repeated letters (fuuuck), look-alike numbers and
// symbols (sh1t, @ss, $hit), accents, and words spelled out with spaces or dots (f u c k).
// Short words that hide inside ordinary ones ("ass" in "class", "spic" in "spice") only
// count as whole words, so normal chat isn't mangled.
//
// The lists are ROT13-encoded so this file doesn't read like a wall of swearing; decode
// with rot13() below to read or change them.

const rot13 = (s) => s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97));

// Bad anywhere inside a word ("fucking", "bullshit")
const ANYWHERE = ['shpx', 'fuvg', 'phag', 'avtt', 'ovgpu', 'juber', 'cbea', 'qvyqb', 'snttbg', 'zbgures', 'oybjwbo', 'unaqwbo',
  'wvmm', 'ergneq', 'gjng', 'jnax', 'nffubyr', 'qhzonff', 'wnpxnff', 'onfgneq', 'tbqqnza', 'genaal', 'fyhg', 'chffl', 'cravf',
  'intvan', 'uragnv', 'obare', 'ahqr'].map(rot13);
// Bad only as a whole word (or with a plural s)
const WHOLE = ['nff', 'nefr', 'qnza', 'qnzarq', 'qvpx', 'pbpx', 'cvff', 'cvffrq', 'penc', 'penccl', 'gvg', 'gvggl', 'gvggvrf', 'obbo',
  'obbovrf', 'phz', 'snt', 'xvxr', 'fcvp', 'puvax', 'tbbx', 'pbba', 'qlxr', 'jgs', 'fgsh', 'ubr', 'cevpx', 'obyybpxf', 'ubeal',
  'frk', 'frkl', 'anmv', 'xlf', 'zvys', 'gubg', 'fxnax', 'qbhpur', 'yznb', 'yzsnb'].map(rot13);

// "fuck" -> /f+u+c+k+/ so stretched-out spellings still match
const stretch = (w) => w.split('').map((c) => `${c}+`).join('');
const ANY_RE = new RegExp(ANYWHERE.map(stretch).join('|'));
const WHOLE_RE = new RegExp(`^(?:${WHOLE.map(stretch).join('|')})s*$`);

const LEET = { 0: 'o', 1: 'i', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g', '@': 'a', $: 's', '!': 'i', '|': 'i', '+': 't', '€': 'e', '¢': 'c' };

function normalize(token) {
  let t = token.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  t = t.replace(/!+$/, ''); // "damn!" is "damn", not "damni"
  t = t.replace(/[0-9@$!|+€¢]/g, (c) => LEET[c] || c);
  t = t.replace(/ph/g, 'f');
  return t.replace(/[^a-z]/g, '');
}

function isBad(word) {
  if (!word) return false;
  return ANY_RE.test(word) || WHOLE_RE.test(word);
}

const TOKEN = /[\p{L}\p{N}@$!|+€¢]+/gu;
const mask = (s) => '*'.repeat([...s].length);

// Returns the text with every bad word masked
export function cleanText(text) {
  text = String(text ?? '').replace(/[\u200b-\u200f\u2060\ufeff]/g, ''); // zero-width tricks
  const tokens = [...text.matchAll(TOKEN)].map((m) => ({ s: m[0], i: m.index, bad: false }));
  for (const t of tokens) t.bad = isBad(normalize(t.s));
  // Words spelled out letter by letter: "f u c k", "s.h.i.t"
  for (let a = 0; a < tokens.length;) {
    let b = a;
    while (b < tokens.length && [...tokens[b].s].length === 1 &&
      (b === a || tokens[b].i - (tokens[b - 1].i + tokens[b - 1].s.length) <= 2)) b++;
    if (b - a >= 3) {
      const joined = normalize(tokens.slice(a, b).map((t) => t.s).join(''));
      if (ANY_RE.test(joined) || WHOLE_RE.test(joined)) for (let k = a; k < b; k++) tokens[k].bad = true;
    }
    a = Math.max(b, a + 1);
  }
  let out = '', last = 0;
  for (const t of tokens) {
    if (!t.bad) continue;
    out += text.slice(last, t.i) + mask(t.s);
    last = t.i + t.s.length;
  }
  return out + text.slice(last);
}

export function hasBadWords(text) {
  return cleanText(text) !== String(text ?? '').replace(/[\u200b-\u200f\u2060\ufeff]/g, '');
}
