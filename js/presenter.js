// ===== 発表者ビュー =====
// スライド本体(index.html)と BroadcastChannel でページ番号をやり取りする。
// ノートと目安の分数は index.html の各スライド(<aside class="notes">、data-min)から読む。
const TOTAL = 15 * 60;   // 持ち時間(秒)
const $ = (id) => document.getElementById(id);
const channel = new BroadcastChannel('daikin-deck');

/* ---------- スライドの情報を index.html から読む ---------- */
const html = await (await fetch('./')).text();
const doc = new DOMParser().parseFromString(html, 'text/html');
const SLIDES = [...doc.querySelectorAll('#deck .slide')].map((s) => {
  const h = s.querySelector('h1, h2');
  const title = h ? h.innerHTML.replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() : s.id;
  return { id: s.id, title, min: parseFloat(s.dataset.min || '1'), notes: [...s.querySelectorAll('.notes p')].map((p) => p.innerHTML) };
});
const N = SLIDES.length;
const startAt = [];   // 各スライドの予定の開始(秒)
SLIDES.reduce((acc, s, i) => { startAt[i] = acc; return acc + s.min * 60; }, 0);
const planned = SLIDES.reduce((a, s) => a + s.min, 0);

$('dots').innerHTML = SLIDES.map(() => '<i></i>').join('');
const dots = [...$('dots').children];

/* ---------- タイマー ---------- */
let running = false, base = 0, since = 0;   // base: 止めるまでにたまった秒
let slideSince = performance.now(), slideBase = 0;
const elapsed = () => base + (running ? (performance.now() - since) / 1000 : 0);
const slideElapsed = () => slideBase + (running ? (performance.now() - slideSince) / 1000 : 0);
const fmt = (sec) => { const s = Math.round(Math.abs(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function start() { if (running) return; running = true; since = slideSince = performance.now(); $('toggle').textContent = '一時停止'; }
function pause() { if (!running) return; base = elapsed(); slideBase = slideElapsed(); running = false; $('toggle').textContent = '再開'; }
$('toggle').addEventListener('click', () => (running ? pause() : start()));
$('reset').addEventListener('click', () => { running = false; base = slideBase = 0; $('toggle').textContent = 'タイマー開始'; tick(); });

function tick() {
  const e = elapsed();
  $('elapsed').textContent = fmt(e);
  $('remain').textContent = (e > TOTAL ? '-' : '') + fmt(TOTAL - e);
  $('remain').style.color = e > TOTAL ? 'var(--bad)' : '';
  if (cur >= 0) {
    const plan = SLIDES[cur].min * 60, se = slideElapsed();
    // 予定との差 = 経過 −(このスライドの予定の開始 + このスライドで使ってよい時間のうち使った分)
    const diff = e - (startAt[cur] + Math.min(se, plan));
    const pace = $('pace');
    if (!running && e === 0) { pace.textContent = '—'; pace.className = 'v'; } else {
    pace.textContent = Math.abs(diff) < 5 ? '±0:00' : `${diff > 0 ? '+' : '−'}${fmt(diff)} ${diff > 0 ? '遅れ' : '余裕'}`;
    pace.className = `v ${diff > 60 ? 'bad' : diff > 20 ? 'warn' : 'ok'}`; }
    const bar = $('bar');
    bar.style.width = `${Math.min(100, (se / plan) * 100)}%`;
    bar.classList.toggle('over', se > plan);
    $('slidetime').textContent = `このスライド ${fmt(se)} / 目安 ${fmt(plan)}`;
  }
}
setInterval(tick, 250);

/* ---------- 今のスライドと次のスライド ---------- */
let cur = -1;
const preview = $('preview');
// 読み込みが終わる前にページ番号を渡すと無視されるので、読み込み後にあらためて渡す
let loaded = false, want = 2;
preview.addEventListener('load', () => { loaded = true; preview.contentWindow.location.hash = `#${want}`; });
preview.src = './?preview#2';   // index.html と書くと、サーバーが / へ転送するときに ?preview が落ちる
function render(i) {
  if (i !== cur) {
    // スライドが変わったら、このスライドの経過を0から数え直す。最初にページを進めたら自動でタイマーを始める
    if (cur >= 0 && i !== cur && !running && elapsed() === 0) start();
    slideBase = 0; slideSince = performance.now();
  }
  cur = i;
  const s = SLIDES[i];
  $('meta').textContent = `${i + 1} / ${N}・予定 ${s.min}分(合計 ${planned}分)`;
  $('title').textContent = s.title;
  $('notes').innerHTML = s.notes.map((n) => `<p>${n}</p>`).join('') || '<p>ノートなし</p>';
  const last = i >= N - 1;
  $('frame').classList.toggle('last', last);
  $('nextTitle').textContent = last ? '' : SLIDES[i + 1].title;
  if (!last) { want = i + 2; if (loaded) preview.contentWindow.location.hash = `#${want}`; }
  dots.forEach((d, k) => { d.className = k < i ? 'done' : k === i ? 'cur' : ''; });
  tick();
}

/* ---------- スライド本体とのやり取り ---------- */
let linked = false;
channel.addEventListener('message', ({ data }) => {
  if (data.type === 'controls') { if (data.i === cur) renderControls(data); return; }
  if (data.type !== 'at') return;
  linked = true;
  $('status').textContent = '';
  render(data.i);
});
const go = (i) => {
  const next = Math.max(0, Math.min(N - 1, i));
  if (!linked) render(next);   // スライドのウィンドウがなくても、ノートだけで練習できる
  channel.postMessage({ type: 'goto', i: next });
};
channel.postMessage({ type: 'hello' });
setTimeout(() => {
  if (!linked) { $('status').innerHTML = '<span class="warn">スライドのウィンドウが見つかりません。「スライドを開く」で開いてください(ノートだけでも練習できます)</span>'; render(0); }
}, 800);

$('prev').addEventListener('click', () => go(cur - 1));
$('next').addEventListener('click', () => go(cur + 1));
$('open').addEventListener('click', () => window.open(`./#${Math.max(1, cur + 1)}`, 'daikin-audience'));
addEventListener('keydown', (e) => {
  if (e.target.closest('button') && e.key === ' ') return;
  if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); go(cur + 1); }
  if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(cur - 1); }
  if (e.key === 't' || e.key === 'T') (running ? pause() : start());
});

/* ---------- このスライドの操作(スライド側のボタンを、ここから押す) ---------- */
function renderControls({ items, rotate }) {
  $('ctl').innerHTML = items.length
    ? items.map((c, k) => `<button data-k="${k}" class="${c.on ? 'on' : ''}">${c.label.replace(/</g, '&lt;')}</button>`).join('')
    : '<span class="none">このスライドにボタンはありません</span>';
  $('rot').hidden = !rotate;
}
$('ctl').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-k]');
  if (b) channel.postMessage({ type: 'press', i: cur, k: Number(b.dataset.k) });
});
$('rot').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-dir]');
  if (b) channel.postMessage({ type: 'rotate', i: cur, dir: Number(b.dataset.dir) });
});
