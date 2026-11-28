// ===== おわりに: お礼、素材と出典、画像の利用条件 =====
import { gsap } from 'gsap';
import { registerSlide, reduceMotion } from './deck.js';

const slide = document.getElementById('end');
slide.querySelector('.to-top').addEventListener('click', () => { location.hash = '#1'; });

registerSlide('end', {
  enter() {
    const d = (v) => (reduceMotion ? 0 : v);
    gsap.fromTo(slide.querySelectorAll('.copy .reveal'), { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: d(0.7), stagger: d(0.12) });
    gsap.fromTo(slide.querySelectorAll('.card'), { opacity: 0, x: 40 }, { opacity: 1, x: 0, duration: d(0.6), stagger: d(0.18), delay: d(0.4) });
  },
});
