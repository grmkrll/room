// Рендер, свет, камеры и выбор предметов. Кадр рисуется только при изменениях.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { EffectComposer } from '../vendor/three/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/three/postprocessing/RenderPass.js';
import { GTAOPass } from '../vendor/three/postprocessing/GTAOPass.js';
import { OutputPass } from '../vendor/three/postprocessing/OutputPass.js';
import { ROOM, WINDOW, DOOR, SWITCH, SOFA, BED, DESK, SHELF, TV, WARDROBE, PRINTER, PS_SHELF, layout } from './data.js';
import { buildRoom, buildDimensions } from './room.js';
import { whenLoaded } from './kit.js';

const W = ROOM.w / 100, L = ROOM.l / 100, H = ROOM.h / 100, V = (x, y, z) => new THREE.Vector3(x, y, z);
const doorX = (DOOR.x + DOOR.w / 2) / 100, swX = (DOOR.x - DOOR.casingOut - SWITCH.fromCasing) / 100;

// dir – откуда смотрим на target, size – что должно поместиться в кадр, м.
const VIEWS = {
  all: { target: V(W / 2, .92, L / 2 + .25), dir: V(.08, .85, -1), size: [3.9, 4.9], fov: 34 },
  west: { target: V(W / 2, H / 2, 0), dir: V(0, 0, 1), size: [2.75, 2.75], fov: 46, hide: ['chairs'] },
  east: { target: V(W / 2, H / 2, L), dir: V(0, 0, -1), size: [2.75, 2.75], fov: 46, hide: ['chairs'] },
  south: { target: V(0, H / 2, L / 2), dir: V(1, 0, 0), size: [3.75, 2.75], fov: 32, hide: ['north', 'chairs'] },
  north: { target: V(W, H / 2, L / 2), dir: V(-1, 0, 0), size: [3.75, 2.75], fov: 32, hide: ['south'] },
  ceiling: { target: V(W / 2, H, L / 2), dir: V(0, -1, .02), size: [2.8, 3.8], fov: 40 },
  inside: { eye: V(1.08, 1.6, 3.36), look: V(1.28, 1.02, .2), fov: 68 },
};
const FOCUS = {
  door: { target: V(doorX, 1.04, L), dir: V(.1, .06, -1), size: [1.3, 2.3], fov: 42, open: false, hide: ['chairs'] },
  hinge: { target: V((DOOR.x + DOOR.w - 4) / 100, 1.77, L + .012), dir: V(-1, .16, 1.0), size: [.24, .19], fov: 26, open: true, keep: 'east', hide: ['chairs'] },
  handle: { target: V((DOOR.x + 11) / 100, .97, L - .03), dir: V(.35, .28, -1), size: [.34, .3], fov: 30, open: false, hide: ['chairs'] },
  'ceiling-tile': { target: V(W / 2, H, 1.7), dir: V(.1, -.75, 1), size: [1.7, 1.2], fov: 45 },
  lamp: { target: V(W / 2, H - .04, L / 2), dir: V(.1, -.62, -1), size: [.75, .55], fov: 40 },
  switch: { target: V(swX, .9, L), dir: V(.5, .16, -1), size: [.26, .22], fov: 30, hide: ['chairs'] },
  'ceiling-plinth': { target: V(W - .12, H - .12, .15), dir: V(-.8, -.32, 1), size: [.7, .5], fov: 38 },
  corner: { target: V((WINDOW.x + 6) / 100, (WINDOW.sill + WINDOW.h - 6) / 100, 0), dir: V(.55, -.22, 1), size: [.5, .4], fov: 34, curtain: false, hide: ['chairs'] },
  curtain: { target: V(W / 2, 1.25, .1), dir: V(-.12, .02, 1), size: [2.6, 2.75], fov: 48, hide: ['chairs'] },
  wallpaper: { target: V(W, 1.6, 2.35), dir: V(-1, .02, .35), size: [1.2, .9], fov: 38, hide: ['chairs'] },
  linoleum: { target: V(W / 2, 0, 1.75), dir: V(-.12, .85, 1), size: [1.9, 1.5], fov: 42, hide: ['chairs', 'bed'] },
  'floor-plinth': { target: V(1.4, .05, .02), dir: V(-.45, .5, 1), size: [.62, .45], fov: 36, curtain: false, hide: ['chairs', 'bed'] },
  sofa: { target: V(.4, .42, (SOFA.z + SOFA.w / 2) / 100), dir: V(1, .34, .42), size: [2.5, 1.5], fov: 44, hide: ['north', 'chairs'] },
  tv: { target: V(W, (TV.y - 14) / 100, TV.z / 100), dir: V(-1, .04, .3), size: [1.7, 1.3], fov: 44, hide: ['south', 'chairs'] },
  'tv-table': { target: V(W - .3, .62, TV.z / 100), dir: V(-1, .32, .42), size: [2, 1.6], fov: 46, hide: ['south', 'chairs'] },
  monitors: { target: V(W - .2, 1.13, 2.35), dir: V(-1, .16, .14), size: [1.75, 1.25], fov: 46, hide: ['south', 'chairs'] },
  laptop: { target: V(W - .3, .86, .85), dir: V(-1, .5, .3), size: [.95, .7], fov: 40, hide: ['south', 'chairs'] },
  printer: { target: V(W - .2, .84, 2.99), dir: V(-1, .55, .3), size: [.95, .7], fov: 40, hide: ['south', 'chairs'] },
  ps5: { target: V(W - .32, .9, 1.5), dir: V(-1, .5, -.3), size: [.95, .82], fov: 40, hide: ['south', 'chairs'] },
  desk: { target: V(W - .3, .45, 2.35), dir: V(-1, .42, -.5), size: [1.95, 1.3], fov: 46, hide: ['south', 'chairs'] },
  chairs: { target: V(W - .75, .6, 1.7), dir: V(-.7, .62, -1), size: [2.3, 1.55], fov: 44, hide: ['south'] },
  wardrobe: { target: V(.3, 1.08, (ROOM.l - WARDROBE.u - WARDROBE.w / 2) / 100), dir: V(1, .1, -.62), size: [1.6, 2.4], fov: 50, hide: ['north', 'chairs'] },
  shelf: { target: V((DOOR.x + DOOR.w + DOOR.casingOut + (ROOM.w - DOOR.x - DOOR.w - DOOR.casingOut) / 2) / 100, (SHELF.y + SHELF.h / 2) / 100, L - .1), dir: V(-.42, .1, -1), size: [1.35, 1.0], fov: 42, open: false, hide: ['chairs'] },
};

