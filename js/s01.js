// ===== 1枚目: ロゴ → 製品写真 → 3Dの室外機、数字のカウントアップ =====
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
new GLTFLoader().load('assets/models/outdoor-unit.glb', (gltf) => {
  turntable.add(gltf.scene);
  mixer = new THREE.AnimationMixer(gltf.scene);
  gltf.animations.forEach((clip) => mixer.clipAction(clip).play());
});

const orbit = orbitDrag(canvas);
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
  orbit.begin(camera, target);
  renderer.render(scene, camera);
  orbit.end(camera);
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

registerSlide('s01', { enter: play, leave: () => { tl?.kill(); spinning = false; } });
