// ===== 3枚目: 100年の道。町工場 → 工場 → 世界へ、道ぞいの建物と人が育っていく =====
// 道は細い路地から幹線道路へ太くなり、2006年・2012年で海外へ枝分かれする。
// カメラは道の中央を進む(左右に振らない)。ドラッグやホイールで道を前後に進める。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gsap } from 'gsap';
import { registerSlide, reduceMotion } from './deck.js';

const slide = document.getElementById('s03');
const canvas = slide.querySelector('.stage');
const W = 1240, H = 1080;

const ERAS = [
  { name: '冷媒・冷凍機', color: '#7a5bc7' },
  { name: 'エアコン', color: '#e07b39' },
  { name: '空調への集中と海外', color: '#0097e0' },
  { name: '次の100年', color: '#1b6e4b' },
];
const TAG = { fact: '事実', second: '二次情報', news: '報道' };
// crowd: 建物の前に立つ人形の数。数字の根拠があるのは 1924(15人)と 2024・2026 だけで、途中はイメージ
const EV = [
  { y: '1924', t: '大阪で創業', era: 0, tags: ['fact', 'second'], crowd: 15,
    people: { txt: '創業時は15人', tag: 'second' },
    b: '合資会社大阪金属工業所として創業。航空機用ラジエーターチューブを作る町工場で、創業時は15人だった(15人は会長の振り返り)。' },
  { y: '1930年代', t: '冷媒(フロン)を国産化', era: 0, tags: ['fact', 'second'], crowd: 24,
    b: 'フッ素系冷媒の国産化に取り組み、冷凍機も製品化した。製造開始の年は資料で1935・1938・1942年と食い違うため、年代で示す。' },
  { y: '1958', t: 'ルームエアコンに進出', era: 1, tags: ['fact'], crowd: 34,
    b: '冷媒と冷凍機の技術を、家庭とオフィスの空調へ広げた。1963年に社名をダイキン工業に変えた。' },
  { y: '1970', t: '滋賀で量産を始める', era: 1, tags: ['fact'], crowd: 56,
    b: '滋賀製作所を設立し、ルームエアコンを量産。1982年にはビル用マルチエアコンを発売した。' },
  { y: '1994', t: '空調に絞り込む', era: 2, tags: ['second'], crowd: 64,
    b: '井上礼之社長のもとで、事業の選択と集中、グローバル化を進めたと伝えられる。' },
  { y: '2006', t: 'マレーシアOYLを買収', era: 2, tags: ['second'], crowd: 80, side: -1, place: 'マレーシア',
    b: 'アジアの空調大手を約2,400億円台で買収。2010年には空調の売上で世界1位になったと伝えられる。' },
  { y: '2012', t: '米国グッドマンを買収', era: 2, tags: ['fact'], crowd: 90, side: 1, place: '米国',
    b: '総額37億ドル(約2,960億円)で買収し、北米の住宅用空調に本格参入した。' },
  { y: '2024', t: '創業100周年', era: 3, tags: ['fact'], crowd: 190,
    people: { txt: '連結で10万人超', tag: 'fact' },
    b: '15人の町工場は、連結で10万人を超えるグループになった。' },
  { y: '2026', t: 'FUSION30 を発表', era: 3, tags: ['news'], crowd: 120,
    people: { txt: '104,095人(2026年3月期 連結)', tag: 'fact' },
    b: '2030年度までの戦略経営計画。利益率の回復と、機器の売り切りからソリューションへの転換を掲げる(詳しくは後半のFUSION30のスライド)。' },
];
const LAST = EV.length - 1;

