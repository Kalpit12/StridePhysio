// Stride 3D body map. Model: "3D Male Base Mesh" by orange-juice-games (CC0), via github.com/BoQsc/Godot-Male-Base-Mesh
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const stage = document.getElementById('stage');
const load = document.getElementById('load');
const AREAS = window.STRIDE_AREAS || [];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Anchor = bone + offset in the model's own space (model faces +X, its right side is +Z)
// side: 1 = shows from the front, -1 = shows from the back
const ANCHORS = {
  neck:     { bone: 'spine005',   off: [0.04, -0.045, 0],   side: 1,  turn: 0 },
  shoulder: { bone: 'upper_armR', off: [0.03, -0.005, -0.03],  side: 1,  turn: 0.35 },
  back:     { bone: 'spine001',   off: [-0.095, 0.02, 0],   side: -1, turn: Math.PI },
  elbow:    { bone: 'forearmL',   off: [-0.02, 0, 0],       side: 1,  turn: -0.35 },
  hip:      { bone: 'thighR',     off: [0.05, 0.02, 0.04],  side: 1,  turn: 0.3 },
  knee:     { bone: 'shinL',      off: [0.055, 0.01, 0],    side: 1,  turn: 0 },
  ankle:    { bone: 'footR',      off: [0.045, 0, 0],       side: 1,  turn: 0 }
};

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
} catch (e) {
  load.textContent = 'Choose an area on the right';
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
scene.add(new THREE.HemisphereLight(0xfff2dc, 0x3b2f20, 1.5));
const key = new THREE.DirectionalLight(0xfff6e8, 2.4); key.position.set(2, 3, 4); scene.add(key);
const rim = new THREE.DirectionalLight(0xd6b06a, 3.2); rim.position.set(-3, 2, -3); scene.add(rim);
const fill = new THREE.DirectionalLight(0xffe2b0, 0.6); fill.position.set(-3, -1, 2); scene.add(fill);

const pivot = new THREE.Group(); scene.add(pivot);
const markers = {};
const bones = {};
let model, center = new THREE.Vector3(), height = 2;
let angle = 0, target = 0, dragging = false, lastX = 0, idleT = 0, userTurned = false, visible = true;

function rotateBoneWorld(bone, axis, ang) {
  // rotate a bone about a world-space axis
  const pq = new THREE.Quaternion();
  bone.parent.getWorldQuaternion(pq);
  const r = new THREE.Quaternion().setFromAxisAngle(axis, ang);
  const local = pq.clone().invert().multiply(r).multiply(pq);
  bone.quaternion.premultiply(local);
}

function onFail(err) { console.error('Stride 3D:', err); load.textContent = 'Choose an area on the right'; }
fetch('assets/body.json').then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(({ glb }) => {
  const bin = Uint8Array.from(atob(glb), (c) => c.charCodeAt(0)).buffer;
  new GLTFLoader().parse(bin, '', onModel, onFail);
}).catch(onFail);

function onModel(g) {
  model = g.scene;
  model.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (o.isMesh) {
      o.material = new THREE.MeshPhysicalMaterial({
        color: 0xe6d6b4, roughness: 0.5, metalness: 0.05,
        sheen: 0.6, sheenColor: new THREE.Color(0xd6b06a), sheenRoughness: 0.6,
        clearcoat: 0.15, clearcoatRoughness: 0.6
      });
      o.frustumCulled = false;
      // smooth the low-poly facets: drop UV seams, weld, recompute normals
      let geo = o.geometry.clone();
      geo.deleteAttribute('uv'); geo.deleteAttribute('normal');
      geo = mergeVertices(geo, 1e-4); geo.computeVertexNormals();
      o.geometry = geo;
    }
  });
  model.updateMatrixWorld(true);
  // relax the T-pose into a natural standing pose
  const X = new THREE.Vector3(1, 0, 0);
  if (bones.upper_armL) rotateBoneWorld(bones.upper_armL, X, -0.36);
  if (bones.upper_armR) rotateBoneWorld(bones.upper_armR, X, 0.36);
  model.updateMatrixWorld(true);
  // turn the palms in towards the thighs
  const Y = new THREE.Vector3(0, 1, 0);
  if (bones.handL) rotateBoneWorld(bones.handL, X, -0.15);
  if (bones.handR) rotateBoneWorld(bones.handR, X, 0.15);
  model.updateMatrixWorld(true);

  model.rotation.y = -Math.PI / 2; // face the viewer
  pivot.add(model);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  box.getCenter(center); height = box.getSize(new THREE.Vector3()).y;
  model.position.sub(center);
  center.set(0, 0, 0);

  AREAS.forEach((a) => {
    const b = document.createElement('button');
    b.className = 'mk'; b.dataset.id = a.id; b.setAttribute('aria-label', a.l);
    b.innerHTML = `<span>${a.l}</span>`;
    b.addEventListener('click', (e) => { e.stopPropagation(); window.stridePick(a.id); });
    stage.appendChild(b);
    markers[a.id] = b;
  });
  if (window.strideCurrent) focus(window.strideCurrent, true);
  load.remove();
  resize();
  tick();
}

