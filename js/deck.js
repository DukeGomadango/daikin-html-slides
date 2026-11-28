// ===== ページ送りの仕組み(全スライド共通) =====
// 各スライドの演出は registerSlide('s01', { enter, leave }) で登録する。

const hooks = {};
export function registerSlide(id, h) { hooks[id] = h; }

// ?preview は発表者ビューの「次のスライド」用。アニメーションを飛ばして完成形を出し、操作は受けない
const params = new URLSearchParams(location.search);
export const isPreview = params.has('preview');
export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches || isPreview;

// 発表者ビュー(presenter.html)と、同じブラウザの中でページ番号をやり取りする
const channel = !isPreview && 'BroadcastChannel' in window ? new BroadcastChannel('daikin-deck') : null;

export function startDeck() {
  const deck = document.getElementById('deck');
  const slides = [...deck.querySelectorAll('.slide')];
  let current = -1;
  document.body.classList.toggle('preview', isPreview);

  // 見出しの番号(「03 どう育ったか」の03)と、data-ref のページ番号は、並び順から自動で振る
  const pageOf = (id) => slides.findIndex((s) => s.id === id) + 1;
  slides.forEach((s, i) => {
    const k = s.querySelector('.kicker');
    if (k && /^\d\d /.test(k.textContent)) k.textContent = String(i + 1).padStart(2, '0') + k.textContent.slice(2);
  });
  deck.querySelectorAll('[data-ref]').forEach((el) => { el.textContent = el.dataset.ref.split(' ').map((id) => String(pageOf(id)).padStart(2, '0')).join('・'); });

  function fit() {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    deck.style.transform = `translate(-50%, -50%) scale(${s})`;
    // 小さく縮む画面(スマホ)では、出典などの小さい文字を少し大きくする
    document.body.classList.toggle('small', s < 0.55 && !isPreview);
  }
  addEventListener('resize', fit);
  fit();

  function show(i) {
    const next = Math.max(0, Math.min(slides.length - 1, i));
    if (next === current) return;
    const prev = slides[current];
    if (prev) { prev.classList.remove('active'); hooks[prev.id]?.leave?.(prev); }
    current = next;
    const slide = slides[current];
    slide.classList.add('active');
    hooks[slide.id]?.enter?.(slide);
    document.getElementById('progress').style.width = `${((current + 1) / slides.length) * 100}%`;
    document.getElementById('page').textContent = `${current + 1} / ${slides.length}`;
    history.replaceState(null, '', `#${current + 1}`);
    channel?.postMessage({ type: 'at', i: current, n: slides.length });
  }

  // 発表者ビューから「このページへ」が来たら移る。開いたときは今のページを返す
  channel?.addEventListener('message', ({ data }) => {
    if (data.type === 'goto') show(data.i);
    if (data.type === 'hello') channel.postMessage({ type: 'at', i: current, n: slides.length });
  });
  const openPresenter = () => window.open('presenter.html', 'daikin-presenter', 'width=1400,height=860');

  const onInteractive = (el) => el?.closest?.('.interactive, input, button');
  addEventListener('keydown', (e) => {
    if (isPreview || onInteractive(e.target)) return;
    if (e.key === 'p' || e.key === 'P') openPresenter();
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) show(current + 1);
    if (['ArrowLeft', 'PageUp'].includes(e.key)) show(current - 1);
  });
  let touchX = null;
  addEventListener('touchstart', (e) => {
    touchX = onInteractive(e.target) || e.touches.length > 1 ? null : e.touches[0].clientX;
  }, { passive: true });
  addEventListener('touchend', (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
    touchX = null;
  });
  deck.addEventListener('click', (e) => {
    if (isPreview || onInteractive(e.target)) return;
    show(current + (e.clientX > innerWidth / 2 ? 1 : -1));
  });

  // ページ送りのボタン(タッチ端末で表示)
  document.querySelector('#navbtns .prev').addEventListener('click', () => show(current - 1));
  document.querySelector('#navbtns .next').addEventListener('click', () => show(current + 1));

  const fromHash = () => (parseInt(location.hash.slice(1), 10) || 1) - 1;
  addEventListener('hashchange', () => show(fromHash()));
  show(fromHash());
}
