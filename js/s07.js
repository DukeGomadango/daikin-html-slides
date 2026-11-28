// ===== 7枚目: ブレットチャート。FUSION25 の目標(縦線)に対して実績(棒)がどこまで届いたか =====
import * as d3 from 'd3';
import { gsap } from 'gsap';
import { registerSlide, reduceMotion } from './deck.js';
import { makeTip, COLORS } from './tip.js';

const slide = document.getElementById('s07');
const tip = makeTip(slide);

// 報道(マイナビニュース 2026-05-14)
const ROWS = [
  { name: '営業利益率', actual: 8.3, target: 11.0, f28: 10, f30: 12, f30txt: '12%超' },
  { name: 'ROE(自己資本利益率)', actual: 9.1, target: 12.0, f28: 12, f30: 15, f30txt: '15%超' },
];
const Wd = 1640, rowH = 200, M = { l: 340, r: 60, t: 40 };
const svg = d3.select(slide.querySelector('.bullet')).attr('viewBox', `0 0 ${Wd} ${M.t + ROWS.length * rowH + 50}`);
const x = d3.scaleLinear().domain([0, 18]).range([M.l, Wd - M.r]);

// 目盛り
const axis = svg.append('g').attr('transform', `translate(0,${M.t + ROWS.length * rowH})`);
[0, 4, 8, 12, 16].forEach((t) => {
  axis.append('text').attr('class', 'ylab').attr('x', x(t)).attr('y', 34).attr('text-anchor', 'middle').text(`${t}%`);
  svg.append('line').attr('x1', x(t)).attr('x2', x(t)).attr('y1', M.t).attr('y2', M.t + ROWS.length * rowH).attr('stroke', '#d5e1ec');
});

const rows = svg.selectAll('g.row').data(ROWS).join('g').attr('class', 'row')
  .attr('transform', (d, i) => `translate(0,${M.t + i * rowH})`);
rows.append('text').attr('class', 'rname').attr('x', 0).attr('y', 92).text((d) => d.name);
// 背景の帯(目標までの範囲を薄く)
rows.append('rect').attr('x', x(0)).attr('y', 40).attr('height', 96).attr('rx', 8)
  .attr('width', (d) => x(d.target) - x(0)).attr('fill', '#e3ecf5');
const actual = rows.append('rect').attr('class', 'actual').attr('x', x(0)).attr('y', 66).attr('height', 44).attr('rx', 4)
  .attr('fill', COLORS.blue).attr('width', 0);
// 目標の縦線
rows.append('line').attr('x1', (d) => x(d.target)).attr('x2', (d) => x(d.target)).attr('y1', 30).attr('y2', 146)
  .attr('stroke', '#0b2545').attr('stroke-width', 6);
rows.append('text').attr('class', 'tlab').attr('x', (d) => x(d.target) + 12).attr('y', 30)
  .text((d) => `目標 ${d.target.toFixed(1)}%`);
const aLab = rows.append('text').attr('class', 'alab').attr('y', 100).text((d) => `実績 ${d.actual}%`);
// 届かなかった分
const gap = rows.append('g').attr('class', 'gap').attr('opacity', 0);
gap.append('line').attr('x1', (d) => x(d.actual)).attr('x2', (d) => x(d.target)).attr('y1', 170).attr('y2', 170)
  .attr('stroke', '#a0442a').attr('stroke-width', 3).attr('marker-end', null);
gap.append('text').attr('class', 'gaplab').attr('x', (d) => (x(d.actual) + x(d.target)) / 2).attr('y', 196).attr('text-anchor', 'middle')
  .text((d) => `あと ${(d.target - d.actual).toFixed(1)} ポイント`);

// 次の計画(FUSION30)の目標を重ねる
const next = rows.append('g').attr('class', 'next').attr('opacity', 0);
next.each(function (d) {
  const g = d3.select(this);
  [[d.f28, '2028年度', `${d.f28}%`], [d.f30, '2030年度', d.f30txt]].forEach(([v, when, txt], k) => {
    g.append('line').attr('x1', x(v)).attr('x2', x(v)).attr('y1', 40).attr('y2', 136)
      .attr('stroke', COLORS.orange).attr('stroke-width', 4).attr('stroke-dasharray', '6 5');
    g.append('text').attr('class', 'nlab').attr('x', x(v) + 8).attr('y', k ? 160 : 160).attr('fill', '#a8541f')
      .attr('text-anchor', k ? 'start' : 'end').attr('dx', k ? 0 : -16).text(`${when} ${txt}`);
  });
});

rows.on('pointermove', (e, d) => tip.show(e, `<b>${d.name}</b><br>FUSION25 の目標 ${d.target.toFixed(1)}%<br>2025年度の実績 ${d.actual}%`
  + `<br><span class="k">FUSION30: 2028年度 ${d.f28}%、2030年度 ${d.f30txt}</span>`))
  .on('pointerleave', () => tip.hide());

const toggle = slide.querySelector('.next-toggle');
toggle.addEventListener('click', () => {
  const on = toggle.getAttribute('aria-pressed') !== 'true';
  toggle.setAttribute('aria-pressed', on);
  next.transition().duration(reduceMotion ? 0 : 400).attr('opacity', on ? 1 : 0);
  gap.transition().duration(reduceMotion ? 0 : 400).attr('opacity', on ? 0 : 1);
});

registerSlide('s07', {
  enter() {
    toggle.setAttribute('aria-pressed', 'false');
    next.attr('opacity', 0); gap.attr('opacity', 0);
    const d0 = reduceMotion ? 0 : 1100;
    actual.attr('width', 0).transition().delay(reduceMotion ? 0 : 500).duration(d0).ease(d3.easeCubicOut)
      .attr('width', (d) => x(d.actual) - x(0));
    aLab.attr('x', x(0) + 16).attr('opacity', 0).transition().delay(reduceMotion ? 0 : 500).duration(d0).ease(d3.easeCubicOut)
      .attr('x', (d) => x(d.actual) - 16).attr('text-anchor', 'end').attr('opacity', 1);
    gap.transition().delay(reduceMotion ? 0 : 1700).duration(reduceMotion ? 0 : 400).attr('opacity', 1);
    gsap.fromTo(slide.querySelectorAll('.reveal'), { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: reduceMotion ? 0 : 0.6, stagger: reduceMotion ? 0 : 0.08 });
  },
  leave() { tip.hide(); },
});
