// Общие детали 3D-модели: материалы, текстуры, протяжка профиля.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/three/RoundedBoxGeometry.js';
import { ROOM } from './data.js';

const loader = new THREE.TextureLoader();
let pending = 0, onReady = () => {};
export const whenLoaded = fn => { onReady = fn; if (!pending) fn(); };

export function tex(name, w, h, { color = true, ox = 0, oy = 0 } = {}) {
  pending++;
  const done = () => { if (!--pending) onReady(); };
  const t = loader.load(`assets/textures/${name}.webp`, done, undefined, done);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / w, 1 / h); t.offset.set(ox / w, oy / h);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Направленная шероховатость: тонкие продольные линии, как на плёнке двери. */
export function grain() {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, n, n);
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) {
    const v = rnd() < .5 ? 60 : 190, x = rnd() * n, y = rnd() * n, h = 60 + rnd() * 260;
    g.fillStyle = `rgba(${v},${v},${v},${.08 + rnd() * .22})`;
    g.fillRect(x, y, 1 + rnd() * 1.4, h); g.fillRect(x, y - n, 1, h);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

const V = v => v.toFixed(4);
/**
 * Затенение углов: чем ближе точка к соседней стене, полу или потолку, тем темнее.
 * Своя плоскость не учитывается, потому что направление нормали её исключает.
 * Дешевле экранного AO и не даёт шума.
 */
export function shadeCorners(m, power = 1) {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz; vWn=normalize(mat3(modelMatrix)*objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp; varying vec3 vWn;
      float near(float d,float k){return 1.-k*exp(-max(d,0.)/.16)-k*.55*exp(-max(d,0.)/.6);}`)
      .replace('#include <opaque_fragment>', `
      vec3 a=1.-smoothstep(.5,.9,abs(normalize(vWn)));
      float o=mix(1.,near(vWp.x,.2)*near(${V(ROOM.w / 100)}-vWp.x,.2),a.x)
             *mix(1.,near(vWp.y,.24)*near(${V(ROOM.h / 100)}-vWp.y,.15),a.y)
             *mix(1.,near(vWp.z,.17)*near(${V(ROOM.l / 100)}-vWp.z,.2),a.z);
      outgoingLight*=mix(1.,o,${V(power)});
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'corners' + power;
  return m;
}

const std = o => new THREE.MeshStandardMaterial(o);
export function makeMaterials() {
  const g = grain();
  const gv = g.clone(); gv.repeat.set(1 / 26, 1 / 60);
  const gh = g.clone(); gh.repeat.set(1 / 26, 1 / 60); gh.rotation = Math.PI / 2;
  const M = {
    wallpaper: shadeCorners(std({ map: tex('wallpaper-color', 44, 44), bumpMap: tex('wallpaper-bump', 15, 15, { color: false }), bumpScale: .55, roughness: .95 })),
    linoleum: shadeCorners(std({ map: tex('linoleum', ROOM.l, ROOM.w), roughness: .55 })),
    tile: shadeCorners(std({ map: tex('ceiling-color', 50, 50, { ox: -16, oy: -16 }), bumpMap: tex('ceiling-bump', 50, 50, { color: false, ox: -16, oy: -16 }), bumpScale: 2.4, roughness: .9 })),
    cornice: shadeCorners(std({ color: 0xf6f6f4, roughness: .7 }), .35),
    plinth: shadeCorners(std({ map: tex('floor-plinth', 66, 5.6), roughness: .5 }), .4),
    plinthEnd: std({ color: 0xb4b4b2, roughness: .6 }),
    doorV: std({ color: 0xf3f3f1, bumpMap: gv, bumpScale: .5, roughness: .55 }),
    doorH: std({ color: 0xf3f3f1, bumpMap: gh, bumpScale: .5, roughness: .55 }),
    doorRelief: std({ color: 0xf3f3f1, bumpMap: gv, bumpScale: .5, roughness: .55, vertexColors: true }),
    doorPlain: std({ color: 0xefefed, roughness: .55, side: THREE.DoubleSide }),
    hinge: std({ color: 0x323337, roughness: .42, metalness: .3 }),
    handle: std({ color: 0x3a3a3e, roughness: .5, metalness: .25 }),
    steel: std({ color: 0xaab0b0, roughness: .35, metalness: .9 }),
    switch: std({ color: 0xf5f5f3, roughness: .3 }),
    switchGap: std({ color: 0x55585a, roughness: .8 }),
    corner: std({ color: 0xfafafa, roughness: .35 }),
    pvc: std({ color: 0xf2f3f3, roughness: .35 }),
    reveal: std({ color: 0xeeeeec, roughness: .8 }),
    shell: std({ color: 0xd3d3cf, roughness: 1 }),
    cap: std({ color: 0x3a3b3d, roughness: 1 }),
    sofa: std({ map: tex('sofa', 62, 62), roughness: 1 }),
    chrome: std({ color: 0xd8dadb, roughness: .16, metalness: 1 }),
    beech: std({ color: 0xc08a52, roughness: .6 }),
    white: std({ color: 0xf1f1ef, roughness: .5 }),
    leather: std({ color: 0x35363a, roughness: .52 }),
    accent: std({ color: 0x9a9da2, roughness: .6 }),
    pad: std({ color: 0xd3d5d9, roughness: .55 }),
    board: std({ color: 0xf0f0ee, roughness: .6, bumpMap: gh, bumpScale: .35 }),
    black: std({ color: 0x2c2d30, roughness: .7 }),
    screen: std({ color: 0x212429, roughness: .55 }),
    curtain: std({ color: 0x3b3b41, roughness: .8, side: THREE.DoubleSide }),
    glow: std({ color: 0x9fc4ff, emissive: 0x6aa2ff, emissiveIntensity: .7 }),
    gloss: std({ color: 0x303236, roughness: .3 }),
    silver: std({ color: 0xa9adb1, roughness: .4, metalness: .45 }),
    draft: std({ color: 0xffffff, roughness: .6, transparent: true, opacity: .72 }),
    gasket: std({ color: 0x4a4d50, roughness: .8 }),
  };
  return M;
}

export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m;
}
export const box = (w, h, d, mat, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
export const rbox = (w, h, d, r, mat, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), mat, x, y, z);
export function group(id, ...kids) { const g = new THREE.Group(); if (id) g.userData.id = id; if (kids.length) g.add(...kids); return g; }

/**
 * Протягивает профиль вдоль стены от P к Q (точки [x, z]) с нормалью n внутрь комнаты.
 * profile: точки [отступ от стены, высота]. miterA/miterB – срез 45° во внутренних углах.
 */
export function sweep(profile, P, Q, n, miterA, miterB, mat, endMat = mat) {
  const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), t = [(Q[0] - P[0]) / L, (Q[1] - P[1]) / L];
  const at = (d, y, end) => {
    const s = end ? L - (miterB ? d : 0) : (miterA ? d : 0);
    return [P[0] + t[0] * s + n[0] * d, y, P[1] + t[1] * s + n[1] * d, s];
  };
  const pos = [], uv = [], idx = []; let len = 0;
  const total = profile.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - profile[i][0], p[1] - profile[i][1]), 0);
  const flip = t[0] * n[1] - t[1] * n[0] > 0;
  for (let i = 0; i < profile.length - 1; i++) {
    const a = profile[i], b = profile[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const k = pos.length / 3, c = [at(...a, 0), at(...a, 1), at(...b, 1), at(...b, 0)];
    c.forEach(([x, y, z, s], j) => { pos.push(x, y, z); uv.push(s, (j < 2 ? len : len + l) / total * 5.6); });
    idx.push(...(flip ? [k, k + 1, k + 2, k, k + 2, k + 3] : [k, k + 2, k + 1, k, k + 3, k + 2])); len += l;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const out = [mesh(g, mat)];
  [[miterA, 0], [miterB, 1]].forEach(([m, end]) => {
    if (m) return;
    const s = new THREE.Shape(profile.map(p => new THREE.Vector2(p[0], p[1]))), sg = new THREE.ShapeGeometry(s), p = sg.attributes.position;
    for (let i = 0; i < p.count; i++) { const [x, y, z] = at(p.getX(i), p.getY(i), end); p.setXYZ(i, x, y, z); }
    sg.computeVertexNormals(); const e = endMat.clone(); e.side = THREE.DoubleSide; out.push(mesh(sg, e));
  });
  return out;
}
export { THREE };