/* ---------- 基本 ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xdcebf8, 40, 120);
const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 300);
scene.add(new THREE.HemisphereLight(0xffffff, 0x9fb7d0, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(8, 14, 6);
scene.add(sun);

const ground = new THREE.Mesh(new THREE.CircleGeometry(160, 64), new THREE.MeshStandardMaterial({ color: 0xe3eef8, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.02;
scene.add(ground);

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o });
const M = {
  wall: mat(0xf3f6fa), wood: mat(0xcdb48e), roof: mat(0x8796a8), dark: mat(0x46566a),
  white: mat(0xffffff), tank: mat(0xe9eef4, { metalness: 0.3, roughness: 0.4 }), glass: mat(0x9cc7e6, { metalness: 0.2, roughness: 0.2 }),
  grey: mat(0xb7c2cf), blue: mat(0x0097e0), green: mat(0x3f8f5a), trunk: mat(0x8a6a4a), land: mat(0xd6e6cf), water: mat(0xa9d3f0, { roughness: 0.3 }),
};
function box(g, w, h, d, m, x = 0, y = 0, z = 0) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y + h / 2, z); g.add(b); return b;
}
function prism(g, len, w, h, m, x, y, z) {   // 三角屋根(棟がx方向。w は奥行き、h は高さ)
  const sh = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false });
  geo.translate(0, 0, -len / 2); geo.rotateY(Math.PI / 2);
  const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); g.add(p); return p;
}
function cyl(g, r, h, m, x, y, z) {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), m); c.position.set(x, y + h / 2, z); g.add(c); return c;
}
function acUnit(g, x, y, z, s = 1) {   // 小さな室外機(白い箱にファンの丸)
  box(g, 0.7 * s, 0.55 * s, 0.32 * s, M.white, x, y, z);
  const fan = new THREE.Mesh(new THREE.CircleGeometry(0.2 * s, 20), M.dark);
  fan.position.set(x - 0.08 * s, y + 0.27 * s, z + 0.161 * s); g.add(fan);
}
function sawtooth(g, n, w, d, h, x0, y) {   // のこぎり屋根
  for (let i = 0; i < n; i++) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(w / n, 0.06, d), M.roof);
    r.position.set(x0 + (i + 0.5) * (w / n), y + 0.25, 0); r.rotation.z = 0.45; g.add(r);
    box(g, 0.05, 0.42, d, M.glass, x0 + (i + 1) * (w / n) - 0.06, y, 0);
  }
}

/* ---------- 道(太さが時代とともに増す) ---------- */
const curve = new THREE.CatmullRomCurve3(
  d3range(11).map((i) => new THREE.Vector3(Math.sin(i * 0.9) * 2.2, 0, 10 - i * 8.2)), false, 'centripetal');
function d3range(n) { return [...Array(n).keys()]; }
const U = EV.map((_, i) => 0.1 + i * 0.1);       // 各年の位置(道の上の割合)
const halfAt = (u) => 0.45 + 1.75 * Math.min(1, u / 0.85);   // 道の半分の幅
const eraOf = (u) => { let e = 0; U.forEach((ui, i) => { if (u >= ui - 0.05) e = EV[i].era; }); return e; };
const UP = new THREE.Vector3(0, 1, 0);
const sideAt = (u) => new THREE.Vector3().crossVectors(curve.getTangentAt(u), UP).normalize();   // +側が右

function ribbon(pointAt, halfOf, N, m, y = 0.01) {
  const pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, [p, s] = pointAt(t), h = halfOf(t);
    pos.push(p.x - s.x * h, y, p.z - s.z * h, p.x + s.x * h, y, p.z + s.z * h);
    if (i < N) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, m);
}
const asphalt = mat(0x5d6b7a, { roughness: 0.9, side: THREE.DoubleSide });
scene.add(ribbon((t) => [curve.getPointAt(t), sideAt(t)], halfAt, 400, asphalt));
{
  const dash = new THREE.BoxGeometry(0.1, 0.02, 0.5), edge = new THREE.BoxGeometry(0.14, 0.03, 0.22);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eraMats = ERAS.map((e) => new THREE.MeshStandardMaterial({ color: e.color, emissive: e.color, emissiveIntensity: 0.25 }));
  for (let i = 0; i <= 320; i++) {
    const u = i / 320, p = curve.getPointAt(u), t = curve.getTangentAt(u), s = sideAt(u), ang = Math.atan2(t.x, t.z), h = halfAt(u);
    if (i % 3 === 0 && h > 1.0) { const d = new THREE.Mesh(dash, dashMat); d.position.set(p.x, 0.02, p.z); d.rotation.y = ang; scene.add(d); }
    for (const k of [-1, 1]) {
      const e = new THREE.Mesh(edge, eraMats[eraOf(u)]);
      e.position.copy(p).addScaledVector(s, k * (h - 0.07)); e.position.y = 0.025; e.rotation.y = ang; scene.add(e);
    }
  }
}

