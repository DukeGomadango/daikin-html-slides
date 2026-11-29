// ===== 12枚目: データセンターの冷却。冷気→サーバー→排熱の流れと、空冷/液冷の切り替え =====
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gsap } from 'gsap';
import { registerSlide, reduceMotion } from './deck.js';
import { orbitDrag } from './orbit-drag.js';

const slide = document.getElementById('s12');
const canvas = slide.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(1);
renderer.setSize(1920, 1080, false);
renderer.toneMapping = THREE.NeutralToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1920 / 1080, 0.1, 100);
// 冷たい通路の端(+X側)から見下ろす。画面の右は -Z 方向なので、
// 文字が左にある分、見る点を +Z にずらして部屋を右寄りに映す
// 外の室外機2台まで入るよう、同じ向きのまま少し引いて見る
camera.position.set(14.22, 9.82, 3.99);
const look = new THREE.Vector3(-0.6, 0.2, 2.3);

scene.add(new THREE.HemisphereLight(0xe6f1ff, 0x6c7f95, 1.5));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(5, 9, 6);
scene.add(sun);

/* ---------- 部屋(手前と天井を切り取った断面) ---------- */
const room = new THREE.Group();
scene.add(room);
const floorMat = new THREE.MeshStandardMaterial({ color: 0xdde6ef, roughness: 0.9 });
const floor = new THREE.Mesh(new THREE.BoxGeometry(7, 0.1, 7), floorMat);
floor.position.y = -0.05;
room.add(floor);
const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.2, 7), new THREE.MeshStandardMaterial({ color: 0xd3dee9 }));
wallL.position.set(-3.5, 1.6, 0);
room.add(wallL);
// 冷たい通路の床(穴あきパネル)
const coldTile = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.02, 1.9),
  new THREE.MeshStandardMaterial({ color: 0x7cc4f0, emissive: 0x1a6fb0, emissiveIntensity: 0.25 }));
coldTile.position.y = 0.01;
room.add(coldTile);

/* ---------- ラック(Blender で作ったもの)を2列×5台 ---------- */
const RACK_X = [-1.2, -0.6, 0, 0.6, 1.2];
const ROW_Z = 1.0 + 1.07 / 2;     // 冷たい通路の端から奥行の半分
new GLTFLoader().load('assets/models/server-rack.glb', (gltf) => {
  for (const side of [-1, 1]) {
    RACK_X.forEach((x) => {
      const r = gltf.scene.clone(true);
      r.position.set(x, 0, side * ROW_Z);
      r.rotation.y = side < 0 ? 0 : Math.PI;   // 前面を冷たい通路に向ける
      room.add(r);
    });
  }
});

/* ---------- 外に置いた室外機(1枚目と同じモデル) ---------- */
let unitMixers = [];
new GLTFLoader().load('assets/models/outdoor-unit.glb', (gltf) => {
  [-2.0, 2.0].forEach((x) => {
    const u = gltf.scene.clone(true);
    u.position.set(x, 0, -4.6);
    u.rotation.y = 0;
    u.scale.setScalar(0.9);
    scene.add(u);
    const m = new THREE.AnimationMixer(u);
    gltf.animations.forEach((c) => m.clipAction(c).play());
    unitMixers.push(m);
  });
});
const pad = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.08, 1.6), new THREE.MeshStandardMaterial({ color: 0xb8c4d0 }));
pad.position.set(0, 0.0, -4.6);
scene.add(pad);

/* ---------- 空気の粒 ---------- */
const N = 1400;
const geo = new THREE.BufferGeometry();
const pos = new Float32Array(N * 3);
const col = new Float32Array(N * 3);
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
const pts = new THREE.Points(geo, new THREE.PointsMaterial({
  size: 0.07, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false,
}));
scene.add(pts);
const P = Array.from({ length: N }, () => ({
  t: Math.random(),
  speed: 0.12 + Math.random() * 0.08,
  x: (Math.random() - 0.5) * 2.9,
  h: 0.3 + Math.random() * 1.55,
  side: Math.random() < 0.5 ? -1 : 1,
  jitter: Math.random(),
}));
const COLD = new THREE.Color(0x2f9bff);
const HOT = new THREE.Color(0xff4a2e);
const WARM = new THREE.Color(0xffb454);
const c = new THREE.Color();

