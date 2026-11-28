// ===== 13枚目: まとめ。1枚目の室外機に寄った画から引いて、地球儀とデータセンターも映す =====
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gsap } from 'gsap';
import * as d3 from 'd3';
import { feature } from 'topojson-client';
import { registerSlide, reduceMotion } from './deck.js';
import { orbitDrag } from './orbit-drag.js';

const slide = document.getElementById('s13');
const canvas = slide.querySelector('.stage');
const W = 1160, H = 1080;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, W / H, 0.1, 100);
scene.add(new THREE.HemisphereLight(0xffffff, 0x9fb7d0, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(4, 8, 6);
scene.add(sun);

// 3つの台(手前の中央が室外機、奥の左が地球儀、奥の右がデータセンター)
const SPOTS = { unit: new THREE.Vector3(0, 0, 1.2), globe: new THREE.Vector3(-3.0, 0, -2.2), dc: new THREE.Vector3(3.0, 0, -2.2) };
const padMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
for (const [k, p] of Object.entries(SPOTS)) {
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(k === 'unit' ? 1.6 : 1.9, k === 'unit' ? 1.7 : 2.0, 0.2, 64), padMat);
  pad.position.copy(p).setY(-0.1);
  scene.add(pad);
}
// 台と台をつなぐ光の線
const lineMat = new THREE.LineDashedMaterial({ color: 0x0097e0, dashSize: 0.18, gapSize: 0.12 });
for (const k of ['globe', 'dc']) {
  const g = new THREE.BufferGeometry().setFromPoints([SPOTS.unit.clone().setY(0.02), SPOTS[k].clone().setY(0.02)]);
  const l = new THREE.Line(g, lineMat); l.computeLineDistances(); scene.add(l);
}

// 室外機
let mixer = null;
const loader = new GLTFLoader();
loader.load('assets/models/outdoor-unit.glb', (gltf) => {
  const m = gltf.scene; m.position.copy(SPOTS.unit); m.rotation.y = -0.35; scene.add(m);
  mixer = new THREE.AnimationMixer(m);
  gltf.animations.forEach((c) => mixer.clipAction(c).play());
});
// データセンター(ラック3台)
loader.load('assets/models/server-rack.glb', (gltf) => {
  [-0.65, 0, 0.65].forEach((dx) => {
    const r = gltf.scene.clone(true);
    r.position.set(SPOTS.dc.x + dx, 0, SPOTS.dc.z);
    r.scale.setScalar(0.85);
    scene.add(r);
  });
});
// 地球儀
const globe = new THREE.Group();
globe.position.copy(SPOTS.globe).setY(1.25);
scene.add(globe);
const tex = document.createElement('canvas'); tex.width = 1024; tex.height = 512;
const mapTex = new THREE.CanvasTexture(tex); mapTex.colorSpace = THREE.SRGBColorSpace;
globe.add(new THREE.Mesh(new THREE.SphereGeometry(1.1, 64, 48), new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.85 })));
fetch('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-110m.json').then((r) => r.json()).then((topo) => {
  const ctx = tex.getContext('2d');
  ctx.fillStyle = '#123a63'; ctx.fillRect(0, 0, 1024, 512);
  const path = d3.geoPath(d3.geoEquirectangular().scale(1024 / (2 * Math.PI)).translate([512, 256]), ctx);
  ctx.beginPath(); path(feature(topo, topo.objects.land)); ctx.fillStyle = '#dbe9f7'; ctx.fill();
  mapTex.needsUpdate = true;
});

// 3Dの上の名札
const labels = [...slide.querySelectorAll('.spot')];
const LABEL_AT = [SPOTS.unit.clone().setY(2.1), SPOTS.globe.clone().setY(2.75), SPOTS.dc.clone().setY(2.15)];

const cam = { px: 1.4, py: 1.5, pz: 4.6, lx: 0, ly: 0.9, lz: 1.2 };
const NEAR = { ...cam };
const FAR = { px: -0.6, py: 6.6, pz: 13.6, lx: -0.9, ly: 0.6, lz: -0.8 };

const v = new THREE.Vector3();
const lookAt = new THREE.Vector3();
const orbit = orbitDrag(canvas, { yawMax: 0.7, pitchMin: -0.3, pitchMax: 0.3 });
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (!slide.classList.contains('active')) return;
  const run = reduceMotion ? 0 : dt;
  mixer?.update(run);
  globe.rotation.y += run * 0.25;
  camera.position.set(cam.px, cam.py, cam.pz);
  orbit.update(dt);
  orbit.begin(camera, lookAt.set(cam.lx, cam.ly, cam.lz));
  renderer.render(scene, camera);
  LABEL_AT.forEach((p, i) => {
    v.copy(p).project(camera);
    labels[i].style.transform = `translate(${(v.x + 1) / 2 * W}px, ${(1 - v.y) / 2 * H}px) translate(-50%, -100%)`;
  });
  orbit.end(camera);
});

registerSlide('s13', {
  enter() {
    Object.assign(cam, NEAR);
    orbit.reset(false);
    gsap.killTweensOf(cam);
    gsap.to(cam, { ...FAR, duration: reduceMotion ? 0 : 3.2, delay: reduceMotion ? 0 : 0.5, ease: 'power2.inOut' });
    gsap.fromTo(labels, { opacity: 0 }, { opacity: 1, duration: reduceMotion ? 0 : 0.5, stagger: reduceMotion ? 0 : 0.2, delay: reduceMotion ? 0 : 3.0 });
    gsap.fromTo(slide.querySelectorAll('.reveal'), { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: reduceMotion ? 0 : 0.6, stagger: reduceMotion ? 0 : 0.1 });
    gsap.fromTo(slide.querySelectorAll('.q'), { opacity: 0, x: -30 },
      { opacity: 1, x: 0, duration: reduceMotion ? 0 : 0.5, stagger: reduceMotion ? 0 : 0.25, delay: reduceMotion ? 0 : 2.4 });
  },
});
