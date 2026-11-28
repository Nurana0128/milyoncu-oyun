/* Oyun mühərriki. Suallar questions.json faylından oxunur. */
const PRIZES = [100,200,300,500,1000,2000,4000,8000,16000,32000,64000,125000,250000,500000,1000000];
const KEY = 'quizState', SKEY = 'quizSound';
const $ = id => document.getElementById(id);
const money = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' AZN';
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
let Q = [], S = null, ac;

/* ---- Səs (fayl tələb etmir) ---- */
function beep(f, d = .15, t = 'sine') {
  if (!$('snd').checked) return;
  try {
    ac = ac || new AudioContext();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = t; o.frequency.value = f; g.gain.value = .08;
    o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + d);
  } catch (e) {}
}

/* ---- Saxlama ---- */
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };
const byId = id => Q.find(q => q.id === id);
const show = id => { document.querySelectorAll('.screen').forEach(s => s.classList.remove('on')); $(id).classList.add('on'); };

/* ---- Sualların yüklənməsi ---- */
function setQuestions(data) {
  Q = (Array.isArray(data) ? data : []).filter(q => q && q.id != null && q.question && Array.isArray(q.options) &&
    q.options.length === 4 && 'ABCD'.includes(q.answer) && q.difficulty >= 1 && q.difficulty <= 5);
  const ok = Q.length >= 15;
  $('play').disabled = !ok; $('loadErr').hidden = ok;
  if (ok) $('resume').hidden = !(load() && !load().over && load().qid != null);
}
fetch('questions.json').then(r => r.json()).then(setQuestions).catch(() => setQuestions([]));
$('file').onchange = e => {
  const r = new FileReader();
  r.onload = () => { try { setQuestions(JSON.parse(r.result)); } catch (x) { alert('JSON faylı səhvdir.'); } };
  r.readAsText(e.target.files[0]);
};

/* ---- Sual seçimi: çətinlik mərhələyə görə, təkrar yoxdur ---- */
function pickQ(diff, exactOnly) {
  const order = exactOnly ? [0] : [0, 1, -1, 2, -2, 3, -3, 4, -4];
  for (const k of order) {
    const pool = Q.filter(q => q.difficulty === diff + k && !S.used.includes(q.id));
    if (pool.length) return pool[rnd(0, pool.length - 1)];
  }
  return null;
}
const diffOf = level => Math.ceil(level / 3);

function newQuestion(exactOnly) {
  const q = pickQ(diffOf(S.level), exactOnly);
  if (!q) return false;
  S.used.push(q.id); S.qid = q.id; S.hid = []; S.sel = null; S.done = false; S.info = '';
  return true;
}

