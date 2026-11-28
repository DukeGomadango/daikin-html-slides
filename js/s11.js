// ===== 11枚目: FUSION30。ソリューション比率の推移と、5年間の投資の面積比 =====
import * as d3 from 'd3';
import { gsap } from 'gsap';
import { registerSlide, reduceMotion } from './deck.js';
import { makeTip, COLORS } from './tip.js';

const slide = document.getElementById('s11');
const tip = makeTip(slide);

/* ---------- 左: 空調事業に占めるソリューションの比率(報道) ---------- */
const STEPS = [
  { when: 'いま', v: 28 }, { when: '2028年度', v: 34, goal: true }, { when: '2030年度', v: 40, goal: true },
];
{
  const Wd = 760, Ht = 600, M = { t: 40, r: 30, b: 80, l: 80 };
  const svg = d3.select(slide.querySelector('.ratio')).attr('viewBox', `0 0 ${Wd} ${Ht}`);
  svg.append('defs').html(`<pattern id="hatch11" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="12" height="12" fill="#ffffff"/><rect width="5" height="12" fill="${COLORS.blue}" opacity=".55"/></pattern>`);
  const x = d3.scaleBand().domain(STEPS.map((d) => d.when)).range([M.l, Wd - M.r]).padding(0.35);
  const y = d3.scaleLinear().domain([0, 50]).range([Ht - M.b, M.t]);
  [0, 10, 20, 30, 40, 50].forEach((t) => {
    svg.append('line').attr('x1', M.l).attr('x2', Wd - M.r).attr('y1', y(t)).attr('y2', y(t)).attr('stroke', t ? '#d5e1ec' : '#9fb3c8');
    svg.append('text').attr('class', 'ylab').attr('x', M.l - 12).attr('y', y(t) + 8).attr('text-anchor', 'end').text(`${t}%`);
  });
  STEPS.forEach((d) => svg.append('text').attr('class', 'xlab').attr('x', x(d.when) + x.bandwidth() / 2).attr('y', Ht - M.b + 44)
    .attr('text-anchor', 'middle').text(d.when));
  const bars = svg.selectAll('rect.b').data(STEPS).join('rect').attr('class', 'b')
    .attr('x', (d) => x(d.when)).attr('width', x.bandwidth()).attr('rx', 4)
    .attr('fill', (d) => (d.goal ? 'url(#hatch11)' : COLORS.blue))
    .attr('stroke', (d) => (d.goal ? COLORS.blue : 'none')).attr('stroke-width', 2)
    .attr('y', y(0)).attr('height', 0);
  const labs = svg.selectAll('text.v').data(STEPS).join('text').attr('class', 'val')
    .attr('x', (d) => x(d.when) + x.bandwidth() / 2).attr('text-anchor', 'middle').attr('y', y(0) - 14).attr('opacity', 0)
    .text((d) => `${d.v}%`);
  bars.on('pointermove', (e, d) => tip.show(e, `<b>${d.when}</b><br>ソリューションの比率 ${d.v}%${d.goal ? '(目標)' : ''}<br><span class="k">空調事業に占める割合。報道(マイナビニュース 2026-05-14)</span>`))
    .on('pointerleave', () => tip.hide());
  slide._ratio = () => {
    bars.interrupt().attr('y', y(0)).attr('height', 0)
      .transition().delay((d, i) => (reduceMotion ? 0 : 400 + i * 350)).duration(reduceMotion ? 0 : 700).ease(d3.easeCubicOut)
      .attr('y', (d) => y(d.v)).attr('height', (d) => y(0) - y(d.v));
    labs.interrupt().attr('opacity', 0).attr('y', y(0) - 14)
      .transition().delay((d, i) => (reduceMotion ? 0 : 400 + i * 350)).duration(reduceMotion ? 0 : 700).ease(d3.easeCubicOut)
      .attr('opacity', 1).attr('y', (d) => y(d.v) - 14);
  };
}

/* ---------- 右: 5年間の投資(面積が金額に比例する正方形) ---------- */
const INV = [
  { name: '設備投資', v: 1.3, txt: '1.3兆円', color: COLORS.blue },
  { name: '研究開発・デジタル', v: 1.2, txt: '1.2兆円', color: COLORS.purple },
  { name: 'M&A', v: 0.5, txt: '5,000億円以上', color: COLORS.orange, atLeast: true },
];
{
  const Wd = 860, Ht = 520;
  const svg = d3.select(slide.querySelector('.invest')).attr('viewBox', `0 0 ${Wd} ${Ht}`);
  const side = (v) => Math.sqrt(v) * 240;    // 1兆円 = 240×240
  let cx = 10;
  const g = svg.selectAll('g').data(INV).join('g').each((d) => { d.s = side(d.v); d.x = cx; cx += d.s + 24; });
  g.attr('transform', (d) => `translate(${d.x},${Ht - 130 - d.s})`);
  g.append('rect').attr('class', 'sq').attr('width', (d) => d.s).attr('height', (d) => d.s).attr('rx', 6)
    .attr('fill', (d) => d.color).attr('stroke', (d) => (d.atLeast ? d.color : 'none'))
    .attr('stroke-dasharray', (d) => (d.atLeast ? '8 6' : null));
  // 「以上」は、外側に点線の枠を足して「まだ大きくなりうる」ことを示す
  g.filter((d) => d.atLeast).append('rect').attr('x', -10).attr('y', -10).attr('width', (d) => d.s + 20).attr('height', (d) => d.s + 20)
    .attr('rx', 8).attr('fill', 'none').attr('stroke', COLORS.orange).attr('stroke-width', 3).attr('stroke-dasharray', '8 6');
  g.append('text').attr('class', 'iname').attr('y', (d) => d.s + 46).text((d) => d.name);
  g.append('text').attr('class', 'ival').attr('y', (d) => d.s + 88).text((d) => d.txt);
  g.on('pointermove', (e, d) => tip.show(e, `<b>${d.name}</b> ${d.txt}<br><span class="k">2026〜2030年度の5年間。報道(マイナビニュース)</span>`))
    .on('pointerleave', () => tip.hide());
  slide._invest = () => {
    g.select('.sq').interrupt().attr('transform', (d) => `translate(${d.s / 2},${d.s}) scale(0.01) translate(${-d.s / 2},${-d.s})`)
      .transition().delay((d, i) => (reduceMotion ? 0 : 1500 + i * 250)).duration(reduceMotion ? 0 : 700).ease(d3.easeBackOut)
      .attr('transform', (d) => `translate(${d.s / 2},${d.s}) scale(1) translate(${-d.s / 2},${-d.s})`);
  };
}

registerSlide('s11', {
  enter() {
    slide._ratio();
    slide._invest();
    gsap.fromTo(slide.querySelectorAll('.reveal'), { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: reduceMotion ? 0 : 0.6, stagger: reduceMotion ? 0 : 0.08 });
  },
  leave() { tip.hide(); },
});
