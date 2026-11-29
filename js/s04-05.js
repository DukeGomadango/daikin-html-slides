// ===== 4・5枚目: 3D地球儀(1つの地球儀を2枚で使い回す) =====
// 4枚目: 地域別の売上を柱で立てる。左の一覧にカーソルを合わせると、その地域へ地球儀が回る
// 5枚目: 柱を薄くし、日本から買収先へ光の弧を順に伸ばす
import * as THREE from 'three';
import { gsap } from 'gsap';
import * as d3 from 'd3';
import { feature } from 'topojson-client';
import { registerSlide, reduceMotion } from './deck.js';

const W = 1160, H = 1080, R = 2;
const canvas = document.createElement('canvas');
canvas.width = W; canvas.height = H;
canvas.className = 'globe-canvas';
canvas.setAttribute('aria-label', '地球儀の3D');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.toneMapping = THREE.NeutralToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 100);
camera.position.set(0, 0.4, 10.5);
camera.lookAt(0, 0, 0);
scene.add(new THREE.HemisphereLight(0xffffff, 0x9fb7d0, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(-4, 5, 8);
scene.add(sun);

// 地球(向きを変えるのはこの globe グループ)
const globe = new THREE.Group();
scene.add(globe);
const tex = document.createElement('canvas');
tex.width = 2048; tex.height = 1024;
const mapTex = new THREE.CanvasTexture(tex);
mapTex.colorSpace = THREE.SRGBColorSpace;
globe.add(new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.85 })));
// 大気のふち
globe.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.03, 64, 48),
  new THREE.MeshBasicMaterial({ color: 0x7cc4f0, transparent: true, opacity: 0.12, side: THREE.BackSide })));

// 陸地を正距円筒図法でテクスチャに描く
fetch('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-110m.json').then((r) => r.json()).then((topo) => {
  const ctx = tex.getContext('2d');
  ctx.fillStyle = '#123a63'; ctx.fillRect(0, 0, 2048, 1024);
  const proj = d3.geoEquirectangular().scale(2048 / (2 * Math.PI)).translate([1024, 512]);
  const path = d3.geoPath(proj, ctx);
  ctx.beginPath(); path(d3.geoGraticule10());
  ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.beginPath(); path(feature(topo, topo.objects.land));
  ctx.fillStyle = '#dbe9f7'; ctx.fill();
  mapTex.needsUpdate = true;
});

// 緯度経度 → 球面上の点
function ll(lat, lon, r = R) {
  const phi = (90 - lat) * Math.PI / 180, theta = (lon + 180) * Math.PI / 180;
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
}
// その地点を正面に向けるための地球儀の回転
function facing(lat, lon) {
  const p = ll(lat, lon);
  return { y: Math.atan2(-p.x, p.z), x: lat * Math.PI / 180 * 0.7 };
}
function turnTo(lat, lon, d = 1.2) {
  const f = facing(lat, lon);
  gsap.to(globe.rotation, { x: f.x, y: f.y, duration: reduceMotion ? 0 : d, ease: 'power2.inOut', overwrite: true });
}

/* ---------- 4枚目: 地域別の売上の柱(決算短信、2026年3月期、百万円) ---------- */
const REGIONS = [
  { name: '米国', v: 1786513, prev: 1636043, lat: 39, lon: -98 },
  { name: '欧州', v: 857796, prev: 780118, lat: 50, lon: 10 },
  { name: '日本', v: 809636, prev: 785044, lat: 36, lon: 138 },
  { name: 'アジア・オセアニア', v: 711228, prev: 723433, lat: 6, lon: 112 },
  { name: '中国', v: 471917, prev: 494226, lat: 34, lon: 106 },
];
const OTHER = { name: 'その他', v: 377943, prev: 333469 };
const TOTAL = 5015036;
const MAXH = 1.7;   // 地域の差が読める長さ。長すぎると、裏側の柱が地球の後ろから突き出て見える
const barMat = new THREE.MeshStandardMaterial({ color: 0x0097e0, emissive: 0x0060a0, emissiveIntensity: 0.35, transparent: true });
const bars = REGIONS.map((r, i) => {
  const h = (r.v / REGIONS[0].v) * MAXH;
  const geo = new THREE.CylinderGeometry(0.07, 0.07, 1, 20);
  geo.translate(0, 0.5, 0);
  const m = new THREE.Mesh(geo, barMat);
  const p = ll(r.lat, r.lon);
  m.position.copy(p);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize());
  m.scale.y = 0.001;
  m.userData = { index: i, h };
  globe.add(m);
  return m;
});
function growBars(on) {
  bars.forEach((b, i) => gsap.to(b.scale, {
    y: on ? b.userData.h : 0.001, duration: reduceMotion ? 0 : 1, delay: reduceMotion ? 0 : (on ? 0.4 + i * 0.12 : 0), ease: 'power3.out',
  }));
}