/* ---------- 人形(InstancedMesh)。数が増えていく ---------- */
const personGeo = new THREE.CapsuleGeometry(0.08, 0.2, 3, 8);
personGeo.translate(0, 0.18, 0);
const PEOPLE_COLORS = [0x0b2545, 0x2c5f8a, 0x0097e0, 0x6f8299, 0x1b6e4b];
function crowd(g, n, x0, z0, w, d, seed) {
  const im = new THREE.InstancedMesh(personGeo, new THREE.MeshStandardMaterial({ roughness: 0.7 }), n);
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  let r = seed;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  const cols = Math.ceil(Math.sqrt(n * w / d));
  for (let i = 0; i < n; i++) {
    const cx = i % cols, cz = Math.floor(i / cols), rows = Math.ceil(n / cols);
    m4.makeTranslation(x0 + (cx + 0.5) / cols * w + (rnd() - 0.5) * 0.12, 0, z0 + (cz + 0.5) / rows * d + (rnd() - 0.5) * 0.12);
    im.setMatrixAt(i, m4);
    im.setColorAt(i, c.setHex(PEOPLE_COLORS[Math.floor(rnd() * PEOPLE_COLORS.length)]));
  }
  g.add(im);
  return im;
}

/* ---------- 年ごとの建物 ---------- */
// 各建物は、ローカル座標で +z が道の側。x は道に沿う向き
const loader = new GLTFLoader();
let mixer = null;
const sinkers = [];   // 1994年に沈む「空調以外」の建物
const BUILD = [
  (g) => {   // 1924 町工場
    box(g, 2.2, 1.2, 1.5, M.wood, 0, 0, -0.6);
    sawtooth(g, 3, 2.2, 1.5, 1.2, -1.1, 1.2);
    cyl(g, 0.12, 2.6, M.dark, 0.85, 0, -1.0);
    crowd(g, 15, -1.2, 0.5, 2.4, 0.9, 7);
  },
  (g) => {   // 1930年代 冷媒の化学工場
    box(g, 2.0, 1.6, 1.6, M.wall, -1.2, 0, -0.8);
    sawtooth(g, 3, 2.0, 1.6, 1.6, -2.2, 1.6);
    [0.5, 1.4, 2.3].forEach((x) => { cyl(g, 0.42, 1.7, M.tank, x, 0, -0.9); });
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 10), M.grey);
    pipe.rotation.z = Math.PI / 2; pipe.position.set(1.0, 1.3, -0.3); g.add(pipe);
    crowd(g, 24, -2.0, 0.5, 3.6, 1.0, 11);
  },
  (g) => {   // 1958 家にルームエアコン
    box(g, 2.0, 1.3, 1.6, M.wall, -0.6, 0, -0.8);
    prism(g, 2.2, 1.8, 0.7, M.roof, -0.6, 1.3, -0.8);
    box(g, 0.7, 0.22, 0.12, M.white, -0.6, 0.85, 0.02);   // 室内機(壁かけ)
    acUnit(g, 0.9, 0, -0.2);
    crowd(g, 34, -2.0, 0.6, 4.0, 1.0, 13);
  },
  (g) => {   // 1970 滋賀の量産工場
    box(g, 5.2, 1.8, 2.4, M.wall, -1.0, 0, -1.2);
    sawtooth(g, 6, 5.2, 2.4, 1.8, -3.6, 1.8);
    box(g, 1.0, 0.6, 0.6, M.blue, 2.4, 0, -0.4); box(g, 0.5, 0.5, 0.6, M.white, 3.1, 0, -0.4);   // トラック
    crowd(g, 56, -3.4, 0.5, 5.4, 1.2, 17);
  },
  (g) => {   // 1994 空調に絞る: 空調の建物が残り、ほかは沈む
    const ac = new THREE.Group(); g.add(ac);
    box(ac, 1.8, 3.2, 1.8, M.wall, 0, 0, -1.0);
    box(ac, 1.82, 0.3, 1.82, M.blue, 0, 2.6, -1.0);
    acUnit(ac, 0, 3.2, -1.0, 1.2);
    [[-2.6, 1.4, M.grey], [2.4, 2.0, M.grey], [-1.4, 1.0, M.roof]].forEach(([x, h, m]) => {
      const o = new THREE.Group(); o.position.set(x, 0, -1.0); g.add(o);
      box(o, 1.3, h, 1.3, m);
      sinkers.push(o);
    });
    crowd(g, 64, -2.6, 0.5, 5.2, 1.2, 19);
  },
  (g) => {   // 2006 マレーシア(島)
    box(g, 3.0, 1.6, 2.0, M.wall, -0.6, 0, -0.8);
    sawtooth(g, 4, 3.0, 2.0, 1.6, -2.1, 1.6);
    [[1.8, -1.2], [2.4, 0.4], [-2.6, 0.6]].forEach(([x, z]) => {   // ヤシの木
      cyl(g, 0.08, 1.4, M.trunk, x, 0, z);
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.35, 7), M.green); leaf.position.set(x, 1.5, z); g.add(leaf);
    });
    crowd(g, 80, -2.2, 0.8, 3.8, 1.4, 23);
  },
  (g) => {   // 2012 米国(島): 住宅地に室外機
    for (let i = 0; i < 6; i++) {
      const x = -2.6 + (i % 3) * 2.1, z = i < 3 ? -1.6 : 0.3;
      box(g, 1.3, 0.9, 1.1, M.wall, x, 0, z);
      prism(g, 1.4, 1.2, 0.5, M.roof, x, 0.9, z);
      acUnit(g, x + 0.95, 0, z + 0.2, 0.7);
    }
    crowd(g, 90, -2.8, 1.4, 5.0, 0.9, 29);
  },
  (g) => {   // 2024 創業100周年: 世界の拠点が並ぶ街
    [[-3.0, 2.6], [-1.6, 3.6], [0, 3.0], [1.5, 4.2], [3.0, 2.4]].forEach(([x, h], i) => {
      box(g, 1.2, h, 1.4, i % 2 ? M.glass : M.wall, x, 0, -1.6);
      box(g, 1.22, 0.2, 1.42, M.blue, x, h - 0.6, -1.6);
    });
    crowd(g, 190, -3.8, 0.0, 7.6, 2.0, 31);
  },
  (g) => {   // 2026 FUSION30: 室外機とデータセンター
    loader.load('assets/models/server-rack.glb', (gltf) => {
      [-2.6, -1.9, -1.2].forEach((x) => { const r = gltf.scene.clone(true); r.position.set(x, 0, -1.2); r.scale.setScalar(0.8); g.add(r); });
    });
    loader.load('assets/models/outdoor-unit.glb', (gltf) => {
      const m = gltf.scene; m.position.set(1.2, 0, -1.0); m.scale.setScalar(1.3); m.rotation.y = -0.4; g.add(m);
      mixer = new THREE.AnimationMixer(m);
      gltf.animations.forEach((c) => mixer.clipAction(c).play());
    });
    crowd(g, 120, -3.2, 0.4, 6.0, 1.4, 37);
  },
];