// предметы, которые во второй расстановке стоят в другом месте
const NOTE = layout(null, 'window'), noteZ = (NOTE.z + NOTE.table.w / 2) / 100, FOCUS_WINDOW = {
  sofa: { target: V((BED.gap + BED.w / 2) / 100, .3, (BED.z + BED.d / 2) / 100), dir: V(.5, .85, 1), size: [2.5, 1.7], fov: 44, hide: ['south', 'chairs'] },
  'tv-table': { target: V(.3, .62, noteZ), dir: V(1, .4, -.28), size: [1.75, 1.45], fov: 44, hide: ['north', 'chairs'] },
  laptop: { target: V(.32, .84, noteZ), dir: V(1, .55, -.3), size: [.95, .7], fov: 40, hide: ['north', 'chairs'] },
  ps5: { target: V(W - .15, .98, (PS_SHELF.z + PS_SHELF.w / 2) / 100), dir: V(-1, .32, -.35), size: [.8, .75], fov: 40, hide: ['south', 'chairs'] },
  chairs: { target: V(W / 2, .55, 2.1), dir: V(.12, .95, -1), size: [2.5, 1.7], fov: 44 },
};

const FURN = new Set(['sofa', 'tv', 'tv-table', 'desk', 'shelf', 'wardrobe', 'monitors', 'laptop', 'printer', 'curtain', 'ps5', 'chairs']);

