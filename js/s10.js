// ===== 10枚目: 海外拠点実践研修 累計503名のアイソタイプ(1人形 = 10人)と、待遇の数値タイル =====
import * as d3 from 'd3';
import { gsap } from 'gsap';
import { registerSlide, reduceMotion } from './deck.js';
import { makeTip, COLORS } from './tip.js';

const slide = document.getElementById('s10');
const tip = makeTip(slide);

const TOTAL = 503, PER = 10, COLS = 13;
const n = Math.ceil(TOTAL / PER);            // 51個(最後の1個は3割だけ塗る)
const CW = 58, CH = 92;
const svg = d3.select(slide.querySelector('.iso')).attr('viewBox', `0 0 ${COLS * CW} ${Math.ceil(n / COLS) * CH}`);
svg.append('defs').html(`
  <symbol id="person" viewBox="0 0 40 72"><circle cx="20" cy="11" r="10"/><path d="M4 70V36q0-12 16-12t16 12v34z"/></symbol>
  <clipPath id="part"><rect x="0" y="0" width="${0.3 * 40}" height="72"/></clipPath>`);
const people = svg.selectAll('g.p').data(d3.range(n)).join('g').attr('class', 'p')
  .attr('transform', (i) => `translate(${(i % COLS) * CW + 10},${Math.floor(i / COLS) * CH + 8})`);
people.append('use').attr('href', '#person').attr('width', 40).attr('height', 72).attr('fill', '#dbe5ef');
people.filter((i) => i === n - 1).append('use').attr('href', '#person').attr('width', 40).attr('height', 72)
  .attr('class', 'fill-part').attr('fill', COLORS.blue).attr('clip-path', 'url(#part)').attr('opacity', 0);
people.filter((i) => i < n - 1).append('use').attr('href', '#person').attr('width', 40).attr('height', 72)
  .attr('class', 'fill').attr('fill', COLORS.blue).attr('opacity', 0);
people.append('rect').attr('width', 40).attr('height', 72).attr('fill', 'transparent');
people.on('pointermove', (e, i) => tip.show(e, i < n - 1
  ? `<b>${i * PER + 1}〜${(i + 1) * PER}人目</b><br><span class="k">人形1つ = 10人</span>`
  : '<b>501〜503人目</b><br><span class="k">最後の人形は3人分だけ塗っている</span>'))
  .on('pointerleave', () => tip.hide());

const counter = slide.querySelector('.iso-count b');
registerSlide('s10', {
  enter() {
    const dur = reduceMotion ? 0 : 1.6;
    svg.selectAll('.fill, .fill-part').interrupt().attr('opacity', 0)
      .transition().delay((i) => (reduceMotion ? 0 : 400 + i * 28)).duration(reduceMotion ? 0 : 200).attr('opacity', 1);
    const o = { v: 0 };
    gsap.fromTo(o, { v: 0 }, { v: TOTAL, duration: dur, delay: reduceMotion ? 0 : 0.4, ease: 'none',
      onUpdate: () => { counter.textContent = Math.round(o.v); } });
    gsap.fromTo(slide.querySelectorAll('.reveal'), { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: reduceMotion ? 0 : 0.6, stagger: reduceMotion ? 0 : 0.08 });
    gsap.fromTo(slide.querySelectorAll('.tile'), { opacity: 0, y: 30 },
      { opacity: 1, y: 0, duration: reduceMotion ? 0 : 0.5, stagger: reduceMotion ? 0 : 0.12, delay: reduceMotion ? 0 : 1.6 });
  },
  leave() { tip.hide(); },
});
