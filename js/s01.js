// ===== 1枚目: ロゴ → 製品写真 → 3Dの室外機、数字のカウントアップ。「中を見る」で分解図 =====
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gsap } from 'gsap';
import { registerSlide, reduceMotion } from './deck.js';
import { orbitDrag } from './orbit-drag.js';

const slide = document.getElementById('s01');
const canvas = slide.querySelector('.stage');

/* ---------- 3D ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
// canvas は 900x840 の表示に対し、1800x1680 で描く(縮小表示でもくっきり見せるため、画素比は1に固定)
renderer.setPixelRatio(1);
renderer.setSize(canvas.width, canvas.height, false);
// ACES だとベージュが灰色に寄るので、色が変わりにくい Neutral を使う
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, canvas.width / canvas.height, 0.1, 50);
// 写真と同じく「正面と右側面」が見える角度から
// 上面のファンが見えるよう、少し上から見下ろす
camera.position.set(2.9, 3.4, 4.5);
const target = new THREE.Vector3(0, 0.78, 0);
camera.lookAt(target);

scene.add(new THREE.HemisphereLight(0xf2f8ff, 0x9fb3c8, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(3, 5, 4);
scene.add(sun);
const rim = new THREE.DirectionalLight(0xbfe3ff, 1.2);
rim.position.set(-4, 3, -3);
scene.add(rim);

const turntable = new THREE.Group();
scene.add(turntable);
let mixer = null;

/* ---------- 分解図 ---------- */
// 部品ごとの「離す向きと距離」(Three.js の座標: Y が上、手前が +Z。モデルの正面は +Z)。
// 中心からの向きで自動に決めると斜めに散らばるので、軸に沿って手で決める(練習15と同じ考え方)。
// 同じ向きの部品(天板とファン)は距離の差で上下の並びを保つ。
const PARTS = {
  TopPanel:      { dir: [0, 1, 0],      dist: 0.8,  label: '天板' },
  Fans:          { dir: [0, 1, 0],      dist: 0.42, label: 'ファン' },
  // 前面パネルはカメラ(右前)に向かって出ると中を隠すので、左前へ逃がす
  FrontPanel:    { dir: [-0.75, 0, 1],  dist: 1.25, label: '前面パネル' },
  LeftPanel:     { dir: [-1, 0, 0],     dist: 0.75, label: '側板' },
  HeatExchanger: { dir: [0.55, 0, -1],  dist: 0.65, label: '熱交換器', at: [0.62, 1.2, 0] },
  Compressor:    { dir: [0.25, 0, 1],   dist: 0.55, label: '圧縮機' },
  ControlBox:    { dir: [0.1, 0.25, 1], dist: 0.7,  label: '電装品箱' },
};
const ORDER = Object.keys(PARTS);
// 開き具合(部品ごとに 0 組み立て〜1 分解)と、カメラを引く量(0〜1)
const ex = { pull: 0 };
ORDER.forEach((n) => { ex[n] = 0; });
const parts = {};   // name → { obj, home, dir, dist, anchor, label }
const labelLayer = slide.querySelector('.parts');

new GLTFLoader().load('assets/models/outdoor-unit.glb', (gltf) => {
  turntable.add(gltf.scene);
  mixer = new THREE.AnimationMixer(gltf.scene);
  gltf.animations.forEach((clip) => mixer.clipAction(clip).play());
  // 外形は首振りしていない向きで測る(読み込みが遅れて首振りが始まっていても、付け根がずれないように)
  const yaw0 = turntable.rotation.y;
  turntable.rotation.y = 0;
  turntable.updateMatrixWorld(true);
  for (const [name, cfg] of Object.entries(PARTS)) {
    const obj = gltf.scene.getObjectByName(name);
    if (!obj) { console.warn(`分解図の部品が見つかりません: ${name}`); continue; }
    // ラベルの付け根: 指定がなければ部品の外形の上面の中心(部品のローカル座標で持つ)
    const bb = new THREE.Box3().setFromObject(obj);
    const at = cfg.at ? new THREE.Vector3(...cfg.at) : new THREE.Vector3((bb.min.x + bb.max.x) / 2, bb.max.y, (bb.min.z + bb.max.z) / 2);
    const label = document.createElement('div');
    label.className = 'part-label';
    label.textContent = cfg.label;
    label.dataset.part = name;
    labelLayer.appendChild(label);
    parts[name] = {
      obj, label, home: obj.position.clone(), dist: cfg.dist,
      dir: new THREE.Vector3(...cfg.dir).normalize(),
      anchor: obj.worldToLocal(at),
    };
  }
  turntable.rotation.y = yaw0;
  placeParts();
});