export function createScene(canvas, on, start = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .03, 40);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose();
  scene.environmentIntensity = .36;

  const room = buildRoom(), { G } = room; scene.add(room.root);
  const dims = buildDimensions(G);

  // небо из окна, отражённый свет от пола и солнце
  const hemi = new THREE.HemisphereLight(0xfffdf8, 0xebe6df, 1.85); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.3); sun.position.set(-1.1, 4.5, -4.2); sun.target.position.set(1.45, .3, 1.5);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0002; sun.shadow.normalBias = .012; sun.shadow.radius = 5;
  Object.assign(sun.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: .5, far: 12 }); scene.add(sun, sun.target);
  const sky = new THREE.PointLight(0xfbfbff, 1.25, 0, 1.2); sky.position.set((WINDOW.x + WINDOW.w / 2) / 100, 1.6, .5); scene.add(sky);
  const lamp = new THREE.PointLight(0xffe3c0, 0, 0, 1.5); lamp.position.set(W / 2, H - .75, L / 2); scene.add(lamp); // слабый отсвет на потолке
  const beam = new THREE.SpotLight(0xffe3c0, 0, 0, Math.PI / 2 * .985, .1, 1.4); beam.position.set(W / 2, H - .1, L / 2); beam.target.position.set(W / 2, 0, L / 2); scene.add(beam, beam.target); // основной свет люстры вниз и на стены

  // мягкое затенение в стыках; на слабых устройствах без него
  const pad = { t: 0, r: 0, b: 0, l: 0 }; // место под кнопками и карточкой
  const coarse = matchMedia('(pointer: coarse)').matches;
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  const ao = new GTAOPass(scene, camera, 1, 1); ao.blendIntensity = .9;
  ao.updateGtaoMaterial({ radius: .32, distanceExponent: 1.4, thickness: .25, scale: 1.1, samples: coarse ? 8 : 16, distanceFallOff: 1, screenSpaceRadius: false });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, radiusExponent: 1, rings: 2, samples: 16 });
  // подписи, стекло и пятна теней не участвуют в расчёте затенения
  ao._overrideVisibility = function () {
    scene.traverse(o => { if (o.visible && (o.isLine || o.isSprite || o.userData.noAO || (o.isMesh && o.material.transparent))) { o.visible = false; this._visibilityCache.push(o); } });
  };
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(ao); 
  // Пока камера стоит, кадры со сдвигом меньше пикселя усредняются: кромки и тени становятся ровными.
  const out = new OutputPass(), STILL = coarse ? 8 : 16; let shot = 0; composer.addPass(out);
  Object.assign(out.material, { blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, transparent: true });
  const outRender = out.render.bind(out);
  out.render = (...a) => { const c = renderer.autoClear; renderer.autoClear = false; outRender(...a); renderer.autoClear = c; };
  const halton = (i, b) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r - .5; };
  function paint() {
    const w = canvas.clientWidth, h = canvas.clientHeight, k = 1 / renderer.getPixelRatio(), n = ++shot;
    camera.setViewOffset(w, h, (pad.r - pad.l) / 2 + (n > 1 ? halton(n, 2) * k : 0), (pad.b - pad.t) / 2 + (n > 1 ? halton(n, 3) * k : 0), w, h);
    out.material.blendAlpha = 1 / n; composer.render();
  }
  renderer.setClearColor(0x000000, 0); // фон страницы виден сквозь холст

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = .12; controls.enablePan = false; controls.zoomSpeed = .7;
  canvas.addEventListener('keydown', e => {
    const k = { ArrowLeft: [.12, 0], ArrowRight: [-.12, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1], '+': [0, 0, .88], '=': [0, 0, .88], '-': [0, 0, 1.14] }[e.key];
    if (!k || tween || (k[2] && !controls.enableZoom)) return;
    e.preventDefault(); controlsMoved = true;
    const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)), q = controls.rotateSpeed < 0 ? -1 : 1;
    s.theta += k[0] * q; s.phi = Math.min(Math.PI - .02, Math.max(.02, s.phi + k[1] * q)); s.radius *= k[2] || 1;
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(s)); dirty = true;
  });
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  let furnished = true;
  let dirty = true, view = 'all', tween = null, doorAt = 0, doorTo = 0, drape = 0, drapeTo = 0, lightOn = false, glow = null, focus = null;
  const redraw = () => { dirty = true; };
  controls.addEventListener('change', redraw);

  function pose(v) {
    if (v.eye) return { pos: v.eye.clone(), target: v.eye.clone().add(v.look.clone().sub(v.eye).normalize().multiplyScalar(.02)), fov: camera.aspect < .8 ? 82 : v.fov };
    const t = Math.tan(v.fov * Math.PI / 360), h = canvas.clientHeight || 1, w = canvas.clientWidth || 1, d = Math.max(v.size[1] * h / (h - pad.t - pad.b), v.size[0] * h / (w - pad.l - pad.r)) / 2 / t;
    return { pos: v.target.clone().add(v.dir.clone().normalize().multiplyScalar(d)), target: v.target.clone(), fov: v.fov };
  }
  function limits(v) {
    const inside = !!v.eye;
    controls.rotateSpeed = inside ? -.32 : .65; controls.enableZoom = !inside;
    controls.minDistance = inside ? 0 : .12; controls.maxDistance = inside ? 1 : 24;
    controls.maxPolarAngle = Math.PI; controls.minPolarAngle = 0;
  }
  function go(v, instant) {
    const p = pose(v); limits(v); focus = v;
    if (instant || still.matches) { camera.position.copy(p.pos); controls.target.copy(p.target); camera.fov = p.fov; camera.updateProjectionMatrix(); controls.update(); tween = null; return redraw(); }
    controls.enabled = false;
    const from = { pos: camera.position.clone(), target: controls.target.clone(), fov: camera.fov };
    // при взгляде изнутри точка внимания лежит у самой камеры, поэтому отводим её вперёд
    const ahead = (q) => q.pos.distanceTo(q.target) < .1 ? q.target.clone().sub(q.pos).normalize().multiplyScalar(1.5).add(q.pos) : q.target;
    from.look = ahead(from); p.look = ahead(p);
    tween = { from, to: p, t0: performance.now(), ms: 1100 };
  }

  // стена скрыта, если камера снаружи от неё
  function cutaway() {
    const p = camera.position, e = .02;
    G.west.visible = p.z > -e; G.east.visible = p.z < L + e; G.south.visible = p.x > -e; G.north.visible = p.x < W + e;
    G.ceiling.visible = p.y < H + e; G.floor.visible = p.y > -e;
    // мебель на полу не должна загораживать потолок и противоположную стену
    const hide = !controlsMoved && focus?.hide || [];
    for (const k of ['south', 'north', 'chairs']) room.F[k].visible = furnished && G.floor.visible && !hide.includes(k);
    room.F.bed.visible = furnished && room.F.plan === 'window' && G.floor.visible && !hide.includes('bed');
    room.F.seats[0].visible = room.F.plan === 'wall' || !hide.includes('south'); // кресло у южного стола скрываем вместе со столом
    room.F.mounted.forEach(m => { m.visible = furnished; });
    if (focus?.keep && !controlsMoved && !tween) G[focus.keep].visible = true;
    room.hall.visible = G.east.visible && G.ceiling.visible && G.floor.visible && p.x > -e && p.x < W + e && p.z > -e;
    const h = canvas.clientHeight || 600, s = Math.tan(camera.fov * Math.PI / 360) * 2 * 26 / h * 100;
    for (const d of dims) if (d.visible) { const q = d.children[1]; q.scale.set(q.userData.k[0] * s, s, 1); }
  }

  const daylight = k => { hemi.intensity = 1.85 - 1.4 * k; scene.environmentIntensity = .36 - .26 * k; sky.intensity = 1.25 * (1 - k); lamp.intensity = lightOn ? .35 + 1.1 * k : 0; beam.intensity = lightOn ? 2 + 5 * k : 0; };
  const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  function frame(now) {
    requestAnimationFrame(frame);
    if (tween) {
      const k = Math.min(1, (now - tween.t0) / tween.ms), e = ease(Math.max(0, k)), { from: a, to: b } = tween;
      camera.position.lerpVectors(a.pos, b.pos, e); const look = a.look.clone().lerp(b.look, e);
      camera.fov = a.fov + (b.fov - a.fov) * e; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0); camera.lookAt(look); dirty = true;
      if (k >= 1) { tween = null; camera.position.copy(b.pos); controls.target.copy(b.target); controls.enabled = true; controls.update(); }
    } else controls.update();
    if (doorAt !== doorTo) {
      const step = still.matches ? 1 : .028; doorAt = doorTo > doorAt ? Math.min(doorTo, doorAt + step) : Math.max(doorTo, doorAt - step);
      room.door.pivot.rotation.y = -ease(doorAt) * 1.62; renderer.shadowMap.needsUpdate = true; dirty = true;
    }
    if (drape !== drapeTo) {
      const step = still.matches ? 1 : .016; drape = drapeTo > drape ? Math.min(1, drape + step) : Math.max(0, drape - step);
      const k = ease(drape); room.F.curtain.set(k); daylight(k); renderer.shadowMap.needsUpdate = true; dirty = true;
    }
    if (glow) {
      const k = (now - glow.t0) / 1500; glow.mats.forEach(m => { m.emissive.copy(glow.color); m.emissiveIntensity = k >= 1 ? 0 : .38 * Math.sin(Math.PI * Math.min(1, Math.max(0, k))) ; });
      if (k >= 1) glow = null; dirty = true;
    }
    if (dirty && canvas.clientWidth) { dirty = false; 
      if (renderer.shadowMap.needsUpdate) { // тень считаем по целой комнате, даже если стены скрыты в разрезе
        room.ghosts.visible = true; Object.values(G).forEach(g => { g.visible = true; }); room.F.south.visible = room.F.north.visible = room.F.chairs.visible = furnished; room.F.bed.visible = furnished && room.F.plan === 'window'; room.F.seats[0].visible = true; room.F.mounted.forEach(m => { m.visible = furnished; }); renderer.render(scene, camera); room.ghosts.visible = false;
      }
      cutaway(); shot = 0; paint();
    } else if (shot && shot < STILL && !tween) paint();
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
    camera.aspect = w / h; camera.setViewOffset(w, h, (pad.r - pad.l) / 2, (pad.b - pad.t) / 2, w, h); if (focus && !controlsMoved) go(focus, true); redraw();
  }
  let controlsMoved = false, grab = null; // касание без поворота вид не сбрасывает
  const arm = () => camera.position.clone().sub(controls.target);
  controls.addEventListener('start', () => { grab = arm(); }); controls.addEventListener('end', () => { grab = null; });
  controls.addEventListener('change', () => { if (!grab) return; const a = arm(); if (a.angleTo(grab) > .05 || Math.abs(a.length() / grab.length() - 1) > .02) controlsMoved = true; });

  function flash(id) {
    const mats = new Set();
    G_all(o => { if (o.isMesh && idOf(o) === id) [].concat(o.material).forEach(m => m.emissive && mats.add(m)); });
    if (glow) glow.mats.forEach(m => { m.emissiveIntensity = 0; });
    glow = still.matches ? null : { mats: [...mats], t0: performance.now(), color: new THREE.Color(0xd9480f) };
  }
  const G_all = fn => room.root.traverse(fn);
  const idOf = o => { for (; o; o = o.parent) if (o.userData.id) return o.userData.id; return null; };
  const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };

  const ray = new THREE.Raycaster(), pt = new THREE.Vector2();
  function pick(e) {
    const r = canvas.getBoundingClientRect(); pt.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    ray.setFromCamera(pt, camera);
    const hit = ray.intersectObject(room.root, true).find(h => shown(h.object)); return hit ? idOf(hit.object) : null;
  }
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = e.isPrimary ? [e.clientX, e.clientY, e.timeStamp] : null; });
  canvas.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6 && e.timeStamp - down[2] < 600) { const id = pick(e); if (id) on.pick(id); } down = null; });
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons) canvas.style.cursor = pick(e) ? 'pointer' : 'grab'; });

  const api = {
    view(name, instant) { view = name; controlsMoved = false; go(VIEWS[name], instant); },
    focus(id, instant) { const f = room.F.plan === 'window' && FOCUS_WINDOW[id] || FOCUS[id]; controlsMoved = false; if (FURN.has(id) && !furnished) api.furniture(true); if (f.open !== undefined) api.door(f.open); if (f.curtain !== undefined) api.curtain(f.curtain); go(f, instant); flash(id); },
    flash(id) { flash(id); redraw(); },
    door(open = !doorTo) { doorTo = +open; redraw(); on.door(!!doorTo); return !!doorTo; },
    curtain(v = !drapeTo) { drapeTo = +v; if (v && !furnished) api.furniture(true); redraw(); on.curtain(!!drapeTo); return !!drapeTo; },
    light(v = !lightOn) {
      lightOn = v; daylight(ease(drape)); room.lampMat.emissiveIntensity = v ? .95 : 0;
      room.sw.key.rotation.x = v ? .075 : -.075; redraw(); on.light(v); return v;
    },
    furniture(v = !furnished) { furnished = v; renderer.shadowMap.needsUpdate = true; redraw(); on.furniture(v); return v; },
    plan(id, table) {
      room.F.arrange(id, table); const p = layout(table, id), at = z => z / 100;
      FOCUS.desk.target.z = FOCUS.monitors.target.z = at(p.deskZ + DESK.w / 2); FOCUS.printer.target.z = at(p.deskZ + PRINTER.x);
      if (id === 'wall') { FOCUS.laptop.target.z = at(p.z + (p.table.w - 34) / 2); FOCUS.chairs.target.z = at((p.chairs[0][0] + p.chairs[1][0]) / 2); FOCUS.ps5.target.z = at(p.z + p.table.w - 21); }
      renderer.shadowMap.needsUpdate = true; redraw();
    },
    project(x, y, z) { const p = V(x, y, z).project(camera), r = canvas.getBoundingClientRect(); return [r.left + (p.x + 1) / 2 * r.width, r.top + (1 - p.y) / 2 * r.height]; },
    pad(p) { Object.assign(pad, p); resize(); },
    dims(v) { dims.forEach(d => { d.visible = v; }); redraw(); },
    get state() { return { view, door: !!doorTo, light: lightOn, curtain: !!drapeTo, shot, busy: !!tween || drape !== drapeTo || doorAt !== doorTo || !!glow }; },
    redraw,
  };
  Object.assign(pad, start.pad); api.plan(start.plan || 'wall', start.table);
  new ResizeObserver(resize).observe(canvas); resize();
  api.light(false); api.view('all', true); renderer.shadowMap.needsUpdate = true;
  whenLoaded(() => { renderer.shadowMap.needsUpdate = true; redraw(); on.ready(); });
  requestAnimationFrame(frame);
  return api;
}