/* ---------- 5枚目: 買収・進出の弧 ---------- */
const OSAKA = [34.7, 135.5];
const ARCS = [
  { year: '1972', name: 'ベルギー(欧州での生産)', to: [50.8, 4.4], tag: ['second', '二次情報'] },
  { year: '2006', name: 'マレーシア OYL を買収', to: [3.1, 101.7], tag: ['second', '二次情報'] },
  { year: '2012', name: '米国 グッドマンを買収(37億ドル)', to: [29.8, -95.4], tag: ['fact', '事実'] },
];
const arcMat = new THREE.MeshBasicMaterial({ color: 0xffb454 });
const arcs = ARCS.map((a) => {
  const s = ll(...OSAKA), e = ll(...a.to);
  const mid = s.clone().add(e).multiplyScalar(0.5);
  const lift = R + s.distanceTo(e) * 0.45;
  mid.normalize().multiplyScalar(lift);
  const curve = new THREE.QuadraticBezierCurve3(s, mid, e);
  const geo = new THREE.TubeGeometry(curve, 120, 0.022, 8);
  const mesh = new THREE.Mesh(geo, arcMat);
  geo.setDrawRange(0, 0);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), arcMat);
  dot.position.copy(e);
  dot.visible = false;
  globe.add(mesh, dot);
  return { mesh, dot, total: geo.index.count, data: a, mid: a.to };
});
const home = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
home.position.copy(ll(...OSAKA));
globe.add(home);
function resetArcs() {
  arcs.forEach((a) => { a.mesh.geometry.setDrawRange(0, 0); a.dot.visible = false; });
}

/* ---------- 3Dの上に重ねる文字(地点の名前) ---------- */
const tmp = new THREE.Vector3();
// world: 世界座標の点。地球の裏側にあるときは文字を消す
function project(world, el, offsetY = 0) {
  tmp.copy(world);
  const visible = tmp.clone().normalize().dot(camera.position.clone().normalize()) > 0.15;
  tmp.project(camera);
  el.style.transform = `translate(${(tmp.x + 1) / 2 * W}px, ${(1 - tmp.y) / 2 * H + offsetY}px) translate(-50%, -100%)`;
  el.style.opacity = visible ? 1 : 0;
}

/* ---------- 共有キャンバスを、表示中のスライドへ移す ---------- */
let active = null;
const pin = new THREE.Vector3();
const clock = new THREE.Clock();
let idle = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (!active || !active.classList.contains('active')) return;
  // 触っていないときは、ゆっくり自転させる(4枚目だけ)
  if (active.id === 's04' && !reduceMotion) {
    idle += dt;
    if (idle > 4) globe.rotation.y += dt * 0.12;
  }
  active.querySelectorAll('[data-pin]').forEach((el) => {
    const k = +el.dataset.pin;
    if (active.id === 's04') {
      // 柱のてっぺん(形は高さ1を縦に伸ばしているので、ローカルの y=1 が先端)
      project(bars[k].localToWorld(pin.set(0, 1, 0)), el, -8);
    } else {
      project(arcs[k].dot.getWorldPosition(pin), el, -14);
      if (!arcs[k].dot.visible) el.style.opacity = 0;
    }
  });
  renderer.render(scene, camera);
});

/* ---------- 4枚目の操作 ---------- */
const s04 = document.getElementById('s04');
const tip = s04.querySelector('.globe-tip');
const fmt = (v) => `${(v / 100).toLocaleString('ja-JP', { maximumFractionDigits: 0 })}億円`;
const yoy = (r) => {
  const g = (r.v / r.prev - 1) * 100;
  return `${g >= 0 ? '+' : '−'}${Math.abs(g).toFixed(1)}%`;
};
function highlight(i) {
  bars.forEach((b, k) => { b.material = k === i || i < 0 ? barMat : dimMat; });
  s04.querySelectorAll('.region').forEach((el, k) => el.classList.toggle('on', k === i));
}
const dimMat = barMat.clone();
dimMat.opacity = 0.35;