// 位置は毎回「組み立て位置 + 向き × 距離 × 開き具合」で決める(足していかないので、途中で戻しても崩れない)
function placeParts() {
  for (const [name, p] of Object.entries(parts)) p.obj.position.copy(p.home).addScaledVector(p.dir, p.dist * ex[name]);
}

const tmpV = new THREE.Vector3();
function placeLabels() {
  const w = canvas.clientWidth, h = canvas.clientHeight;   // 1920×1080 の座標(デッキ全体の縮小の前)
  for (const [name, p] of Object.entries(parts)) {
    const show = ex[name] > 0.6;
    p.label.classList.toggle('show', show);
    if (!show) continue;
    tmpV.copy(p.anchor);
    p.obj.localToWorld(tmpV);
    tmpV.project(camera);
    p.label.style.transform = `translate(${((tmpV.x + 1) / 2 * w).toFixed(1)}px, ${((1 - tmpV.y) / 2 * h).toFixed(1)}px)`;
  }
}

const exBtn = slide.querySelector('.explode');
let exTl = null;
let exploded = false;
// open: true で分解、false で組み立て。animate: false は終わりの状態を直接描く(動きを減らす設定・プレビュー・出直し)
function setExploded(open, animate = !reduceMotion) {
  exploded = open;
  exBtn.setAttribute('aria-pressed', String(open));
  exBtn.textContent = open ? '組み立てる' : '中を見る';
  slide.classList.toggle('exploded', open);
  exTl?.kill();
  const v = open ? 1 : 0;
  if (!animate) {
    gsap.set(ex, { pull: v, ...Object.fromEntries(ORDER.map((n) => [n, v])) });
    placeParts();
    return;
  }
  const ease = 'power2.inOut';
  exTl = gsap.timeline({ onUpdate: placeParts });
  // 開くときは外側(外板)から、閉じるときは内側の部品から。部品ごとに少しずつ時刻をずらす
  const seq = open ? ORDER : [...ORDER].reverse();
  exTl.to(ex, { pull: v, duration: 1.0, ease }, 0);
  seq.forEach((n, i) => exTl.to(ex, { [n]: v, duration: 0.7, ease }, 0.1 + i * 0.12));
}
exBtn.addEventListener('click', () => setExploded(!exploded));
// 操作のテストが読む(描画には使わない)
exBtn.__explode = { get state() { return Object.fromEntries(['pull', ...ORDER].map((k) => [k, ex[k]])); } };

const orbit = orbitDrag(canvas);
const camBase = new THREE.Vector3();
const clock = new THREE.Clock();
let spinning = false;
let swayT = 0;
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  if (!slide.classList.contains('active')) return;
  if (mixer) mixer.update(dt);
  // 1回転させると背面ばかり映るので、写真の角度を中心に左右へゆっくり振る
  // つかんで回している間と、その直後は、自動の首振りを止める
  if (spinning && !reduceMotion && !orbit.dragged) { swayT += dt; turntable.rotation.y = Math.sin(swayT * 0.5) * 0.5; }
  orbit.update(dt);
  // 分解したときは、部品がはみ出さないようカメラを引く(見ている点のまわりで距離だけ伸ばす)
  camBase.copy(camera.position);
  if (ex.pull) camera.position.sub(target).multiplyScalar(1 + 0.45 * ex.pull).add(target);
  orbit.begin(camera, target);
  renderer.render(scene, camera);
  placeLabels();
  orbit.end(camera);
  camera.position.copy(camBase);
});