/* ---------- 海外への枝道と島 ---------- */
const branches = [];
const sites = EV.map((ev, i) => {
  const u = U[i], p = curve.getPointAt(u), s = sideAt(u), h = halfAt(u);
  const g = new THREE.Group();
  let pos;
  if (ev.side) {
    // 海の上の島。道から枝分かれした橋でつなぐ
    const k = ev.side, center = p.clone().addScaledVector(s, k * 15).add(new THREE.Vector3(0, 0, -2));
    const water = new THREE.Mesh(new THREE.CircleGeometry(8, 48), M.water); water.rotation.x = -Math.PI / 2; water.position.copy(center).setY(0.005); scene.add(water);
    const land = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.8, 0.2, 48), M.land); land.position.copy(center).setY(0.0); scene.add(land);
    const start = p.clone().addScaledVector(s, k * (h - 0.2)), end = center.clone().addScaledVector(s, -k * 4.2);
    const ctrl = start.clone().lerp(end, 0.5).add(new THREE.Vector3(0, 0, 3));
    const bc = new THREE.QuadraticBezierCurve3(start, ctrl, end);
    const br = ribbon((t) => { const q = bc.getPoint(t), tg = bc.getTangent(t); return [q, new THREE.Vector3().crossVectors(tg, UP).normalize()]; },
      () => 0.55, 120, asphalt, 0.015);
    scene.add(br);
    branches.push({ mesh: br, total: br.geometry.index.count, at: i });
    pos = center;
  } else {
    pos = p.clone().addScaledVector(s, h + 3.0);   // 道の右側に並べる
  }
  g.position.copy(pos);
  const back = curve.getPointAt(Math.max(0, u - 0.04));
  g.lookAt(back.x, 0, back.z);   // 道の手前を向く
  BUILD[i](g);
  scene.add(g);
  return { g, pos, i };
});

