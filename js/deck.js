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
    // 登場のアニメーションで見えてくるボタンがあるので、少し後にも送る
    sendControls(); [800, 1800, 3500].forEach((t) => setTimeout(sendControls, t));
  }

  // 発表者ビューから「このページへ」が来たら移る。開いたときは今のページを返す
  channel?.addEventListener('message', ({ data }) => {
    if (data.type === 'goto') show(data.i);
    if (data.type === 'hello') { channel.postMessage({ type: 'at', i: current, n: slides.length }); sendControls(); }
    // 発表者ビューで押したボタンを、こちらの同じボタンとして押す
    if (data.type === 'press' && data.i === current) {
      const el = controlsOf(slides[current])[data.k];
      // 5枚目の地域のように「カーソルを合わせると動く」ボタンもあるので、その合図も送る。
      // focus は、このウィンドウが前面にないと focus イベントが来ないので、それだけには頼らない
      if (el) { el.dispatchEvent(new PointerEvent('pointerenter')); el.focus({ preventScroll: true }); el.click(); }
    }
    // 3Dを回す(orbit-drag.js が canvas に付けた操作を使う)
    if (data.type === 'rotate' && data.i === current) {
      const orbit = slides[current].querySelector('canvas')?.__orbit;
      if (orbit) (data.dir ? orbit.nudge(data.dir) : orbit.reset());
    }
  });

  // 今のスライドにある「押せるもの」を集めて、発表者ビューへ送る(見えているボタンだけ)
  function controlsOf(slide) {
    return [...slide.querySelectorAll('button, [role="button"]')].filter((el) => !el.closest('.notes') && shown(el));
  }
  // 押せる状態か。透明度では判定しない(登場や切り替えのアニメーションの途中で、一覧の数が増減してしまうため)。
  // 表示されていないもの(display: none)と、押せないようにしてあるもの(pointer-events: none。閉じたパネルなど)だけを外す
  function shown(el) {
    const cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.pointerEvents !== 'none' && el.getClientRects().length > 0;
  }
  const labelOf = (el) => (el.dataset.label || el.getAttribute('aria-label') || el.querySelector('.n')?.textContent || el.textContent)
    .replace(/\s+/g, ' ').trim().slice(0, 28);
  const isOn = (el) => el.getAttribute('aria-pressed') === 'true' || el.getAttribute('aria-expanded') === 'true' || el.classList.contains('on');
  function sendControls() {
    if (!channel || current < 0) return;
    const slide = slides[current];
    channel.postMessage({
      type: 'controls', i: current,
      items: controlsOf(slide).map((el) => ({ label: labelOf(el), on: isOn(el) })),
      rotate: !!slide.querySelector('canvas')?.__orbit,
    });
  }
  // ボタンの押された状態や、後から作られるボタンの変化を拾って送り直す(まとめて0.15秒後に1回)
  let ctlTimer = 0;
  const resend = () => { clearTimeout(ctlTimer); ctlTimer = setTimeout(sendControls, 150); };
  if (channel) new MutationObserver(resend).observe(deck, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-expanded', 'class'] });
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
