// ===== 3枚目: 3D年表の道。カメラが道を進み、年の看板を1つずつ訪ねる =====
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
const EV = [
  { y: '1924', t: '大阪で創業', era: 0, tags: ['fact', 'second'],
    b: '合資会社大阪金属工業所として創業。航空機用ラジエーターチューブを作る町工場で、創業時は15人だった(15人は会長の振り返り)。' },
  { y: '1930年代', t: '冷媒(フロン)を国産化', era: 0, tags: ['fact', 'second'],
    b: 'フッ素系冷媒の国産化に取り組み、冷凍機も製品化した。製造開始の年は資料で1935・1938・1942年と食い違うため、年代で示す。' },
  { y: '1958', t: 'ルームエアコンに進出', era: 1, tags: ['fact'],
    b: '冷媒と冷凍機の技術を、家庭とオフィスの空調へ広げた。1963年に社名をダイキン工業に変えた。' },
  { y: '1970', t: '滋賀で量産を始める', era: 1, tags: ['fact'],
    b: '滋賀製作所を設立し、ルームエアコンを量産。1982年にはビル用マルチエアコンを発売した。' },
  { y: '1994', t: '空調に絞り込む', era: 2, tags: ['second'],
    b: '井上礼之社長のもとで、事業の選択と集中、グローバル化を進めたと伝えられる。' },
  { y: '2006', t: 'マレーシアOYLを買収', era: 2, tags: ['second'],
    b: 'アジアの空調大手を約2,400億円台で買収。2010年には空調の売上で世界1位になったと伝えられる。' },
  { y: '2012', t: '米国グッドマンを買収', era: 2, tags: ['fact'],
    b: '総額37億ドル(約2,960億円)で買収し、北米の住宅用空調に本格参入した。' },
  { y: '2024', t: '創業100周年', era: 3, tags: ['fact'],
    b: '15人の町工場は、連結で10万人を超えるグループになった。' },
  { y: '2026', t: 'FUSION30 を発表', era: 3, tags: ['news'],
    b: '2030年度までの戦略経営計画。利益率の回復と、機器の売り切りからソリューションへの転換を掲げる(11枚目)。' },
];

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xdcebf8, 30, 75);
const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 200);
scene.add(new THREE.HemisphereLight(0xffffff, 0x9fb7d0, 1.7));
const sun = new THREE.DirectionalLight(0xffffff, 1.4);
sun.position.set(6, 12, 8);
scene.add(sun);