/* ---------- 年の札(上に浮かぶ) ---------- */
function drawTag(ctx, ev, on) {
  const c = ERAS[ev.era].color;
  ctx.clearRect(0, 0, 512, 200);
  ctx.fillStyle = on ? c : '#ffffff';
  ctx.beginPath(); ctx.roundRect(6, 6, 500, 150, 30); ctx.fill();
  ctx.lineWidth = 8; ctx.strokeStyle = c; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(236, 154); ctx.lineTo(256, 194); ctx.lineTo(276, 154); ctx.fillStyle = c; ctx.fill();
  ctx.fillStyle = on ? '#ffffff' : '#0b2545'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 ${ev.y.length > 4 ? 64 : 80}px "Noto Sans JP"`;
  ctx.fillText(ev.y, 256, 64);
  ctx.font = '700 34px "Noto Sans JP"';
  ctx.fillText(ev.place ?? ev.t.replace(/(.{9}).+/, '$1…'), 256, 124);
}
const tags = EV.map((ev, i) => {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 200;
  const ctx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  sp.scale.set(2.6, 1.0, 1); sp.renderOrder = 10;
  const tall = [3.6, 3.6, 3.2, 3.6, 5.2, 3.4, 3.0, 5.4, 4.0][i];
  sp.position.copy(sites[i].pos).setY(tall);
  sp.userData.i = i;
  scene.add(sp);
  drawTag(ctx, ev, false); tex.needsUpdate = true;
  return { sp, ctx, tex, ev };
});
const redrawTags = () => tags.forEach((t, i) => { drawTag(t.ctx, t.ev, i === cur); t.tex.needsUpdate = true; t.sp.scale.set(i === cur ? 3.1 : 2.6, i === cur ? 1.2 : 1.0, 1); });
document.fonts?.load('900 80px "Noto Sans JP"').then(redrawTags);

/* ---------- カメラ: 道の上の位置 p(0〜8、年の番号)と、全体表示との混ぜ具合 blend ---------- */
// back: どれだけ手前から見るか(道の割合)。off: 道の中心から左へずらす量(建物はいつも右側なので、ずらす向きは一定)
const VIEW = EV.map((ev) => (ev.side ? { back: 0.05, h: 8.5, ly: 0.8, off: 0 } : { back: 0.13, h: 6.6, ly: 1.6, off: 1.6 }));
const state = { p: 0, blend: 0 };
// 全体表示: 道の右横の上から見下ろす(手前の1924年が左、2026年が右に並ぶ)
const OVERVIEW = { pos: new THREE.Vector3(84, 70, -25), look: new THREE.Vector3(-4, 0, -25) };
const smooth = (t) => t * t * (3 - 2 * t);
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
function roadPose(p, outPos, outLook) {
  const i = Math.min(LAST - 1, Math.floor(p)), f = Math.min(1, p - i), fs = smooth(f);
  const a = VIEW[i], b = VIEW[i + 1];
  const u = U[i] + (U[i + 1] - U[i]) * f;
  const back = a.back + (b.back - a.back) * fs, h = a.h + (b.h - a.h) * fs, off = a.off + (b.off - a.off) * fs;
  const ub = Math.max(0, u - back);
  outPos.copy(curve.getPointAt(ub)).addScaledVector(sideAt(ub), -off).setY(h);
  tmpA.copy(sites[i].pos).setY(a.ly); tmpB.copy(sites[i + 1].pos).setY(b.ly);
  outLook.copy(tmpA).lerp(tmpB, fs);
}

/* ---------- 左の説明と操作 ---------- */
const card = slide.querySelector('.ev-card');
const chips = slide.querySelector('.years');
EV.forEach((ev, i) => {
  const b = document.createElement('button');
  b.className = 'year'; b.textContent = ev.y; b.style.setProperty('--c', ERAS[ev.era].color);
  b.addEventListener('click', () => go(i));
  chips.appendChild(b);
});
let cur = -1;
function setCard(i) {
  chips.querySelectorAll('.year').forEach((c, j) => c.setAttribute('aria-pressed', j === i));
  if (i < 0) {
    card.innerHTML = `<div class="y">1924 → 2026</div><div class="t">15人の町工場から、世界へ</div>
      <p>道は時代とともに太くなり、2006年と2012年で海外へ分かれます。年を押すか、3Dをドラッグして道を進みます。</p>
      <div class="eras">${ERAS.map((e) => `<span><i style="background:${e.color}"></i>${e.name}</span>`).join('')}</div>`;
    return;
  }
  const ev = EV[i];
  const ppl = ev.people
    ? `<div class="ppl"><b>${ev.people.txt}</b><span class="tag ${ev.people.tag}">${TAG[ev.people.tag]}</span></div>`
    : '<div class="ppl dim">人形の数はイメージ(この年の人数は資料になし)</div>';
  card.innerHTML = `<div class="y" style="color:${ERAS[ev.era].color}">${ev.y}</div><div class="t">${ev.t}</div><p>${ev.b}</p>
    ${ppl}<div>${ev.tags.map((t) => `<span class="tag ${t}">${TAG[t]}</span>`).join('')}</div>`;
}
function go(i, { dur } = {}) {
  cur = Math.max(-1, Math.min(LAST, i));
  redrawTags();
  setCard(cur);
  gsap.fromTo(card, { opacity: 0.3 }, { opacity: 1, duration: reduceMotion ? 0 : 0.35 });
  const d = reduceMotion ? 0 : dur ?? Math.min(2.6, 0.9 + Math.abs(state.p - Math.max(0, cur)) * 0.35);
  if (cur < 0) {
    gsap.to(state, { blend: 0, duration: reduceMotion ? 0 : 1.6, ease: 'power2.inOut', overwrite: true });
  } else if (state.blend < 0.99) {
    // 全体表示から入るときは、先に道の位置を決めてから降りる
    state.p = cur;
    gsap.to(state, { blend: 1, duration: reduceMotion ? 0 : 1.6, ease: 'power2.inOut', overwrite: true });
  } else {
    gsap.to(state, { p: cur, blend: 1, duration: d, ease: 'power2.inOut', overwrite: true });   // 道に沿って進む
  }
}
slide.querySelector('.nav-prev').addEventListener('click', () => go(cur - 1));
slide.querySelector('.nav-next').addEventListener('click', () => go(cur + 1));
slide.querySelector('.nav-all').addEventListener('click', () => go(-1));

/* ---------- ドラッグ・ホイールで道を進む / 札や建物のクリックでその年へ ---------- */
let drag = null, moved = 0, wheelTimer = 0;
const clampP = (v) => Math.max(0, Math.min(LAST, v));
function scrub(dp) {
  gsap.killTweensOf(state);
  if (state.blend < 1) state.blend = Math.min(1, state.blend + 0.35);   // 全体表示から少しずつ道へ降りる
  state.p = clampP(state.p + dp);
  const near = Math.round(state.p);
  if (near !== cur) { cur = near; redrawTags(); setCard(cur); }
}
const snap = () => go(Math.round(state.p), { dur: 0.5 });
canvas.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY }; moved = 0;
  canvas.setPointerCapture(e.pointerId); canvas.classList.add('grabbing');
  if (cur < 0) state.p = 0;
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag) { hover(e); return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  moved += Math.abs(dx) + Math.abs(dy);
  drag = { x: e.clientX, y: e.clientY };
  if (moved > 6) scrub((dy - dx) * 0.008);   // 下か左へ引くと前へ進む(地面をたぐり寄せる向き)
});
const release = () => { if (!drag) return; drag = null; canvas.classList.remove('grabbing'); if (moved > 6) snap(); };
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  scrub(e.deltaY * 0.004);
  clearTimeout(wheelTimer); wheelTimer = setTimeout(snap, 220);
}, { passive: false });

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function pick(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects([...tags.map((t) => t.sp), ...sites.map((s) => s.g)], true)[0];
  if (!hit) return -1;
  let o = hit.object;
  if (o.userData.i !== undefined) return o.userData.i;
  while (o && !sites.some((s) => s.g === o)) o = o.parent;
  return o ? sites.find((s) => s.g === o).i : -1;
}
canvas.addEventListener('click', (e) => { if (moved > 6) return; const i = pick(e); if (i >= 0) go(i); });
function hover(e) { canvas.classList.toggle('point', pick(e) >= 0); }

/* ---------- 描画 ---------- */
canvas.classList.add('grab');
const rp = new THREE.Vector3(), rl = new THREE.Vector3();
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (!slide.classList.contains('active')) return;
  mixer?.update(reduceMotion ? 0 : dt);
  roadPose(state.p, rp, rl);
  const b = smooth(state.blend);
  camPos.copy(OVERVIEW.pos).lerp(rp, b);
  camLook.copy(OVERVIEW.look).lerp(rl, b);
  camera.position.copy(camPos);
  scene.fog.near = 120 - 80 * b; scene.fog.far = 260 - 140 * b;
  tags.forEach((t, i) => { const k = (i === cur ? 0.8 : 0.65) * (1 + 2.2 * (1 - b)); t.sp.scale.set(2.6 * k, 1.0 * k, 1); });
  camera.lookAt(camLook);
  // 1994年を過ぎると、空調以外の建物が沈む(全体表示では沈んだ後の姿)
  const s = 1 - Math.max(0, Math.min(1, (state.p - 3.55) / 0.45)) * b - (1 - b);
  sinkers.forEach((o) => { o.scale.y = Math.max(0.02, s); o.visible = s > 0.03; });
  // 海外への枝道は、その年に近づくと伸びる
  branches.forEach((br) => {
    const g = Math.max(0, Math.min(1, (state.p - (br.at - 0.8)) / 0.8)) * b + (1 - b);
    br.mesh.geometry.setDrawRange(0, Math.floor(br.total * g / 6) * 6);
  });
  renderer.render(scene, camera);
});

registerSlide('s03', {
  enter() {
    gsap.fromTo(slide.querySelectorAll('.reveal'), { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: reduceMotion ? 0 : 0.6, stagger: reduceMotion ? 0 : 0.08 });
    gsap.killTweensOf(state);
    state.blend = 0; state.p = 0;
    go(-1);
  },
});
