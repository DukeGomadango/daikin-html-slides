// ===== 売上の流れ: 地域 → 連結売上 → 事業 → 営業利益・費用 のサンキー図(d3-sankey) =====
// 練習 html-slides-practice/09-sankey から持ち込んだ。
// 地域と事業は「連結売上」の1点でつなぐだけ。地域ごとの事業の内訳は報告書にないので、地域から事業へ直接の帯は描かない。
import * as d3 from 'd3';
import { sankey, sankeyLinkHorizontal } from 'd3-sankey';
import { gsap } from 'gsap';
import { registerSlide, reduceMotion } from './deck.js';
import { makeTip, COLORS, oku } from './tip.js';

const slide = document.getElementById('sflow');
const tip = makeTip(slide);

/* ---------- データ(百万円。報告書の決算短信の表から。構成比・前期比・利益率は報告書の分析値) ---------- */
const CONSOLIDATED = { sales: 5015036, op: 414991 };
const REGIONS = [   // 報告書「Customer(顧客・市場)」の地域別の表。並びは金額の大きい順
  { id: 'us', name: '米国', v: 1786513, share: '35.6%', yoy: '+9.2%' },
  { id: 'eu', name: '欧州', v: 857796, share: '17.1%', yoy: '+10.0%' },
  { id: 'jp', name: '日本', v: 809636, share: '16.1%', yoy: '+3.1%' },
  { id: 'asia', name: 'アジア・オセアニア', v: 711228, share: '14.2%', yoy: '−1.7%' },
  { id: 'cn', name: '中国', v: 471917, share: '9.4%', yoy: '−4.5%' },
  { id: 'other', name: 'その他', v: 377943, share: '7.5%', yoy: '+13.3%' },
];
const SEGMENTS = [  // 報告書「Profession(事業内容と業務内容)」のセグメントの表
  { id: 'ac', name: '空調・冷凍機', sales: 4621131, op: 376991, share: '92.1%', margin: '8.2%', yoy: '+5.4%', opYoy: '+7.4%', color: COLORS.blue },
  { id: 'chem', name: '化学', sales: 281469, op: 33089, share: '5.6%', margin: '11.8%', yoy: '+7.0%', opYoy: '−28.3%', color: COLORS.orange },
  { id: 'misc', name: 'その他', sub: '油機・特機・電子システム', sales: 112435, op: 4925, share: '2.2%', margin: '4.4%', yoy: '+7.3%', opYoy: '+8.4%', color: COLORS.purple },
];
const C = { region: COLORS.grey, hub: '#6f8299', op: '#0b2545', cost: '#c9d6e3' };

/* ---------- 配置 ---------- */
const W = 1300, H = 600;
const nodes = [
  ...REGIONS.map((d) => ({ id: d.id, kind: 'region', d })),
  { id: 'hub', kind: 'hub' },
  ...SEGMENTS.map((d) => ({ id: d.id, kind: 'segment', d })),
  { id: 'op', kind: 'op' },
  { id: 'cost', kind: 'cost' },
];
const links = [
  ...REGIONS.map((r) => ({ source: r.id, target: 'hub', value: r.v })),
  ...SEGMENTS.map((s) => ({ source: 'hub', target: s.id, value: s.sales })),
  ...SEGMENTS.map((s) => ({ source: s.id, target: 'op', value: s.op })),
  ...SEGMENTS.map((s) => ({ source: s.id, target: 'cost', value: s.sales - s.op })),
];
const layout = sankey().nodeId((d) => d.id).nodeWidth(22).nodePadding(40)
  .nodeSort(null)   // 並びは配列の順(大きい順)のまま
  .extent([[250, 56], [W - 260, H - 30]]);
const graph = layout({ nodes, links });
// 化学のラベル(ノードの上)が空調・冷凍機のノードにかからないよう、空調・冷凍機を少し上へずらして帯を引き直す
const acNode = graph.nodes.find((n) => n.id === 'ac');
acNode.y0 -= 30; acNode.y1 -= 30;
layout.update(graph);
const opTotal = d3.sum(SEGMENTS, (s) => s.op);
const costTotal = d3.sum(SEGMENTS, (s) => s.sales - s.op);

