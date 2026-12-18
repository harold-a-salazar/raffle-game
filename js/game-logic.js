// Pure game rules (no Firebase). Shared by admin.html and index.html.

export const MAX_NAME_LEN = 30;
export const COLORS = ['#e74c3c', '#2980b9', '#f1a90f', '#27ae60', '#8e44ad', '#e67e22', '#16a085', '#d6336c'];

/** Trim + collapse spaces. Throws a friendly Error when invalid. */
export function cleanName(name) {
  const c = String(name || '').replace(/\s+/g, ' ').trim();
  if (!c) throw new Error('Please enter your name.');
  if (c.length > MAX_NAME_LEN) throw new Error('Name is too long (max ' + MAX_NAME_LEN + ' characters).');
  if (c.indexOf('/') >= 0) throw new Error('Please do not use "/" in your name.');
  return c;
}
export function nameKey(clean) { return clean.toLowerCase(); }

/** Text with one name per line (or comma separated) -> clean, de-duplicated list. Bad lines are skipped. */
export function parseNames(text) {
  const out = [], seen = {};
  String(text || '').split(/[\n,;]+/).forEach(line => {
    let c; try { c = cleanName(line); } catch (e) { return; }
    const k = nameKey(c);
    if (!seen[k]) { seen[k] = true; out.push(c); }
  });
  return out;
}
export function sortNames(list) { return list.slice().sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' })); }

export function newGameId() {
  const chars = 'abcdefghijkmnopqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < 8; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

/** More players -> more choices; few players -> 2-3 choices. */
export function targetChoices(alive) { return Math.max(2, Math.min(8, Math.ceil(alive / 2))); }

/**
 * Picks the question whose choice count is closest to the target
 * (exact first, then fewer choices, then more). Avoids repeats until all are used.
 * Returns { question: {question, choices}, used: [...] }
 */
export function pickQuestion(bank, used, aliveCount, rnd = Math.random) {
  const all = bank
    .map(x => ({ question: String(x.q).trim(), choices: x.c.map(s => String(s).trim()).filter((s, i, a) => s && a.indexOf(s) === i) }))
    .filter(x => x.question && x.choices.length >= 2);
  if (!all.length) throw new Error('The question bank is empty.');
  const target = targetChoices(aliveCount);
  let usedList = (used || []).slice();
  let pool = all.filter(x => usedList.indexOf(x.question) < 0);
  if (!pool.length) { usedList = []; pool = all.slice(); }
  const score = x => { const d = x.choices.length - target; return d === 0 ? 0 : (d < 0 ? -d : d + 0.5); };
  const best = Math.min.apply(null, pool.map(score));
  const top = pool.filter(x => score(x) === best);
  const q = top[Math.floor(rnd() * top.length)];
  usedList.push(q.question);
  return { question: q, used: usedList };
}

/**
 * alive: [{id, name}]   answers: { [playerId]: choice }
 * Returns the round outcome. Rules:
 *  - nobody picked the drawn answer  -> void, nobody eliminated
 *  - everyone alive picked it        -> void, nobody eliminated
 *  - otherwise only those who picked it advance (no answer = out)
 *  - exactly 1 survivor              -> winner
 */
export function computeResult(alive, answers, choices, drawn) {
  const counts = {};
  choices.forEach(c => { counts[c] = 0; });
  let noAnswer = 0;
  alive.forEach(p => {
    const a = answers[p.id];
    if (a !== undefined && Object.prototype.hasOwnProperty.call(counts, a)) counts[a]++; else noAnswer++;
  });
  const survivors = alive.filter(p => answers[p.id] === drawn);
  let voided = false, reason = '';
  if (survivors.length === 0) { voided = true; reason = 'Nobody picked ' + drawn + '. No one is eliminated.'; }
  else if (survivors.length === alive.length) { voided = true; reason = 'Everyone picked ' + drawn + '. No one is eliminated.'; }
  const eliminated = voided ? [] : alive.filter(p => answers[p.id] !== drawn);
  const winner = !voided && survivors.length === 1 ? survivors[0] : null;
  return {
    drawn, counts, noAnswer, voided, reason,
    advanced: voided ? alive.length : survivors.length,
    eliminated, winner
  };
}

export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
