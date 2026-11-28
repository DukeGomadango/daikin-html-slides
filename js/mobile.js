// ===== スマホ・タブレット向けの補助(全スライド共通) =====
// 1. タッチ端末では、ページ送りのボタンを出す(3Dの上ではスワイプでページが送れないため)
// 2. 縦向きのときは「横向きに」と案内する
// 3. ホバーで出していたツールチップを、タップで出す
// 4. 日本語の改行を文節で区切る(BudouX。Safari でも効く)
import { loadDefaultJapaneseParser } from 'budoux';

const deck = document.getElementById('deck');
// ?touch を付けると、PCでもタッチ端末の表示を試せる
const touch = matchMedia('(any-pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');
document.body.classList.toggle('touch', touch);

/* ---------- 2. 縦向きの案内 ---------- */
const rotate = document.getElementById('rotate');
rotate.querySelector('button').addEventListener('click', () => rotate.classList.add('dismissed'));

/* ---------- 3. タップでツールチップ ---------- */
// タッチでは pointermove が来ないので、指を離した位置に pointermove を送り直す。
// 指を離すと pointerleave が先に来て消えるため、次のタスクで送る。
let down = null;
deck.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') down = { x: e.clientX, y: e.clientY }; }, true);
deck.addEventListener('pointerup', (e) => {
  if (e.pointerType !== 'touch' || !down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  down = null;
  if (moved > 10) return;
  const { clientX, clientY } = e;
  const target = document.elementFromPoint(clientX, clientY);
  setTimeout(() => target?.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX, clientY, pointerType: 'touch' })), 0);
}, true);

/* ---------- 4. 文節で改行 ---------- */
const parser = loadDefaultJapaneseParser();
const JA = /[぀-ヿ㐀-鿿]/;
const SKIP = 'svg, canvas, script, style, button.year, #people, #sales';
function phrase(root) {
  if (!(root instanceof Node)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const list = [];
  while (walker.nextNode()) {
    const t = walker.currentNode;
    if (t.nodeValue.length >= 8 && JA.test(t.nodeValue) && t.parentElement && !t.parentElement.closest(SKIP)) list.push(t);
  }
  list.forEach((t) => {
    const chunks = parser.parse(t.nodeValue);
    if (chunks.length < 2) return;
    const frag = document.createDocumentFragment();
    chunks.forEach((c, i) => { if (i) frag.appendChild(document.createElement('wbr')); frag.appendChild(document.createTextNode(c)); });
    t.parentElement.classList.add('bx');
    t.replaceWith(frag);
  });
}
// スライドの中身は後からJSで書き換わる(カードやパネル)ので、追加された分も区切る
const mo = new MutationObserver((records) => {
  mo.disconnect();
  records.forEach((r) => r.addedNodes.forEach((n) => { const el = n.nodeType === 3 ? n.parentNode : n; if (el?.isConnected && el.nodeType === 1) phrase(el); }));
  watch();
});
const watch = () => mo.observe(deck, { childList: true, subtree: true });
phrase(deck);
watch();
