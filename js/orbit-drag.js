// ===== 3Dをつかんで回す(全3Dスライド共通) =====
// カメラの動き(GSAP)はそのまま使い、描く直前だけ「見ている点のまわり」にカメラを回す。
// 描き終えたら元の位置に戻すので、GSAPのトゥイーンとぶつからない。
import * as THREE from 'three';
import { reduceMotion } from './deck.js';

export function orbitDrag(canvas, { pitchMin = -0.35, pitchMax = 0.5, yawMax = Infinity, speed = 0.006 } = {}) {
  canvas.classList.add('interactive', 'grab');
  let yaw = 0, pitch = 0, vYaw = 0, dragging = false, moved = 0, lastX = 0, lastY = 0, lastT = 0;

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY; lastT = performance.now(); vYaw = 0;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('grabbing');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY, now = performance.now();
    moved += Math.abs(dx) + Math.abs(dy);
    yaw = Math.max(-yawMax, Math.min(yawMax, yaw - dx * speed));
    pitch = Math.max(pitchMin, Math.min(pitchMax, pitch + dy * speed));
    vYaw = (-dx * speed) / Math.max(1, now - lastT) * 1000;   // 1秒あたり
    lastX = e.clientX; lastY = e.clientY; lastT = now;
  });
  const up = () => {
    if (!dragging) return;
    dragging = false; canvas.classList.remove('grabbing');
    if (performance.now() - lastT > 80) vYaw = 0;   // 止めてから離したら慣性なし
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  // ドラッグした後の click は、看板や工程を選ぶクリックとして扱わない
  canvas.addEventListener('click', (e) => { if (moved > 6) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);

  const base = new THREE.Vector3(), off = new THREE.Vector3(), sph = new THREE.Spherical();
  const api = {
    get dragged() { return moved > 6; },
    // 今の回し具合(操作のテストが読むだけ。描画には使わない)
    get angle() { return { yaw, pitch }; },
    // 毎フレーム: 慣性で少し回ってから止まる
    update(dt) {
      if (dragging || !vYaw) return;
      yaw += vYaw * dt;
      if (Math.abs(yaw) > yawMax) { yaw = Math.sign(yaw) * yawMax; vYaw = 0; }
      vYaw *= Math.pow(0.04, dt);
      if (Math.abs(vYaw) < 0.01) vYaw = 0;
    },
    // 描く前に呼ぶ。look は見ている点
    begin(camera, look) {
      base.copy(camera.position);
      if (yaw || pitch) {
        off.subVectors(base, look);
        sph.setFromVector3(off);
        sph.theta += yaw;
        sph.phi = Math.max(0.15, Math.min(Math.PI / 2 - 0.05, sph.phi - pitch));
        camera.position.copy(look).add(off.setFromSpherical(sph));
      }
      camera.lookAt(look);
    },
    // 描いた後に呼ぶ(GSAPが動かしている元の位置へ戻す)
    end(camera) { camera.position.copy(base); },
    // 角度を正面に戻す
    reset(animate = true) {
      vYaw = 0;
      yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));   // 何周も回していても、近い向きから戻す
      if (!animate || reduceMotion) { yaw = 0; pitch = 0; return; }
      const o = { yaw, pitch };
      const tick = () => {
        o.yaw *= 0.85; o.pitch *= 0.85; yaw = o.yaw; pitch = o.pitch;
        if (Math.abs(o.yaw) + Math.abs(o.pitch) > 0.002 && !dragging) requestAnimationFrame(tick); else if (!dragging) { yaw = 0; pitch = 0; }
      };
      tick();
    },
    // 発表者ビューのボタンから回す(dir: -1 で左、1 で右。慣性で約0.5ラジアン回る)
    nudge(dir) { vYaw = -dir * 1.6; },
  };
  canvas.__orbit = api;
  return api;
}