// 地面
const ground = new THREE.Mesh(new THREE.CircleGeometry(120, 48), new THREE.MeshStandardMaterial({ color: 0xe3eef8, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.02;
scene.add(ground);

/* ---------- 道(手前から奥へ、左右に曲がりながら進む) ---------- */
const curve = new THREE.CatmullRomCurve3([
  [0, 0, 8], [3, 0, 0], [-3, 0, -8], [3, 0, -16], [-3, 0, -24],
  [3, 0, -32], [-3, 0, -40], [3, 0, -48], [-2, 0, -56], [0, 0, -62],
].map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal');
const U = EV.map((_, i) => 0.11 + i * (0.86 / (EV.length - 1)) * 0.95);   // 看板の位置(道の上の割合)
const eraOf = (u) => { let e = 0; U.forEach((ui, i) => { if (u >= ui - 0.045) e = EV[i].era; }); return e; };

const UP = new THREE.Vector3(0, 1, 0);
const sideAt = (u) => new THREE.Vector3().crossVectors(curve.getTangentAt(u), UP).normalize();
{
  const N = 400, half = 1.3;
  const posArr = [], colArr = [], idx = [];
  const asphalt = new THREE.Color(0x5d6b7a);
  for (let i = 0; i <= N; i++) {
    const u = i / N, p = curve.getPointAt(u), s = sideAt(u);
    for (const k of [-1, 1]) {
      const q = p.clone().addScaledVector(s, k * half);
      posArr.push(q.x, 0.01, q.z);
      colArr.push(asphalt.r, asphalt.g, asphalt.b);
    }
    if (i < N) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));

  // 路肩の線(時代の色)と、中央の破線
  const dash = new THREE.BoxGeometry(0.12, 0.02, 0.5);
  const edge = new THREE.BoxGeometry(0.16, 0.03, 0.2);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eraMats = ERAS.map((e) => new THREE.MeshStandardMaterial({ color: e.color, emissive: e.color, emissiveIntensity: 0.25 }));
  for (let i = 0; i <= 300; i++) {
    const u = i / 300, p = curve.getPointAt(u), t = curve.getTangentAt(u), s = sideAt(u);
    const ang = Math.atan2(t.x, t.z);
    if (i % 3 === 0) {
      const d = new THREE.Mesh(dash, dashMat);
      d.position.set(p.x, 0.02, p.z); d.rotation.y = ang; scene.add(d);
    }
    for (const k of [-1, 1]) {
      const e = new THREE.Mesh(edge, eraMats[eraOf(u)]);
      e.position.copy(p).addScaledVector(s, k * (half - 0.08)); e.position.y = 0.025;
      e.rotation.y = ang; scene.add(e);
    }
  }
}

/* ---------- 看板 ---------- */
function drawBoard(ctx, ev, on) {
  const c = ERAS[ev.era].color;
  ctx.clearRect(0, 0, 640, 400);
  ctx.fillStyle = on ? '#ffffff' : '#f4f8fc';
  ctx.beginPath(); ctx.roundRect(4, 4, 632, 392, 28); ctx.fill();
  ctx.lineWidth = on ? 10 : 4; ctx.strokeStyle = c; ctx.stroke();
  ctx.fillStyle = c;
  ctx.beginPath(); ctx.roundRect(4, 4, 632, 44, [28, 28, 0, 0]); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '700 28px "Noto Sans JP"'; ctx.textBaseline = 'middle';
  ctx.fillText(ERAS[ev.era].name, 28, 27);
  ctx.fillStyle = '#0b2545'; ctx.textBaseline = 'alphabetic';
  ctx.font = `900 ${ev.y.length > 4 ? 104 : 136}px "Noto Sans JP"`;
  ctx.fillText(ev.y, 28, 205);
  ctx.font = '700 50px "Noto Sans JP"';
  ctx.fillText(ev.t, 28, 300);
  ctx.font = '500 28px "Noto Sans JP"'; ctx.fillStyle = '#6f8299';
  ctx.fillText(ev.tags.map((t) => TAG[t]).join('・'), 28, 360);
}
const boards = EV.map((ev, i) => {
  const u = U[i], p = curve.getPointAt(u), s = sideAt(u);
  const k = i % 2 === 0 ? 1 : -1;            // 左右交互に立てる
  const base = p.clone().addScaledVector(s, k * 2.6);
  const grp = new THREE.Group();
  grp.position.copy(base);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x8a97a6, metalness: 0.4, roughness: 0.5 });
  for (const dx of [-1.1, 1.1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.0, 10), postMat);
    post.position.set(dx, 1.0, 0); grp.add(post);
  }
  const cv = document.createElement('canvas'); cv.width = 640; cv.height = 400;
  const ctx = cv.getContext('2d');
  drawBoard(ctx, ev, false);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.0), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }));
  board.position.y = 2.6; board.userData.i = i;
  grp.add(board);
  // 看板は道の手前(来る方向)を向け、少し道の内側へひねる
  const back = curve.getPointAt(Math.max(0, u - 0.05));
  grp.lookAt(back.x, 0, back.z);
  grp.rotateY(-k * 0.35);
  scene.add(grp);
  return { grp, board, ctx, tex, ev, look: base.clone().setY(2.4), u, k };
});
document.fonts?.load('900 100px "Noto Sans JP"').then(() => boards.forEach((b, i) => { drawBoard(b.ctx, b.ev, i === cur); b.tex.needsUpdate = true; }));