/* ---------- 数字のカウントアップ ---------- */
const fmtPeople = (v) => `${Math.round(v).toLocaleString('ja-JP')}<small>人</small>`;
const fmtSales = (oku) => {   // 億円 → 「5兆150億円」
  const v = Math.round(oku);
  const cho = Math.floor(v / 10000), rest = v % 10000;
  return cho ? `${cho}<small>兆</small>${rest.toLocaleString('ja-JP')}<small>億円</small>` : `${rest.toLocaleString('ja-JP')}<small>億円</small>`;
};

/* ---------- 登場の順番 ---------- */
let tl = null;
const $ = (sel) => slide.querySelector(sel);

function reset() {
  tl?.kill();
  spinning = false;
  swayT = 0;
  turntable.rotation.y = 0;
  orbit.reset(false);
  setExploded(false, false);
  gsap.set($('.intro-logo'), { opacity: 0, scale: 0.9, x: 0, y: 0 });
  gsap.set($('.photo'), { opacity: 0, x: 60, clipPath: 'inset(0% 0% 0% 0%)' });
  gsap.set(canvas, { opacity: 0, clipPath: 'inset(100% 0% 0% 0%)' });
  gsap.set(slide.querySelectorAll('.reveal'), { opacity: 0, y: 30 });
  $('#people').innerHTML = fmtPeople(15);
  $('#sales').innerHTML = fmtSales(0);
}

function play() {
  reset();
  // 動きを減らす設定のときは、完成形をそのまま出す。
  // 長さ0のタイムラインだと GSAP が途中の to を描かず、3Dが透明のまま残ってしまうため
  if (reduceMotion) {
    gsap.set($('.intro-logo'), { opacity: 1, x: -660, y: -400, scale: 0.42 });
    gsap.set($('.photo'), { opacity: 1, x: 0, clipPath: 'inset(100% 0% 0% 0%)' });
    gsap.set(canvas, { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' });
    gsap.set(slide.querySelectorAll('.reveal'), { opacity: 1, y: 0 });
    $('#people').innerHTML = fmtPeople(104095);
    $('#sales').innerHTML = fmtSales(50150);
    spinning = true;
    return;
  }
  const fast = false;
  tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
  tl
    // 1. ロゴが中央に出る
    .to($('.intro-logo'), { opacity: 1, scale: 1, duration: fast ? 0 : 0.8 })
    .to({}, { duration: fast ? 0 : 0.7 })
    // 2. ロゴが左上へ移り、製品写真が右に出る
    .to($('.intro-logo'), { x: -660, y: -400, scale: 0.42, duration: fast ? 0 : 0.9, ease: 'power3.inOut' })
    .to($('.photo'), { opacity: 1, x: 0, duration: fast ? 0 : 0.8 }, '<0.2')
    .to({}, { duration: fast ? 0 : 0.6 })
    // 3. 写真の上を上から下へなぞるように、3Dに切り替わる
    .to(canvas, { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)', duration: fast ? 0 : 1.2, ease: 'power2.inOut' })
    .to($('.photo'), { clipPath: 'inset(100% 0% 0% 0%)', duration: fast ? 0 : 1.2, ease: 'power2.inOut' }, '<')
    .add(() => { spinning = true; })
    // 4. 見出しと数字
    .to(slide.querySelectorAll('.reveal'), { opacity: 1, y: 0, duration: fast ? 0 : 0.6, stagger: fast ? 0 : 0.12 }, '-=0.6')
    .to({ v: 15 }, {
      v: 104095, duration: fast ? 0 : 2.2, ease: 'power2.out',
      onUpdate() { $('#people').innerHTML = fmtPeople(this.targets()[0].v); },
    }, '-=0.2')
    .to({ v: 0 }, {
      v: 50150, duration: fast ? 0 : 2.2, ease: 'power2.out',
      onUpdate() { $('#sales').innerHTML = fmtSales(this.targets()[0].v); },
    }, '<');
}

registerSlide('s01', { enter: play, leave: () => { tl?.kill(); exTl?.kill(); spinning = false; } });
