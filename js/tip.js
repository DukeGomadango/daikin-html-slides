// ===== グラフ共通のツールチップ =====
// デッキは transform: scale で縮小しているので、マウス座標を 1920x1080 の座標に戻して置く。
export function makeTip(slide) {
  const el = document.createElement('div');
  el.className = 'chart-tip';
  el.setAttribute('role', 'status');
  slide.appendChild(el);
  // タッチでは、次にどこかを触ったら消す(タップした場所に出し直すのは mobile.js)
  slide.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') el.style.opacity = 0; }, true);
  return {
    show(e, html) {
      const rect = slide.getBoundingClientRect();
      const s = rect.width / 1920;
      el.innerHTML = html;
      let x = (e.clientX - rect.left) / s + 22;
      let y = (e.clientY - rect.top) / s - 18;
      const w = el.offsetWidth, h = el.offsetHeight;
      if (x + w > 1900) x -= w + 44;
      if (y + h > 1060) y = 1060 - h;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.style.opacity = 1;
    },
    hide() { el.style.opacity = 0; },
  };
}

export const COLORS = { blue: '#0097e0', orange: '#e07b39', purple: '#7a5bc7', grey: '#9fb3c8' };
export const oku = (m) => {   // 百万円 → 「x兆y億円」
  const o = Math.round(m / 100);
  const cho = Math.floor(o / 10000), rest = o % 10000;
  return (cho ? `${cho}兆` : '') + (rest ? `${rest.toLocaleString()}億` : '') + '円';
};