// 道の終わりに、1枚目の室外機を置く
let mixer = null;
new GLTFLoader().load('assets/models/outdoor-unit.glb', (gltf) => {
  const m = gltf.scene;
  const end = curve.getPointAt(0.985);
  m.position.set(end.x, 0, end.z - 1.5);
  m.scale.setScalar(1.4);
  scene.add(m);
  mixer = new THREE.AnimationMixer(m);
  gltf.animations.forEach((c) => mixer.clipAction(c).play());
});

/* ---------- カメラの移動 ---------- */
const cam = { px: 0, py: 0, pz: 0, lx: 0, ly: 0, lz: 0 };
const OVERVIEW = { px: 20, py: 30, pz: 16, lx: 0, ly: 0, lz: -26 };
function stationView(i) {
  const b = boards[i];
  const back = curve.getPointAt(Math.max(0, b.u - 0.1));
  const p = back.clone().addScaledVector(sideAt(b.u), -b.k * 1.2);
  return { px: p.x, py: 3.6, pz: p.z, lx: b.look.x, ly: b.look.y, lz: b.look.z };
}
function fly(to, d = 1.6) {
  gsap.to(cam, { ...to, duration: reduceMotion ? 0 : d, ease: 'power2.inOut', overwrite: true });
}
Object.assign(cam, OVERVIEW);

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
function go(i) {
  cur = Math.max(-1, Math.min(EV.length - 1, i));
  boards.forEach((b, j) => { drawBoard(b.ctx, b.ev, j === cur); b.tex.needsUpdate = true; });
  chips.querySelectorAll('.year').forEach((c, j) => c.setAttribute('aria-pressed', j === cur));
  if (cur < 0) {
    fly(OVERVIEW);
    card.innerHTML = `<div class="y">1924 → 2026</div><div class="t">約100年の道のり</div>
      <p>道の色は時代の区切り。年を押すか「次へ」で、看板を1つずつ訪ねます。</p>
      <div class="eras">${ERAS.map((e) => `<span><i style="background:${e.color}"></i>${e.name}</span>`).join('')}</div>`;
    return;
  }
  const ev = EV[cur];
  fly(stationView(cur));
  card.innerHTML = `<div class="y" style="color:${ERAS[ev.era].color}">${ev.y}</div><div class="t">${ev.t}</div><p>${ev.b}</p>
    <div>${ev.tags.map((t) => `<span class="tag ${t}">${TAG[t]}</span>`).join('')}</div>`;
  gsap.fromTo(card, { opacity: 0, x: -16 }, { opacity: 1, x: 0, duration: reduceMotion ? 0 : 0.4 });
}
slide.querySelector('.nav-prev').addEventListener('click', () => go(cur - 1));
slide.querySelector('.nav-next').addEventListener('click', () => go(cur + 1));
slide.querySelector('.nav-all').addEventListener('click', () => go(-1));

// 看板をクリックしても、その年へ
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
canvas.addEventListener('click', (e) => {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(boards.map((b) => b.board))[0];
  if (hit) go(hit.object.userData.i);
});
canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  canvas.style.cursor = ray.intersectObjects(boards.map((b) => b.board)).length ? 'pointer' : 'default';
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (!slide.classList.contains('active')) return;
  mixer?.update(reduceMotion ? 0 : dt);
  camera.position.set(cam.px, cam.py, cam.pz);
  camera.lookAt(cam.lx, cam.ly, cam.lz);
  renderer.render(scene, camera);
});

registerSlide('s03', {
  enter() {
    gsap.fromTo(slide.querySelectorAll('.reveal'), { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: reduceMotion ? 0 : 0.6, stagger: reduceMotion ? 0 : 0.08 });
    gsap.killTweensOf(cam);
    Object.assign(cam, OVERVIEW);
    go(-1);
  },
});
