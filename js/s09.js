// ===== 9枚目: 3Dの工場ライン(6工程)。工程をクリックすると社員紹介の例が出る =====
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gsap } from 'gsap';
import { registerSlide, reduceMotion } from './deck.js';
import { orbitDrag } from './orbit-drag.js';

const slide = document.getElementById('s09');
const canvas = slide.querySelector('.stage');
const panel = slide.querySelector('.panel');
const labelsEl = slide.querySelector('.labels');

/* ---------- 工程の中身(報告書の「仕事の流れ」より。区分もそのまま) ---------- */
const STEPS = [
  {
    no: '①', name: '研究・企画', jobs: '研究開発、商品企画、事業企画',
    items: [
      'テクノロジー・イノベーションセンター(TIC)が先行開発を担う。CO2冷媒を使う圧縮機の開発(2022年入社)',
      '吸着式ヒートポンプなどを大学・ベンチャーと共同研究し、特許出願まで担当(2024年入社)',
      '化学の研究者が、半導体製造装置向けの冷却液を開発(2017年入社)',
    ],
    tag: ['fact', '事実'], src: '公式の社員紹介4件',
  },
  {
    no: '②', name: '開発・設計', jobs: '設計開発、品質管理、デジタル',
    items: [
      '先行開発から量産開発(空調生産本部 圧縮機グループ)へ移り、欧州などの海外拠点と仕様を詰める(2022年入社)',
      '社内の情報技術大学でAIを学び、修理を支えるAIの開発に関わる(2018年入社)',
    ],
    tag: ['fact', '事実'], src: '公式の社員紹介3件・人材育成のページ',
  },
  {
    no: '③', name: '調達・物流', jobs: '調達・ロジスティクス、物流技術', unknown: true,
    items: [
      '調達の仕事の中身は確認できず(社員紹介30件の所属に該当なし)',
      '物流: 室外機の梱包寸法を14mm縮めて、トラックの積載効率を上げた(2018年入社)',
    ],
    tag: ['fact', '事実'], src: '公式の社員紹介1件(物流)。調達は確認できず',
  },
  {
    no: '④', name: '生産', jobs: '生産技術、製造、生産管理、財務',
    items: [
      'ビル用マルチエアコン(VRV)の組立ラインの設備と工程を設計。入社3年目に国内約30年ぶりの新工場の立ち上げに参加し、トルコで1年の海外実践研修(2015年入社)',
      '財務が工場の設備投資の予算を管理し、トルコで2年(2016年入社)',
    ],
    tag: ['fact', '事実'], src: '公式の社員紹介5件', photo: 'assets/official/vrv7-product.jpg',
  },
  {
    no: '⑤', name: '販売', jobs: '技術営業、営業・営業企画',
    items: [
      '入社後にグループの販売会社へ出向し、建物の熱負荷から能力・台数・配置を決める設備設計(2018年入社)',
      '販売会社で販売店への営業や新規開拓を経験(2021年入社)。全員が出向するかは確認できず',
      '本体に戻り、自治体に15年間の修理費無償保証付きのリースを提案',
    ],
    tag: ['fact', '事実'], src: '公式の社員紹介4件と座談会', photo: 'assets/official/vrv7x-name.png',
  },
  {
    no: '⑥', name: 'サービス', jobs: 'サービスエンジニア、保守営業、サービス企画',
    items: [
      'サービス本部が独立した組織。修理訪問から、現場の相談窓口、企画へ進む(2019年入社)',
      'ビルのオーナーに遠隔監視サービスを提案する保守営業(2020年入社)',
    ],
    tag: ['fact', '事実'], src: '公式の社員紹介4件',
  },
];

