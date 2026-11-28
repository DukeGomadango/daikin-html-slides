// ===== ページ送りの仕組み(全スライド共通) =====
// 各スライドの演出は registerSlide('s01', { enter, leave }) で登録する。

const hooks = {};
export function registerSlide(id, h) { hooks[id] = h; }

export const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function startDeck() {
  const deck = document.getElementById('deck');
  const slides = [...deck.querySelectorAll('.slide')];
  let current = -1;

  function fit() {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    deck.style.transform = `translate(-50%, -50%) scale(${s})`;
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
  }

  const onInteractive = (el) => el?.closest?.('.interactive, input, button');
  addEventListener('keydown', (e) => {
    if (onInteractive(e.target)) return;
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
    if (onInteractive(e.target)) return;
    show(current + (e.clientX > innerWidth / 2 ? 1 : -1));
  });

  const fromHash = () => (parseInt(location.hash.slice(1), 10) || 1) - 1;
  addEventListener('hashchange', () => show(fromHash()));
  show(fromHash());
}