s04.querySelectorAll('.region').forEach((el, i) => {
  const r = REGIONS[i];
  el.addEventListener('pointerenter', () => { idle = 0; highlight(i); turnTo(r.lat, r.lon); });
  el.addEventListener('focus', () => { idle = 0; highlight(i); turnTo(r.lat, r.lon); });
  el.addEventListener('pointerleave', () => highlight(-1));
});

// 柱に直接カーソルを合わせたとき
const ray = new THREE.Raycaster();
canvas.addEventListener('pointermove', (e) => {
  if (active !== s04) return;
  const rect = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), camera);
  const hit = ray.intersectObjects(bars)[0];
  if (!hit) { tip.style.opacity = 0; highlight(-1); return; }
  idle = 0;
  const r = REGIONS[hit.object.userData.index];
  highlight(hit.object.userData.index);
  const scale = rect.width / W;
  tip.innerHTML = `<b>${r.name}</b><br>${fmt(r.v)}(構成比 ${(r.v / TOTAL * 100).toFixed(1)}%)<br><span class="k">前期比 ${yoy(r)}</span>`;
  tip.style.left = `${(e.clientX - rect.left) / scale + 24}px`;
  tip.style.top = `${(e.clientY - rect.top) / scale - 20}px`;
  tip.style.opacity = 1;
});
canvas.addEventListener('pointerleave', () => { tip.style.opacity = 0; });

/* ---------- 5枚目の流れ ---------- */
const s05 = document.getElementById('s05');
let arcTl = null;
function playArcs() {
  arcTl?.kill();
  resetArcs();
  s05.querySelectorAll('.step').forEach((el) => el.classList.remove('on'));
  arcTl = gsap.timeline();
  arcs.forEach((a, i) => {
    const obj = { p: 0 };
    const mid = [(OSAKA[0] + a.data.to[0]) / 2, (OSAKA[1] + a.data.to[1]) / 2];
    arcTl
      .add(() => {
        turnTo(mid[0], mid[1], 1.1);
        s05.querySelectorAll('.step').forEach((el, k) => el.classList.toggle('on', k === i));
      })
      .to(obj, {
        p: 1, duration: reduceMotion ? 0 : 1.4, delay: reduceMotion ? 0 : 0.6, ease: 'power2.inOut',
        onUpdate: () => a.mesh.geometry.setDrawRange(0, Math.floor(a.total * obj.p / 3) * 3),
        onComplete: () => { a.dot.visible = true; },
      })
      .to({}, { duration: reduceMotion ? 0 : 0.8 });
  });
  // 最後に日本を中心にして、3本の弧をまとめて見せる
  arcTl.add(() => { turnTo(30, 160, 1.4); s05.querySelectorAll('.step').forEach((el) => el.classList.add('on')); });
}
s05.querySelector('.replay').addEventListener('click', playArcs);

/* ---------- スライドへの登録 ---------- */
// 4枚目は柱を長くした分、少し引いて画面に収める(5枚目は元の距離)
const CAM_Z = { s04: 11.8, s05: 10.5 };
function mount(slide) {
  active = slide;
  camera.position.z = CAM_Z[slide.id];
  camera.lookAt(0, 0, 0);
  slide.querySelector('.globe-host').appendChild(canvas);
  gsap.fromTo(slide.querySelectorAll('.reveal'), { opacity: 0, y: 20 },
    { opacity: 1, y: 0, duration: reduceMotion ? 0 : 0.6, stagger: reduceMotion ? 0 : 0.08 });
}
registerSlide('s04', {
  enter(slide) {
    mount(slide);
    resetArcs();
    home.visible = false;
    idle = 0;
    highlight(-1);
    turnTo(40, 40, 1.4);   // 欧州・アジアが正面、米国と日本が両端に見える向き
    growBars(true);
  },
  leave() { tip.style.opacity = 0; },
});
registerSlide('s05', {
  enter(slide) {
    mount(slide);
    home.visible = true;
    bars.forEach((b) => { b.material = dimMat; });
    // 5枚目の柱は背景なので、4枚目で伸ばす前の長さに戻す(伸びていないときはそのまま)
    bars.forEach((b) => {
      if (b.scale.y > 0.001) gsap.to(b.scale, { y: b.userData.h / MAXH, duration: reduceMotion ? 0 : 0.6, overwrite: true });
    });
    playArcs();
  },
  leave() { arcTl?.kill(); highlight(-1); },
});
