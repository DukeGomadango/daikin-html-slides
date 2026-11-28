// ===== 2枚目: 100マスのワッフル図。売上(または営業利益)の何マスが空調か =====
import * as d3 from 'd3';
import { gsap } from 'gsap';
import { registerSlide, reduceMotion } from './deck.js';
import { makeTip, COLORS, oku } from './tip.js';

const slide = document.getElementById('s02');
const tip = makeTip(slide);

// 決算短信 2026年3月期(百万円)。マス数は構成比を四捨五入(分析)
const SEG = [
  { key: 'ac', name: '空調・冷凍機', color: COLORS.blue, sales: 4621131, salesYoy: '+5.4%', op: 376991, opYoy: '+7.4%', cells: { sales: 92, op: 91 } },
  { key: 'chem', name: '化学', color: COLORS.orange, sales: 281469, salesYoy: '+7.0%', op: 33089, opYoy: '−28.3%', cells: { sales: 6, op: 8 } },
  { key: 'other', name: 'その他(油機・特機・電子)', color: COLORS.purple, sales: 112435, salesYoy: '+7.3%', op: 4925, opYoy: '+8.4%', cells: { sales: 2, op: 1 } },
];
const SALES_TOTAL = 5015036, OP_SUM = 415005;
const pct = (v, t) => `${(v / t * 100).toFixed(1)}%`;

const SIZE = 64, GAP = 8;
const svg = d3.select(slide.querySelector('.waffle'))
  .attr('viewBox', `0 0 ${10 * (SIZE + GAP)} ${10 * (SIZE + GAP)}`);
const cells = svg.selectAll('rect').data(d3.range(100)).join('rect')
  .attr('x', (i) => (i % 10) * (SIZE + GAP))
  .attr('y', (i) => Math.floor(i / 10) * (SIZE + GAP))
  .attr('width', SIZE).attr('height', SIZE).attr('rx', 8)
  .attr('fill', '#dbe5ef');

let metric = 'sales';
function owner(i) {
  let n = 0;
  for (const s of SEG) { n += s.cells[metric]; if (i < n) return s; }
  return SEG[SEG.length - 1];
}
function paint(animate) {
  cells.interrupt()
    .transition().duration(animate && !reduceMotion ? 400 : 0)
    .delay((i) => (animate && !reduceMotion ? i * 12 : 0))
    .attr('fill', (i) => owner(i).color)
    .attr('opacity', 1);
  slide.querySelectorAll('.seg').forEach((row) => {
    const s = SEG.find((x) => x.key === row.dataset.key);
    row.querySelector('.cells').textContent = `${s.cells[metric]}マス`;
    row.querySelector('.share').textContent = metric === 'sales' ? pct(s.sales, SALES_TOTAL) : pct(s.op, OP_SUM);
  });
  slide.querySelector('.metric-note').textContent = metric === 'sales'
    ? '売上 5兆150億円を100マスに分けた。1マス = 約500億円'
    : '営業利益(セグメントの合計 4,150億円)を100マスに分けた。化学は売上の5.6%だが、利益では8%を占める';
}
function highlight(key) {
  cells.attr('opacity', (i) => (!key || owner(i).key === key ? 1 : 0.18));
  slide.querySelectorAll('.seg').forEach((r) => r.classList.toggle('on', r.dataset.key === key));
}
function tipHtml(s) {
  return `<b>${s.name}</b><br>売上 ${oku(s.sales)}(${s.salesYoy})・構成比 ${pct(s.sales, SALES_TOTAL)}`
    + `<br>営業利益 ${oku(s.op)}(${s.opYoy})<br><span class="k">営業利益率 ${(s.op / s.sales * 100).toFixed(1)}%</span>`;
}
cells.on('pointermove', (e, i) => { const s = owner(i); highlight(s.key); tip.show(e, tipHtml(s)); })
  .on('pointerleave', () => { highlight(null); tip.hide(); });
slide.querySelectorAll('.seg').forEach((row) => {
  const s = SEG.find((x) => x.key === row.dataset.key);
  row.addEventListener('pointerenter', () => highlight(s.key));
  row.addEventListener('pointerleave', () => highlight(null));
  row.addEventListener('focus', () => highlight(s.key));
  row.addEventListener('blur', () => highlight(null));
});
slide.querySelectorAll('[data-metric]').forEach((b) => b.addEventListener('click', () => {
  metric = b.dataset.metric;
  slide.querySelectorAll('[data-metric]').forEach((x) => x.setAttribute('aria-pressed', x === b));
  paint(true);
}));

registerSlide('s02', {
  enter() {
    metric = 'sales';
    slide.querySelectorAll('[data-metric]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.metric === 'sales'));
    cells.attr('fill', '#dbe5ef');
    paint(true);
    gsap.fromTo(slide.querySelectorAll('.reveal'), { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: reduceMotion ? 0 : 0.6, stagger: reduceMotion ? 0 : 0.08 });
  },
  leave() { tip.hide(); },
});