function focus(id, instant) {
  Object.values(markers).forEach((m) => m.classList.toggle('on', m.dataset.id === id));
  const an = ANCHORS[id]; if (!an) return;
  // turn the shortest way to this area's angle
  const full = Math.PI * 2;
  let t = an.turn, d = ((t - angle) % full + full * 1.5) % full - full / 2;
  target = angle + d; userTurned = true; idleT = 0;
  if (instant) angle = target;
}
addEventListener('stride:area', (e) => focus(e.detail));

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  cam.aspect = w / h;
  // fit the figure inside the arch: the arch spans 8%..90% of the stage height
  const fill = 0.74;                                  // share of the stage height the body uses
  const tanH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  let dist = height / (fill * 2 * tanH);
  const widthNeed = 0.62 / (cam.aspect * 2 * tanH * 0.8); // keep the arms inside the arch sides
  dist = Math.max(dist, widthNeed);
  const viewH = 2 * dist * tanH;
  const shift = viewH * 0.01;                         // sit the body slightly high, centred in the arch
  cam.position.set(0, -shift, dist);
  cam.lookAt(0, -shift, 0);
  cam.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);

// drag to rotate
stage.addEventListener('pointerdown', (e) => { if (e.target.closest('.mk')) return; dragging = true; lastX = e.clientX; stage.setPointerCapture(e.pointerId); });
stage.addEventListener('pointermove', (e) => { if (!dragging) return; const dx = e.clientX - lastX; lastX = e.clientX; target += dx * 0.012; userTurned = true; idleT = 0; });
const end = () => { dragging = false; };
stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
stage.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') target -= 0.4; if (e.key === 'ArrowRight') target += 0.4; });

new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(stage);

const v = new THREE.Vector3(), n = new THREE.Vector3(), camDir = new THREE.Vector3();
let last = performance.now(), breath = 0;
function tick(now = performance.now()) {
  requestAnimationFrame(tick);
  if (!visible) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  idleT += dt;
  // gentle idle sway when the visitor hasn't touched it for a while
  if (!reduce && !dragging && idleT > 4) { target += dt * 0.25; userTurned = false; }
  angle += (target - angle) * Math.min(1, dt * (reduce ? 20 : 5));
  pivot.rotation.y = angle;
  if (!reduce) { breath += dt; pivot.position.y = Math.sin(breath * 1.4) * 0.004; }
  pivot.updateMatrixWorld(true);
  renderer.render(scene, cam);

  const w = stage.clientWidth, h = stage.clientHeight;
  for (const id in markers) {
    const an = ANCHORS[id]; const bone = bones[an?.bone]; if (!bone) continue;
    bone.getWorldPosition(v);
    // offset in model space -> world
    n.set(an.off[0], an.off[1], an.off[2]).applyQuaternion(model.getWorldQuaternion(new THREE.Quaternion()));
    v.add(n);
    // facing test: the side the marker sits on vs camera direction
    camDir.set(an.side, 0, 0).applyQuaternion(model.getWorldQuaternion(new THREE.Quaternion()));
    const facing = camDir.z > 0.15;
    v.project(cam);
    const m = markers[id];
    m.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px,${(-v.y * 0.5 + 0.5) * h}px)`;
    m.classList.toggle('hide', !facing);
  }
}