const nodeColor = (n) => ({ region: C.region, hub: C.hub, op: C.op, cost: C.cost }[n.kind] ?? n.d.color);
// 帯の色は意味で付ける: 地域=灰、事業へ=事業の色、利益=紺、費用=事業の色を薄く
const linkColor = (l) => {
  if (l.target.id === 'hub') return C.region;
  if (l.target.id === 'op') return C.op;
  return l.target.kind === 'segment' ? l.target.d.color : l.source.d.color;
};
const baseOpacity = (l) => (l.target.id === 'op' ? 0.7 : l.target.id === 'cost' ? 0.25 : 0.5);

const svg = d3.select(slide.querySelector('.sankey')).attr('viewBox', `0 0 ${W} ${H}`);
// 空いているところを押したら選択を外す
svg.append('rect').attr('width', W).attr('height', H).attr('fill', 'transparent').on('click', () => select(null));

// 流れ込む演出は、帯の群れを包む切り抜きの幅を左から広げる(太い帯を dasharray で伸ばすと先端が斜めに切れる)
const clipRect = svg.append('clipPath').attr('id', 'sflow-clip').append('rect').attr('height', H).attr('width', W);
const linkSel = svg.append('g').attr('clip-path', 'url(#sflow-clip)')
  .selectAll('path').data(graph.links).join('path')
  .attr('class', 'link')
  .attr('d', sankeyLinkHorizontal())
  .attr('stroke', linkColor)
  .attr('stroke-width', (l) => Math.max(1.5, l.width))
  .attr('stroke-opacity', baseOpacity);

const linkTip = (l) => {
  const s = l.source, t = l.target;
  if (t.id === 'hub') return `<span class="k">${s.d.name} → 連結売上</span><br><b>${oku(l.value)}</b><br><span class="k">構成比 ${s.d.share}・前期比 ${s.d.yoy}</span>`;
  if (s.id === 'hub') return `<span class="k">連結売上 → ${t.d.name}</span><br><b>${oku(l.value)}</b><br><span class="k">構成比 ${t.d.share}</span>`;
  if (t.id === 'op') return `<span class="k">${s.d.name} → 営業利益</span><br><b>${oku(l.value)}</b><br><span class="k">営業利益率 ${s.d.margin}</span>`;
  return `<span class="k">${s.d.name} → 費用(売上−営業利益)</span><br><b>${oku(l.value)}</b>`;
};
linkSel
  .on('pointermove', (e, l) => { highlight([l]); tip.show(e, linkTip(l)); })
  .on('pointerleave', () => { highlight(selected ? connected(selected) : null); tip.hide(); })
  .on('click', (e) => e.stopPropagation());

const pickable = (n) => n.kind === 'region' || n.kind === 'segment';
const nodeSel = svg.append('g').selectAll('g').data(graph.nodes).join('g')
  .attr('class', (n) => `node ${n.kind}`)
  .attr('tabindex', (n) => (pickable(n) ? 0 : null))
  .attr('role', (n) => (pickable(n) ? 'button' : null))
  .attr('aria-label', (n) => (pickable(n) ? `${n.kind === 'segment' ? '事業 ' : '地域 '}${n.d.name}の内訳` : null))
  .attr('data-label', (n) => (pickable(n) ? n.d.name : null));
nodeSel.append('rect').attr('class', 'bar')
  .attr('x', (n) => n.x0).attr('y', (n) => n.y0)
  .attr('width', (n) => n.x1 - n.x0).attr('height', (n) => Math.max(3, n.y1 - n.y0))
  .attr('rx', 3).attr('fill', nodeColor);
// ノードは細いので、当たり判定は広げる(原則8)。大きさはラベルを描いた後に fitHits で決める
nodeSel.filter(pickable).append('rect').attr('class', 'hit').attr('fill', 'transparent');