/* ---------- 液冷の配管(ラックの上を通る) ---------- */
const pipes = new THREE.Group();
scene.add(pipes);
const flowCanvas = document.createElement('canvas');
flowCanvas.width = 64; flowCanvas.height = 4;
const fctx = flowCanvas.getContext('2d');
fctx.fillStyle = '#1b75d0'; fctx.fillRect(0, 0, 64, 4);
fctx.fillStyle = '#9fe0ff'; fctx.fillRect(0, 0, 18, 4);
const flowTex = new THREE.CanvasTexture(flowCanvas);
flowTex.wrapS = THREE.RepeatWrapping;
flowTex.repeat.set(12, 1);
const pipeMat = new THREE.MeshStandardMaterial({ map: flowTex, emissive: 0x2a8fff, emissiveIntensity: 0.6, emissiveMap: flowTex });
// 外の室外機(z=-4.6)から、各列のラックの上へ配管をのばす
for (const side of [-1, 1]) {
  const z = side * (ROW_Z + 0.1);
  const sx = side < 0 ? 2.0 : -2.0;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(sx, 1.0, -3.9),
    new THREE.Vector3(sx, 2.5, -3.0),
    new THREE.Vector3(sx * 0.9, 2.45, z),
    new THREE.Vector3(-sx * 0.8, 2.15, z),
  ]);
  pipes.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.05, 10), pipeMat));
  // 各ラックへ降りる細い管
  RACK_X.forEach((x) => {
    const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 8), pipeMat);
    drop.position.set(x, 2.05, z);
    pipes.add(drop);
  });
}
pipes.visible = false;

/* ---------- 空冷 / 液冷 の切り替え ---------- */
let mode = 'air';
const caption = slide.querySelector('.mode-caption');
const CAPTIONS = {
  air: '空気で冷やす: 床から出た冷気がサーバーを通り、熱くなって奥の通路から抜ける',
  liquid: '液体で冷やす: 冷たい液体を配管でサーバーまで運ぶ。発熱の大きいAI向けで注目される方式(Chilldyne を2025年11月に買収)',
};
function setMode(m) {
  mode = m;
  pipes.visible = m === 'liquid';
  slide.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === m));
  caption.textContent = CAPTIONS[m];
}
slide.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

/* ---------- 描画ループ ---------- */
// 粒の通り道: ①床から上がる → ②ラックを通り抜ける → ③熱い通路で上へ抜ける
function airPath(p, out) {
  const t = p.t;
  const zFront = p.side * 0.95, zBack = p.side * (ROW_Z + 0.6);
  let heat;
  if (t < 0.35) {                       // ①
    const k = t / 0.35;
    out.set(p.x, 0.05 + k * p.h, p.side * (0.2 + 0.7 * k * k));
    heat = 0;
  } else if (t < 0.6) {                 // ②
    const k = (t - 0.35) / 0.25;
    out.set(p.x, p.h, zFront + (zBack - zFront) * k);
    heat = k;
  } else {                              // ③
    const k = (t - 0.6) / 0.4;
    out.set(p.x + Math.sin(k * 6 + p.jitter * 6) * 0.08, p.h + k * (3.0 - p.h), zBack + p.side * k * 0.5);
    heat = 1;
  }
  return heat;
}

const orbit = orbitDrag(canvas, { yawMax: 0.5, pitchMax: 0.3 });
const clock = new THREE.Clock();
const tmp = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (!slide.classList.contains('active')) return;
  const run = reduceMotion ? 0 : dt;
  unitMixers.forEach((m) => m.update(run));
  flowTex.offset.x -= run * 0.8;
  // 液冷のときは、空気で運ぶ熱が減る(粒の数を半分にし、赤くなりきらない)
  const visibleCount = mode === 'liquid' ? N / 2 : N;
  const hotColor = mode === 'liquid' ? WARM : HOT;
  for (let i = 0; i < N; i++) {
    const p = P[i];
    p.t = (p.t + run * p.speed) % 1;
    const heat = airPath(p, tmp);
    if (i >= visibleCount) tmp.set(0, -50, 0);
    pos[i * 3] = tmp.x; pos[i * 3 + 1] = tmp.y; pos[i * 3 + 2] = tmp.z;
    c.copy(COLD).lerp(hotColor, heat);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.attributes.position.needsUpdate = true;
  geo.attributes.color.needsUpdate = true;
  orbit.update(dt);
  orbit.begin(camera, look);
  renderer.render(scene, camera);
  orbit.end(camera);
});

registerSlide('s12', {
  enter() {
    orbit.reset(false);
    setMode('air');
    gsap.fromTo(slide.querySelectorAll('.reveal'), { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: reduceMotion ? 0 : 0.6, stagger: reduceMotion ? 0 : 0.1 });
    // 売上の棒: 現在 → 目標(3倍以上)の順に伸ばす
    gsap.fromTo(slide.querySelector('.bar.now'), { width: 0 }, { width: 180, duration: reduceMotion ? 0 : 0.8, delay: reduceMotion ? 0 : 0.6 });
    gsap.fromTo(slide.querySelector('.bar.goal'), { width: 0 }, { width: 540, duration: reduceMotion ? 0 : 1.2, delay: reduceMotion ? 0 : 1.2, ease: 'power2.out' });
  },
});
