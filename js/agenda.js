// ===== アジェンダ: 5つの章。押すとその章の最初のスライドへ飛ぶ =====
import { gsap } from 'gsap';
import { registerSlide, reduceMotion, jumpToChapter } from './deck.js';

const slide = document.getElementById('agenda');
const CHAPTERS = [
  { q: '何の会社か', a: 'ほぼ空調だけの会社。冷媒とエアコンで育った', ids: ['s02', 's03'] },
  { q: 'どこで稼ぐか', a: '売上の8割以上が日本の外。買収で世界に広げた', ids: ['s04', 's05'] },
  { q: '稼ぐ力は', a: '売上は伸びたが、利益率は目標とライバルに届かない', ids: ['sflow', 's06', 's07', 's08'] },
  { q: '働く場として', a: '仕事の流れ、4P、海外に出る道と待遇', ids: ['s09', 's4p', 's10'] },
  { q: 'これから', a: 'ソリューションとデータセンターで、利益率の壁に挑む', ids: ['s11', 's12', 's13'] },
];

const all = [...document.querySelectorAll('#deck .slide')];
const pageOf = (id) => all.findIndex((s) => s.id === id) + 1;
const box = slide.querySelector('.chapters');
CHAPTERS.forEach((c, i) => {
  const pages = c.ids.map(pageOf);
  const b = document.createElement('button');
  b.className = 'chapter';
  b.dataset.label = `${i + 1}. ${c.q}`;
  b.innerHTML = `<span class="dot">${i + 1}</span><span class="pages">${pages[0]}〜${pages[pages.length - 1]}枚目</span>
    <span class="q">${c.q}</span><span class="a">${c.a}</span>`;
  b.addEventListener('click', () => jumpToChapter(pages[0] - 1, b.querySelector('.q')));
  box.appendChild(b);
});

const route = slide.querySelector('.route path');
registerSlide('agenda', {
  enter() {
    const d = (v) => (reduceMotion ? 0 : v);
    gsap.fromTo(slide.querySelectorAll('.reveal'), { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: d(0.6), stagger: d(0.08) });
    const len = route.getTotalLength();
    gsap.fromTo(route, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: d(1.4), delay: d(0.3), ease: 'power2.inOut' });
    gsap.fromTo(box.querySelectorAll('.chapter'), { opacity: 0, y: 40 },
      { opacity: 1, y: 0, duration: d(0.5), stagger: d(0.22), delay: d(0.4), ease: 'back.out(1.6)' });
  },
});