// ラベル: 地域は左、営業利益・費用は右、連結売上と事業はノードの上(細い「その他」は下)
nodeSel.append('text').attr('class', 'nlabel').each(function (n) {
  const t = d3.select(this);
  const mid = (n.y0 + n.y1) / 2;
  let name, value, x, y, anchor, extra;
  if (n.kind === 'region') { name = n.d.name; value = oku(n.value); x = n.x0 - 16; y = mid - 4; anchor = 'end'; }
  else if (n.kind === 'op') { name = '営業利益'; value = oku(CONSOLIDATED.op); extra = '売上の8.3%'; x = n.x1 + 16; y = mid - 16; anchor = 'start'; }
  else if (n.kind === 'cost') { name = '費用'; value = oku(costTotal); extra = '売上−営業利益'; x = n.x1 + 16; y = mid - 16; anchor = 'start'; }
  else if (n.kind === 'hub') { name = '連結売上'; value = oku(CONSOLIDATED.sales); x = (n.x0 + n.x1) / 2; y = n.y0 - 40; anchor = 'middle'; }
  else { name = n.d.name; value = oku(n.value); x = (n.x0 + n.x1) / 2; y = n.id === 'misc' ? n.y1 + 26 : n.y0 - 40; anchor = 'middle'; }
  t.attr('text-anchor', anchor);
  t.append('tspan').attr('class', 'name').attr('x', x).attr('y', y).text(name);
  t.append('tspan').attr('x', x).attr('dy', 28).text(value);
  if (extra) t.append('tspan').attr('class', 'sub').attr('x', x).attr('dy', 26).text(extra);
});
// 当たり判定はノードとラベルを両方覆う四角にする(ラベルを押しても選べる。間のすき間で背景に取られない)
function fitHits() {
  nodeSel.filter(pickable).each(function (n) {
    const g = d3.select(this);
    const b = this.querySelector('.nlabel').getBBox();
    const x0 = Math.min(n.x0 - 16, b.x - 6), x1 = Math.max(n.x1 + 16, b.x + b.width + 6);
    const y0 = Math.min(n.y0 - 6, (n.y0 + n.y1) / 2 - 18, b.y - 4), y1 = Math.max(n.y1 + 6, (n.y0 + n.y1) / 2 + 18, b.y + b.height + 4);
    g.select('.hit').attr('x', x0).attr('y', y0).attr('width', x1 - x0).attr('height', y1 - y0);
  });
}
fitHits();
document.fonts.ready.then(fitHits);   // Webフォントが届くと文字の幅が変わる

const connected = (n) => graph.links.filter((l) => l.source === n || l.target === n);
nodeSel.filter(pickable)
  .on('pointerenter', (e, n) => highlight(connected(n)))
  .on('pointerleave', () => highlight(selected ? connected(selected) : null))
  .on('click', (e, n) => { e.stopPropagation(); select(n); })
  .on('keydown', (e, n) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(n); } });

function highlight(list) {
  if (!list) { linkSel.attr('stroke-opacity', baseOpacity); return; }
  const on = new Set(list);
  linkSel.attr('stroke-opacity', (l) => (on.has(l) ? 0.9 : 0.07));
}