/* ---------- 3D の土台 ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(1);
renderer.setSize(1920, 1080, false);
renderer.toneMapping = THREE.NeutralToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1920 / 1080, 0.1, 100);
const look = new THREE.Vector3();
// 見出しが上にあるので、ラインが画面の下半分に来るよう、ラインより上の点を見る
// 脚と床まで入るよう、少し上から見て、見る点を下げる
const OVERVIEW = { pos: new THREE.Vector3(0, 9.0, 16.0), look: new THREE.Vector3(0, 2.4, -1.0) };
camera.position.copy(OVERVIEW.pos);
look.copy(OVERVIEW.look);

scene.add(new THREE.HemisphereLight(0xf2f8ff, 0x8aa0b8, 1.7));
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(4, 10, 6);
scene.add(sun);

// 床
const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ color: 0xe3eef9, roughness: 1 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.01;
scene.add(floor);

// ベルトコンベア(縞模様のテクスチャを流して、動いて見せる)
const stripeCanvas = document.createElement('canvas');
stripeCanvas.width = 64; stripeCanvas.height = 8;
const sctx = stripeCanvas.getContext('2d');
sctx.fillStyle = '#3c4654'; sctx.fillRect(0, 0, 64, 8);
sctx.fillStyle = '#56616f'; sctx.fillRect(0, 0, 8, 8);
const stripe = new THREE.CanvasTexture(stripeCanvas);
stripe.wrapS = THREE.RepeatWrapping;
stripe.repeat.set(40, 1);
const LINE_X = [-9.5, 9.5];
const belt = new THREE.Mesh(new THREE.BoxGeometry(LINE_X[1] - LINE_X[0], 0.12, 1.2),
  [null, null, new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.8 }), null, null, null]
    .map((m) => m || new THREE.MeshStandardMaterial({ color: 0x2f3742 })));
belt.position.y = 0.45;
scene.add(belt);
// 脚
for (let x = LINE_X[0] + 0.5; x <= LINE_X[1]; x += 2) {
  for (const z of [-0.5, 0.5]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.08), new THREE.MeshStandardMaterial({ color: 0x8b97a6 }));
    leg.position.set(x, 0.2, z);
    scene.add(leg);
  }
}

// 工程の台(ラインの奥側に並べる)
const STATION_X = STEPS.map((_, i) => -8.0 + i * 3.2);
const pads = STEPS.map((s, i) => {
  const mat = new THREE.MeshStandardMaterial({
    color: s.unknown ? 0xffffff : 0x0097e0, roughness: 0.5,
    transparent: !!s.unknown, opacity: s.unknown ? 0.35 : 1,
  });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 1.4), mat);
  pad.position.set(STATION_X[i], 0.03, -1.6);
  pad.userData.index = i;
  scene.add(pad);
  return pad;
});

// 各工程の目印になる小物
const props = new THREE.Group();
scene.add(props);
const metal = new THREE.MeshStandardMaterial({ color: 0xb6c0cc, metalness: 0.5, roughness: 0.35 });
const blue = new THREE.MeshStandardMaterial({ color: 0x0097e0, roughness: 0.4 });
const glow = new THREE.MeshStandardMaterial({ color: 0x66ccff, emissive: 0x2299ff, emissiveIntensity: 0.8 });
// ① 研究: 光る圧縮機(円筒)
const comp = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.9, 32), glow);
comp.position.set(STATION_X[0], 0.5, -1.6);
props.add(comp);
// ② 設計: 図面の板
const board = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.05), new THREE.MeshStandardMaterial({ color: 0xffffff }));
board.position.set(STATION_X[1], 0.75, -1.9);
board.rotation.x = -0.25;
props.add(board);
const grid = new THREE.GridHelper(1.2, 8, 0x0097e0, 0x9cc9ea);
grid.rotation.x = Math.PI / 2 - 0.25;
grid.position.set(STATION_X[1], 0.75, -1.87);
props.add(grid);
// ③ 調達: 部品の箱(中身が確認できないので半透明)
for (let k = 0; k < 4; k++) {
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45),
    new THREE.MeshStandardMaterial({ color: 0xc9a46b, transparent: true, opacity: 0.45 }));
  crate.position.set(STATION_X[2] - 0.35 + (k % 2) * 0.55, 0.26 + Math.floor(k / 2) * 0.46, -1.6);
  props.add(crate);
}
// ④ 生産: ラインをまたぐ門型の設備
const gantry = new THREE.Group();
for (const z of [-0.8, 0.8]) {
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), metal);
  post.position.set(0, 1.1, z);
  gantry.add(post);
}
const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.75), blue);
beam.position.y = 2.2;
gantry.add(beam);
gantry.position.x = STATION_X[3];
props.add(gantry);
// ⑤ 販売: 建物
const bldg = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.6, 0.9), new THREE.MeshStandardMaterial({ color: 0xdfe7f0 }));
bldg.position.set(STATION_X[4], 0.8, -1.6);
props.add(bldg);
for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.02), blue);
  win.position.set(STATION_X[4] - 0.2 + c * 0.4, 0.4 + r * 0.32, -1.14);
  props.add(win);
}
// ⑥ サービス: 遠隔監視の電波(広がる輪)
const rings = [0, 1, 2].map((k) => {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.025, 8, 48), glow.clone());
  ring.rotation.x = Math.PI / 2;
  ring.position.set(STATION_X[5], 0.1, -1.6);
  ring.userData.phase = k / 3;
  props.add(ring);
  return ring;
});

/* ---------- ラインを流れる製品 ---------- */
// ④生産より手前では「まだ図面」= 線だけの姿、④からは実物の姿で流れる
const items = [];
const ITEM_COUNT = 4;
const SPAN = LINE_X[1] - LINE_X[0];
new GLTFLoader().load('assets/models/outdoor-unit.glb', (gltf) => {
  const solid = gltf.scene;
  solid.scale.setScalar(0.55);
  const wire = new THREE.Group();
  const lineMat = new THREE.LineBasicMaterial({ color: 0x0097e0 });
  solid.updateMatrixWorld(true);
  solid.traverse((o) => {
    // 中の部品(1枚目の分解図用の圧縮機・電装品箱・内側のフィン)は、線の姿では透けて見えてしまうので描かない
    if (o.isMesh && !/^(Comp|Ctrl|Coil\w*Inner)/.test(o.name)) {
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 30), lineMat);
      edges.applyMatrix4(o.matrixWorld);
      wire.add(edges);
    }
  });
  for (let k = 0; k < ITEM_COUNT; k++) {
    const g = new THREE.Group();
    const s = solid.clone(true);
    const w = wire.clone(true);
    g.add(s, w);
    g.userData = { solid: s, wire: w, offset: (k / ITEM_COUNT) * SPAN };
    g.position.y = 0.51;
    g.rotation.y = -Math.PI / 2;   // 製品の正面を手前に
    scene.add(g);
    items.push(g);
  }
});

