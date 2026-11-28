// ===== 6枚目: 売上・営業利益・利益率を切り替える棒グラフ。予想は斜線 =====
import * as d3 from 'd3';
import { gsap } from 'gsap';
import { registerSlide, reduceMotion } from './deck.js';
import { makeTip, COLORS, oku } from './tip.js';

const slide = document.getElementById('s06');
const tip = makeTip(slide);

// 決算短信(百万円)。2027年3月期は会社予想(期初と、2026年11月5日の修正後)
const DATA = [
  { label: '2024年3月期', short: '24/3', sales: 4395317, op: 392137 },
  { label: '2025年3月期', short: '25/3', sales: 4752335, op: 401669 },
  { label: '2026年3月期', short: '26/3', sales: 5015036, op: 414991 },
  { label: '2027年3月期 期初予想', short: '27/3 期初予想', sales: 5150000, op: 436000, fc: true },
  { label: '2027年3月期 修正後予想(11/5)', short: '27/3 修正予想', sales: 5440000, op: 455000, fc: true },
].map((d) => ({ ...d, rate: d.op / d.sales * 100 }));

const METRICS = {
  sales: { name: '売上', fmt: (v) => `${(v / 1e6).toFixed(2)}兆円`, axis: (v) => `${(v / 1e6).toFixed(0)}兆`, max: 6e6, ticks: [0, 2e6, 4e6, 6e6] },
  op: { name: '営業利益', fmt: (v) => oku(v), axis: (v) => `${(v / 1e5).toFixed(0)}千億`, max: 5e5, ticks: [0, 1e5, 2e5, 3e5, 4e5, 5e5] },
  rate: { name: '営業利益率', fmt: (v) => `${v.toFixed(1)}%`, axis: (v) => `${v}%`, max: 10, ticks: [0, 2, 4, 6, 8, 10] },
};
const NOTES = {
  sales: '売上は3期続けて増え、2026年3月期に初めて5兆円を超えた。',
  op: '営業利益も過去最高を更新している。',
  rate: 'ただ、利益率は 8.9% → 8.5% → 8.3% と2期続けて下がった。売上ほど利益が伸びていない。',
};

const Wd = 1000, Ht = 620, M = { t: 50, r: 20, b: 90, l: 100 };
const svg = d3.select(slide.querySelector('.bars')).attr('viewBox', `0 0 ${Wd} ${Ht}`);
svg.append('defs').html(`<pattern id="hatch6" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
  <rect width="12" height="12" fill="#ffffff"/><rect width="5" height="12" fill="${COLORS.blue}" opacity=".55"/></pattern>`);
const x = d3.scaleBand().domain(DATA.map((d) => d.short)).range([M.l, Wd - M.r]).padding(0.32);
const y = d3.scaleLinear().range([Ht - M.b, M.t]);
const grid = svg.append('g');
const bars = svg.append('g').selectAll('path').data(DATA).join('path')
  .attr('fill', (d) => (d.fc ? 'url(#hatch6)' : COLORS.blue))
  .attr('stroke', (d) => (d.fc ? COLORS.blue : 'none')).attr('stroke-width', 2);
const vals = svg.append('g').selectAll('text').data(DATA).join('text')
  .attr('class', 'val').attr('text-anchor', 'middle').attr('x', (d) => x(d.short) + x.bandwidth() / 2);
svg.append('g').attr('transform', `translate(0,${Ht - M.b})`)
  .call(d3.axisBottom(x).tickSize(0).tickPadding(16)).call((g) => g.select('.domain').attr('stroke', '#9fb3c8'))
  .selectAll('text').attr('class', 'xlab');
const trend = svg.append('path').attr('fill', 'none').attr('stroke', '#a0442a').attr('stroke-width', 3).attr('stroke-dasharray', '8 6');
const trendLabel = svg.append('text').attr('class', 'trend-label').attr('fill', '#a0442a').attr('text-anchor', 'middle').text('2期連続で低下');

// 上が4pxの角丸、下は基線に付けた棒
function barPath(d, key) {
  const x0 = x(d.short), w = x.bandwidth(), y0 = y(0), y1 = y(d[key]), r = Math.min(4, y0 - y1);
  return `M${x0},${y0}V${y1 + r}Q${x0},${y1} ${x0 + r},${y1}H${x0 + w - r}Q${x0 + w},${y1} ${x0 + w},${y1 + r}V${y0}Z`;
}

let key = 'sales';
function draw(animate) {
  const m = METRICS[key];
  y.domain([0, m.max]);
  const dur = animate && !reduceMotion ? 700 : 0;
  grid.selectAll('*').remove();
  m.ticks.forEach((t) => {
    grid.append('line').attr('x1', M.l).attr('x2', Wd - M.r).attr('y1', y(t)).attr('y2', y(t)).attr('stroke', t ? '#d5e1ec' : 'none');
    grid.append('text').attr('class', 'ylab').attr('x', M.l - 14).attr('y', y(t) + 8).attr('text-anchor', 'end').text(m.axis(t));
  });
  bars.transition().duration(dur).ease(d3.easeCubicOut).attrTween('d', function (d) {
    const prev = this.__v ?? 0; const next = d[key]; this.__v = next;
    return (t) => barPath({ ...d, [key]: prev + (next - prev) * t }, key);
  });
  vals.text((d) => m.fmt(d[key])).transition().duration(dur).attr('y', (d) => y(d[key]) - 14);
  const show = key === 'rate';
  const pts = DATA.slice(0, 3).map((d) => [x(d.short) + x.bandwidth() / 2, y(d.rate) - 80]);
  trend.attr('d', d3.line()(pts)).attr('opacity', show ? 1 : 0);
  trendLabel.attr('x', pts[1][0]).attr('y', d3.min(pts, (p) => p[1]) - 20).attr('opacity', show ? 1 : 0);
  slide.querySelector('.chart-note').textContent = NOTES[key];
}
bars.on('pointermove', (e, d) => tip.show(e, `<b>${d.label}</b><br>売上 ${oku(d.sales)}<br>営業利益 ${oku(d.op)}<br>`
  + `<span class="k">営業利益率 ${d.rate.toFixed(1)}%${d.fc ? '(会社予想。率は分析)' : '(率は分析)'}</span>`))
  .on('pointerleave', () => tip.hide());
slide.querySelectorAll('[data-metric]').forEach((b) => b.addEventListener('click', () => {
  key = b.dataset.metric;
  slide.querySelectorAll('[data-metric]').forEach((x2) => x2.setAttribute('aria-pressed', x2 === b));
  draw(true);
}));

registerSlide('s06', {
  enter() {
    key = 'sales';
    slide.querySelectorAll('[data-metric]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.metric === 'sales'));
    bars.each(function () { this.__v = 0; });
    draw(true);
    gsap.fromTo(slide.querySelectorAll('.reveal'), { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: reduceMotion ? 0 : 0.6, stagger: reduceMotion ? 0 : 0.08 });
  },
  leave() { tip.hide(); },
});