/* ---------- 右の説明欄 ---------- */
const side = slide.querySelector('.side');
let selected = null;
const sw = (c) => `<i style="background:${c}"></i>`;
function renderSide() {
  const n = selected;
  if (!n) {
    side.innerHTML = `
      <div class="title">2026年3月期(連結)</div>
      <div class="tile"><div class="k">連結売上</div><div class="v">${oku(CONSOLIDATED.sales)}</div></div>
      <div class="tile"><div class="k">${sw(C.op)}営業利益(売上の8.3%)</div><div class="v">${oku(CONSOLIDATED.op)}</div></div>
      <div class="hint">地域や事業を押すと、ここに内訳が出ます。</div>`;
  } else if (n.kind === 'segment') {
    const s = n.d;
    side.innerHTML = `
      <div class="title">${sw(s.color)}${s.name}</div>
      ${s.sub ? `<div class="hint">${s.sub}</div>` : ''}
      <div class="tile"><div class="k">売上(構成比 ${s.share}・前期比 ${s.yoy})</div><div class="v">${oku(s.sales)}</div></div>
      <div class="tile"><div class="k">営業利益(利益率 ${s.margin}・前期比 ${s.opYoy})</div><div class="v">${oku(s.op)}</div></div>
      <div class="hint">もう一度押すか、空いているところを押すと戻ります。</div>`;
  } else {
    const r = n.d;
    side.innerHTML = `
      <div class="title">${r.name}</div>
      <div class="tile"><div class="k">売上(構成比 ${r.share})</div><div class="v">${oku(r.v)}</div></div>
      <div class="tile"><div class="k">前期比</div><div class="v">${r.yoy}</div></div>
      <div class="hint">地域ごとの事業の内訳と利益は、報告書にないため出していません。</div>`;
  }
}
function select(n) {
  selected = n && selected !== n ? n : null;
  nodeSel.classed('selected', (d) => d === selected);
  highlight(selected ? connected(selected) : null);
  renderSide();
}

/* ---------- 表で見る ---------- */
slide.querySelector('.table-wrap').innerHTML = `
  <table class="data"><tr><th>地域</th><th>売上</th><th>構成比</th></tr>
    ${REGIONS.map((r) => `<tr><td>${r.name}</td><td>${oku(r.v)}</td><td>${r.share}</td></tr>`).join('')}
    <tr class="sum"><td>連結売上</td><td>${oku(CONSOLIDATED.sales)}</td><td>100%</td></tr></table>
  <table class="data"><tr><th>事業</th><th>売上</th><th>営業利益</th><th>利益率</th></tr>
    ${SEGMENTS.map((s) => `<tr><td>${s.name}</td><td>${oku(s.sales)}</td><td>${oku(s.op)}</td><td>${s.margin}</td></tr>`).join('')}
    <tr class="sum"><td>連結</td><td>${oku(CONSOLIDATED.sales)}</td><td>${oku(CONSOLIDATED.op)}</td><td>8.3%</td></tr></table>`;
const tableBtn = slide.querySelector('[data-table]');
function setTable(on) {
  slide.classList.toggle('show-table', on);
  tableBtn.setAttribute('aria-pressed', on);
  tableBtn.textContent = on ? '図で見る' : '表で見る';
  tip.hide();
}
tableBtn.addEventListener('click', () => setTable(!slide.classList.contains('show-table')));

/* ---------- 帯が左から右へ流れ込む演出 ---------- */
const WIPE = 2.0;   // 秒
const startX = d3.min(graph.nodes, (n) => n.x1);   // 地域のノードの右端から
const endX = d3.max(graph.nodes, (n) => n.x1);
const reach = (x) => ((x - startX) / (endX - startX)) * WIPE;   // 切り抜きがその x に届く時刻
const later = nodeSel.filter((n) => n.depth > 0);
// 終わりの状態を直接描く(動きを減らす設定・プレビュー・印刷。原則6)
function finish() {
  gsap.killTweensOf([clipRect.node(), ...later.nodes()]);
  clipRect.attr('width', W);
  later.attr('opacity', 1);
}
function play() {
  finish();
  if (reduceMotion) return;
  gsap.fromTo(clipRect.node(), { attr: { width: startX } },
    { attr: { width: endX }, duration: WIPE, ease: 'none', delay: 0.3, onComplete: () => clipRect.attr('width', W) });
  later.each(function (n) {
    gsap.fromTo(this, { opacity: 0 }, { opacity: 1, duration: 0.3, delay: 0.3 + Math.max(0, reach(n.x0) - 0.12) });
  });
}
slide.querySelector('[data-replay]').addEventListener('click', play);
addEventListener('beforeprint', finish);
renderSide();

registerSlide('sflow', {
  enter() {
    select(null);
    setTable(false);
    gsap.fromTo(slide.querySelectorAll('.reveal'), { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: reduceMotion ? 0 : 0.6, stagger: reduceMotion ? 0 : 0.08 });
    play();
  },
  leave() { tip.hide(); finish(); },
});
