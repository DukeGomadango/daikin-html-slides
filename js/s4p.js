// ===== 4P: 理念・仕事・人・待遇の4マス。押したマスが広がり、2項目ずつ開く =====
import { gsap } from 'gsap';
import { registerSlide, reduceMotion } from './deck.js';

const slide = document.getElementById('s4p');
const TAG = { fact: '事実', news: '報道', second: '二次情報', analysis: '分析' };
const P = [
  { key: 'Philosophy', ja: '理念と戦略', color: '#7a5bc7',
    one: '「挑戦・チームワーク・結果」を掲げ、いまは稼ぐ力の立て直しへ',
    items: [
      { h: '理念', t: '行動指針「PCM Behaviors」の3本柱は、挑戦・成長し続ける/真の信頼関係・チームワークを築く/結果にこだわる。経営の基本に「人を基軸におく経営」を置く。', tags: ['fact'], src: '公式の採用ページ' },
      { h: '戦略', t: '前の計画(FUSION25)は利益率とROEの目標に届かず、FUSION30で「稼ぐ力の再強化」へ。2030年度に営業利益率12%超、ソリューション比率40%をめざす。', tags: ['news'], src: 'マイナビニュース(2026年5月14日)' },
    ] },
  { key: 'Profession', ja: '事業と仕事', color: '#0097e0',
    one: '売上の92%が空調。研究からサービスまで、1つの製品で仕事がつながる',
    items: [
      { h: '事業', t: '空調・冷凍機が売上の92.1%、営業利益の約91%。残りは化学(5.6%)と、油機・特機・電子システム(2.2%)。', tags: ['fact', 'analysis'], src: '決算短信。比率は分析' },
      { h: '入口', t: 'OPEN採用は入社後の面談で配属を決め、WILL採用は入社前に職種を確約する。両方の併願はできず、処遇とキャリア形成に違いはないと公式は説明する。', tags: ['fact'], src: '公式の採用ページ・FAQ' },
    ] },
  { key: 'People', ja: '人と風土', color: '#e07b39',
    one: '毎年約350人が入り、長く働く。異動は定期のローテーションではない',
    items: [
      { h: '人', t: '提出会社の平均年齢は41.2歳、平均勤続は16.6年。新卒は2024〜2026年に、年340〜351名を採用。', tags: ['fact'], src: '有価証券報告書・募集要項(画面で確認)' },
      { h: '異動と海外', t: '一定期間ごとのローテーション制度はなく、育成方針と部門のニーズで異動する。自己申告の機会がある。海外拠点実践研修の経験者から、100名以上が基幹職になった。', tags: ['fact'], src: '公式FAQ・採用ページ' },
    ] },
  { key: 'Privilege', ja: '制度と待遇', color: '#1b6e4b',
    one: '給与・休日・育休は数字で確かめられる(次のスライド)。残業の公式値は確認できず',
    items: [
      { h: '住まいと働き方', t: '独身寮・社宅は学部卒で10年まで、個人負担は月1万円前後。フレックスタイム制と裁量労働制がある。', tags: ['fact'], src: '公式の募集要項・FAQ' },
      { h: '長く働く', t: '2024年に定年を60歳から65歳へ延ばし、再雇用は希望者全員70歳まで。一方、残業時間と有給取得率の公式値は確認できなかった。', tags: ['fact'], src: '公式の採用ページ、有価証券報告書の抜粋' },
    ] },
];

const grid = slide.querySelector('.grid4');
const GW = 1000, GH = 780, GAP = 22, TW = (GW - GAP) / 2, TH = (GH - GAP) / 2;
const home = (i) => ({ left: (i % 2) * (TW + GAP), top: Math.floor(i / 2) * (TH + GAP), width: TW, height: TH });
const tiles = P.map((p, i) => {
  const el = document.createElement('button');
  el.className = 'ptile';
  el.dataset.label = `${p.key}(${p.ja})`;
  el.style.setProperty('--c', p.color);
  el.setAttribute('aria-expanded', 'false');
  el.innerHTML = `
    <div class="head"><span class="big">${p.key[0]}</span><span class="rest">${p.key.slice(1)}</span><span class="ja">${p.ja}</span></div>
    <div class="one">${p.one}</div>
    <div class="det">${p.items.map((it, k) => `
      <div class="item"><div class="n">${k + 1}</div><div>
        <div class="h">${it.h}</div><p>${it.t}</p>
        <div class="s">${it.tags.map((t) => `<span class="tag ${t}">${TAG[t]}</span>`).join('')}${it.src}</div>
      </div></div>`).join('')}
      <div class="close">押すと4つに戻る</div>
    </div>`;
  gsap.set(el, home(i));
  el.addEventListener('click', () => (open === i ? close() : openTile(i)));
  grid.appendChild(el);
  return el;
});

let open = -1;
const dur = (v) => (reduceMotion ? 0 : v);
function openTile(i) {
  open = i;
  tiles.forEach((t, k) => {
    t.setAttribute('aria-expanded', k === i);
    t.classList.toggle('open', k === i);
    if (k === i) {
      t.style.zIndex = 2;
      gsap.to(t, { left: 0, top: 0, width: GW, height: GH, duration: dur(0.55), ease: 'power3.inOut' });
      gsap.fromTo(t.querySelectorAll('.item, .close'), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: dur(0.4), stagger: dur(0.12), delay: dur(0.35) });
    } else {
      t.style.zIndex = 1;
      gsap.to(t, { ...home(k), opacity: 0, duration: dur(0.3) });
    }
  });
}
function close() {
  open = -1;
  tiles.forEach((t, k) => {
    t.setAttribute('aria-expanded', 'false');
    t.classList.remove('open');
    gsap.to(t, { ...home(k), opacity: 1, duration: dur(0.5), ease: 'power3.inOut', onComplete: () => { t.style.zIndex = ''; } });
  });
}

registerSlide('s4p', {
  enter() {
    open = -1;
    tiles.forEach((t, k) => { t.classList.remove('open'); t.setAttribute('aria-expanded', 'false'); gsap.set(t, { ...home(k), zIndex: '' }); });
    gsap.fromTo(slide.querySelectorAll('.reveal'), { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: dur(0.6), stagger: dur(0.08) });
    gsap.fromTo(tiles, { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: dur(0.5), stagger: dur(0.12), delay: dur(0.3), ease: 'back.out(1.5)' });
  },
});