/* ---- Oyunun gedişi ---- */
function startNew() {
  S = { name: $('name').value.trim() || 'Oyunçu', level: 1, used: [], life: {}, ok: 0, bad: 0, over: false, won: false };
  newQuestion(); save(); show('game'); buildLadder(); render();
}
function winnings() {
  if (S.won) return PRIZES[14];
  const passed = S.level - 1;
  return passed >= 10 ? PRIZES[9] : passed >= 5 ? PRIZES[4] : 0;
}
function buildLadder() {
  $('ladder').innerHTML = PRIZES.map((p, i) =>
    `<li data-n="${i + 1}" class="${[4, 9].includes(i) ? 'safe' : ''}"><span>${i + 1}</span><span>${money(p)}</span></li>`).join('');
}
function render() {
  const q = byId(S.qid), correct = 'ABCD'.indexOf(q.answer);
  $('cat').textContent = q.category || ''; $('lvl').textContent = `Sual ${S.level} / 15`;
  $('qtext').textContent = q.question; $('qtext').style.animation = 'none'; void $('qtext').offsetWidth; $('qtext').style.animation = '';
  document.querySelectorAll('.ans').forEach((b, i) => {
    b.className = 'ans'; b.querySelector('span').textContent = q.options[i];
    b.style.visibility = S.hid.includes(i) ? 'hidden' : 'visible';
    b.disabled = S.done || S.hid.includes(i);
    if (S.sel === i) b.classList.add('sel');
    if (S.done) { if (i === correct) b.classList.add('ok'); else if (i === S.sel) b.classList.add('bad'); }
  });
  $('expl').textContent = S.done && q.explanation ? q.explanation : '';
  $('confirm').hidden = S.done; $('confirm').disabled = S.sel === null;
  $('next').hidden = !S.done;
  $('next').textContent = S.over ? 'Nəticələrə bax' : 'Növbəti sual';
  document.querySelectorAll('.life').forEach(b => b.disabled = !!S.life[b.dataset.l] || S.done);
  $('info').innerHTML = S.info || '';
  $('pname').textContent = S.name; $('sok').textContent = S.ok; $('sbad').textContent = S.bad;
  const won = S.done && !S.over ? PRIZES[S.level - 1] : S.won ? PRIZES[14] : S.level > 1 ? PRIZES[S.level - 2] : 0;
  $('prize').textContent = money(S.over && !S.won ? winnings() : won);
  document.querySelectorAll('#ladder li').forEach(li => {
    const n = +li.dataset.n;
    li.classList.toggle('cur', n === S.level && !S.over);
    li.classList.toggle('past', n < S.level || (S.won && n === 15));
  });
}
function confirmAnswer() {
  if (S.sel === null || S.done) return;
  const q = byId(S.qid); S.done = true;
  if ('ABCD'[S.sel] === q.answer) {
    S.ok++; beep(660); setTimeout(() => beep(880), 120);
    if (S.level === 15) { S.over = true; S.won = true; }
  } else { S.bad++; S.over = true; beep(180, .4, 'sawtooth'); }
  save(); render();
}
function next() {
  if (S.over) return finish();
  S.level++;
  if (!newQuestion()) { S.over = true; S.won = S.level > 15; S.level--; save(); return finish(); }
  save(); render();
}
function finish() {
  $('endTitle').textContent = S.won ? 'TƏBRİKLƏR, MİLYONÇU!' : 'Oyun bitdi';
  $('endPrize').textContent = money(winnings());
  $('eok').textContent = S.ok; $('ebad').textContent = S.bad;
  show('end'); save();
}

/* ---- Köməklər (hər biri bir dəfə) ---- */
function useLife(k) {
  if (S.life[k] || S.done) return;
  const q = byId(S.qid), c = 'ABCD'.indexOf(q.answer), d = q.difficulty;
  const alive = [0, 1, 2, 3].filter(i => !S.hid.includes(i));
  if (k === 'f') {
    S.hid.push(...shuffle(alive.filter(i => i !== c)).slice(0, 2));
    if (S.hid.includes(S.sel)) S.sel = null;
  } else if (k === 'a') {
    let cp = Math.min(90, 78 - d * 8 + rnd(0, 14)), left = 100 - cp;
    const others = alive.filter(i => i !== c), pct = { [c]: cp };
    others.forEach((i, n) => { const v = n === others.length - 1 ? left : rnd(0, left); pct[i] = v; left -= v; });
    S.info = alive.map(i => `${'ABCD'[i]}: ${pct[i]}%`).join(' · ');
  } else if (k === 'p') {
    const good = Math.random() < 0.95 - d * 0.1;
    const pick = good ? c : shuffle(alive.filter(i => i !== c))[0];
    S.info = `Dost: "Məncə düzgün cavab ${'ABCD'[pick]} variantıdır." ${good ? '' : ''}`;
  } else if (k === 's') {
    const old = S.qid;
    if (!newQuestion(true) && !newQuestion(false)) { S.info = 'Əvəz edəcək sual qalmayıb.'; return render(); }
    if (old === S.qid) return;
  }
  S.life[k] = 1; beep(520); save(); render();
}

/* ---- Düymələr ---- */
document.querySelectorAll('.ans').forEach(b => b.onclick = () => { if (!S.done) { S.sel = +b.dataset.i; beep(400, .07); save(); render(); } });
document.querySelectorAll('.life').forEach(b => b.onclick = () => useLife(b.dataset.l));
$('play').onclick = startNew; $('restart').onclick = () => { localStorage.removeItem(KEY); show('start'); $('resume').hidden = true; };
$('confirm').onclick = confirmAnswer; $('next').onclick = next;
$('rulesBtn').onclick = () => $('rules').hidden = !$('rules').hidden;
$('resume').onclick = () => { S = load(); if (!S || !byId(S.qid)) return startNew(); $('name').value = S.name; show('game'); buildLadder(); render(); };
$('snd').checked = localStorage.getItem(SKEY) !== '0';
$('snd').onchange = () => localStorage.setItem(SKEY, $('snd').checked ? '1' : '0');
