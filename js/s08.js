// ===== 8枚目: 売上(横)×利益率(縦)の散布図。米国2社の利益は GAAP/調整後を切り替える =====
import * as d3 from 'd3';
import { gsap } from 'gsap';
import { registerSlide, reduceMotion } from './deck.js';
import { makeTip, COLORS } from './tip.js';

const slide = document.getElementById('s08');
const tip = makeTip(slide);

// 売上は兆円(米国2社は1ドル150円の仮定)。利益率は%
const CO = [
  { name: 'ダイキン工業', sales: 5.015, gaap: 8.3, adj: 8.3, color: COLORS.blue, r: 16, period: '2026年3月期',
    note: '営業利益 4,150億円(決算短信、日本基準)。調整後の指標はないので、どちらでも同じ' },
  { name: 'キヤリア', sales: 3.2625, gaap: 10.0, adj: 15.1, color: COLORS.orange, r: 12, period: '2025年12月期',
    note: '売上 217.5億ドル。GAAP営業利益 21.7億ドル、調整後 32.9億ドル(米国基準。調整後は会社独自の指標)' },
  { name: 'トレーン', sales: 3.198, gaap: 18.6, adj: 18.5, color: COLORS.orange, r: 12, period: '2025年12月期',
    note: '売上 213.2億ドル。GAAP営業利益 39.7億ドル、調整後 39.4億ドル。受注残は過去最高の78億ドル' },
  { name: '三菱電機(全社)', sales: 5.8947, gaap: 7.3, adj: 7.3, ref: true, r: 10, period: '2026年3月期',
    note: '全社の数値で、空調はその一部。空調だけの比較には使えない(業界研究の記載)' },
  { name: 'パナソニック(全社)', sales: 8.0487, gaap: 2.9, adj: 2.9, ref: true, r: 10, period: '2025年度',
    note: '全社の数値で、空調はその一部。空調だけの比較には使えない(業界研究の記載)' },
];

const Wd = 1100, Ht = 760, M = { t: 70, r: 40, b: 90, l: 110 };
const svg = d3.select(slide.querySelector('.scatter')).attr('viewBox', `0 0 ${Wd} ${Ht}`);
const x = d3.scaleLinear().domain([0, 9]).range([M.l, Wd - M.r]);
const y = d3.scaleLinear().domain([0, 20]).range([Ht - M.b, M.t]);
[0, 5, 10, 15, 20].forEach((t) => {
  svg.append('line').attr('x1', M.l).attr('x2', Wd - M.r).attr('y1', y(t)).attr('y2', y(t)).attr('stroke', t ? '#d5e1ec' : '#9fb3c8');
  svg.append('text').attr('class', 'ylab').attr('x', M.l - 14).attr('y', y(t) + 8).attr('text-anchor', 'end').text(`${t}%`);
});
[0, 3, 6, 9].forEach((t) => {
  svg.append('text').attr('class', 'ylab').attr('x', x(t)).attr('y', Ht - M.b + 40).attr('text-anchor', 'middle').text(`${t}兆円`);
});
svg.append('text').attr('class', 'axis-title').attr('x', Wd - M.r).attr('y', Ht - 10).attr('text-anchor', 'end').text('売上 →(大きい)');
svg.append('text').attr('class', 'axis-title').attr('x', M.l - 60).attr('y', 30).text('↑ 利益率(高い)');

// ダイキンの位置に、横の補助線(この高さより上が「ダイキンより稼ぐ」)
svg.append('line').attr('x1', M.l).attr('x2', Wd - M.r).attr('y1', y(8.3)).attr('y2', y(8.3))
  .attr('stroke', COLORS.blue).attr('stroke-dasharray', '6 6').attr('opacity', .6);

const dots = svg.append('g').selectAll('g').data(CO).join('g').attr('class', 'dot');
dots.append('circle').attr('r', (d) => d.r + 16).attr('fill', 'transparent');   // 当たり判定を広く
dots.append('circle').attr('class', 'mark').attr('r', (d) => d.r)
  .attr('fill', (d) => (d.ref ? '#ffffff' : d.color)).attr('stroke', (d) => (d.ref ? '#8a9bb0' : '#ffffff')).attr('stroke-width', (d) => (d.ref ? 3 : 2));
dots.append('text').attr('class', (d) => `dlab${d.ref ? ' ref' : ''}`).attr('x', (d) => (d.sales > 7 ? -(d.r + 10) : d.r + 10)).attr('text-anchor', (d) => (d.sales > 7 ? 'end' : 'start')).attr('y', 9).text((d) => d.name);
let mode = 'gaap';
function place(animate) {
  dots.transition().duration(animate && !reduceMotion ? 700 : 0).ease(d3.easeCubicInOut)
    .attr('transform', (d) => `translate(${x(d.sales)},${y(d[mode])})`);
}
dots.on('pointermove', (e, d) => tip.show(e, `<b>${d.name}</b>(${d.period})<br>売上 約${d.sales.toFixed(1)}兆円・利益率 ${d[mode].toFixed(1)}%`
  + `<br><span class="k">${d.note}</span>`))
  .on('pointerleave', () => tip.hide());
slide.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
  mode = b.dataset.mode;
  slide.querySelectorAll('[data-mode]').forEach((x2) => x2.setAttribute('aria-pressed', x2 === b));
  place(true);
}));

registerSlide('s08', {
  enter() {
    mode = 'gaap';
    slide.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === 'gaap'));
    dots.attr('transform', (d) => `translate(${x(d.sales)},${y(0)})`).attr('opacity', 0)
      .transition().delay((d, i) => (reduceMotion ? 0 : 400 + i * 150)).duration(reduceMotion ? 0 : 800).ease(d3.easeBackOut)
      .attr('opacity', 1).attr('transform', (d) => `translate(${x(d.sales)},${y(d.gaap)})`);
    gsap.fromTo(slide.querySelectorAll('.reveal'), { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: reduceMotion ? 0 : 0.6, stagger: reduceMotion ? 0 : 0.08 });
  },
  leave() { tip.hide(); },
});