/* ---------- HTML のラベル(3Dの位置に合わせて毎フレーム置き直す) ---------- */
const labels = STEPS.map((s, i) => {
  const b = document.createElement('button');
  b.className = 'station-label' + (s.unknown ? ' unknown' : '');
  b.innerHTML = `<span class="no">${s.no}</span>${s.name}${s.unknown ? '<small>調達は確認できず</small>' : ''}`;
  b.addEventListener('click', () => focus(i));
  labelsEl.appendChild(b);
  return b;
});
const tmp = new THREE.Vector3();
function placeLabels() {
  STEPS.forEach((_, i) => {
    tmp.set(STATION_X[i], 2.6, -1.6).project(camera);
    const x = (tmp.x + 1) / 2 * 1920, y = (1 - tmp.y) / 2 * 1080;
    labels[i].style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  });
}

/* ---------- クリックで工程に寄る ---------- */
let selected = -1;
const raycaster = new THREE.Raycaster();
canvas.addEventListener('click', (e) => {
  const r = canvas.getBoundingClientRect();
  const p = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(p, camera);
  const hit = raycaster.intersectObjects(pads)[0];
  if (hit) focus(hit.object.userData.index);
});

const orbit = orbitDrag(canvas, { yawMax: 0.6, pitchMax: 0.3 });
function moveCamera(pos, target) {
  orbit.reset();
  const d = reduceMotion ? 0 : 1.2;
  gsap.to(camera.position, { x: pos.x, y: pos.y, z: pos.z, duration: d, ease: 'power3.inOut', overwrite: true });
  gsap.to(look, { x: target.x, y: target.y, z: target.z, duration: d, ease: 'power3.inOut', overwrite: true });
}

function focus(i) {
  selected = i;
  const s = STEPS[i];
  labels.forEach((l, k) => l.classList.toggle('on', k === i));
  pads.forEach((p, k) => p.material.emissive?.setHex(k === i ? 0x003355 : 0x000000));
  // パネルが右側に出るので、見る点を少し右にずらして工程を左寄りに映す
  moveCamera(new THREE.Vector3(STATION_X[i] + 1.2, 4.6, 9.0), new THREE.Vector3(STATION_X[i] + 2.6, 1.0, -1.2));
  slide.classList.add('focused');
  panel.innerHTML = `
    <div class="kicker">${s.no} ${s.name}</div>
    <div class="jobs">担当職種: ${s.jobs}</div>
    <ul>${s.items.map((t) => `<li>${t}</li>`).join('')}</ul>
    ${s.photo ? `<img src="${s.photo}" alt=""><div class="src">画像: ダイキン工業 公式サイト</div>` : ''}
    <div class="src"><span class="tag ${s.tag[0]}">${s.tag[1]}</span>${s.src}</div>
    <button class="back">全体に戻る</button>`;
  panel.querySelector('.back').addEventListener('click', overview);
  panel.classList.add('open');
}

function overview() {
  selected = -1;
  labels.forEach((l) => l.classList.remove('on'));
  pads.forEach((p) => p.material.emissive?.setHex(0x000000));
  moveCamera(OVERVIEW.pos, OVERVIEW.look);
  panel.classList.remove('open');
  slide.classList.remove('focused');
}

/* ---------- 描画ループ ---------- */
const clock = new THREE.Clock();
let t = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (!slide.classList.contains('active')) return;
  if (!reduceMotion) t += dt;
  const speed = 0.9;   // 1秒あたりの移動量
  stripe.offset.x = -(t * speed) / (SPAN / 40);
  items.forEach((g) => {
    const x = LINE_X[0] + ((g.userData.offset + t * speed) % SPAN);
    g.position.x = x;
    const made = x > STATION_X[3] - 0.2;   // ④生産を通ったら実物になる
    g.userData.solid.visible = made;
    g.userData.wire.visible = !made;
  });
  comp.rotation.y += dt * 0.6;
  rings.forEach((r) => {
    const p = ((t * 0.5 + r.userData.phase) % 1);
    r.scale.setScalar(0.6 + p * 2.2);
    r.position.y = 0.1 + p * 1.6;
    r.material.opacity = 1 - p;
    r.material.transparent = true;
  });
  orbit.update(dt);
  orbit.begin(camera, look);
  placeLabels();
  renderer.render(scene, camera);
  orbit.end(camera);
});

registerSlide('s09', {
  enter() {
    overview();
    gsap.fromTo(slide.querySelectorAll('.reveal'), { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: reduceMotion ? 0 : 0.6, stagger: reduceMotion ? 0 : 0.1 });
  },
  leave() { overview(); },
});
