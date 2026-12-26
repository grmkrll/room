// Дверь, петли, ручка, выключатель и окно. Размеры в сантиметрах.
import { THREE, mesh, box, rbox, group } from './kit.js';
import { DOOR, WINDOW, SWITCH, LAMP } from './data.js';

const shape = pts => new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
const flat = (pts, mat, z = 0) => mesh(new THREE.ShapeGeometry(shape(pts)), mat, 0, 0, z);

/** Сдвиг контура внутрь на d (контур против часовой). */
function inset(pts, d) {
  const n = pts.length;
  return pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v);
    const n1 = [-u[1] / lu, u[0] / lu], n2 = [-v[1] / lv, v[0] / lv], k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    return [p[0] + d * (n1[0] + n2[0]) / k, p[1] + d * (n1[1] + n2[1]) / k];
  });
}

/** Филёнка: калёвка по контуру и приподнятое поле. */
function panel(outline, mat, relief) {
  const prof = [[0, 0], [.35, -.1], [.7, -.55], [1.15, -.85], [1.6, -.85], [2.6, -.42], [3.6, -.12]];
  const rings = prof.map(([d]) => inset(outline, d)), n = outline.length, pos = [], uv = [], col = [];
  const shade = [1, .8, .7, .66, .72, .9, 1]; // тень в калёвке
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, A = rings[r], B = rings[r + 1], a = [...A[i], prof[r][1]], b = [...A[j], prof[r][1]], c = [...B[j], prof[r + 1][1]], d = [...B[i], prof[r + 1][1]];
    [a, b, c, a, c, d].forEach((p, q) => { const s = shade[r + (q === 2 || q > 3 ? 1 : 0)]; pos.push(...p); uv.push(p[0], p[1]); col.push(s, s, s); });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return [mesh(g, relief), flat(rings.at(-1), mat, prof.at(-1)[1])];
}

/** Лицевая сторона полотна по пропорциям фото; смотрит в +Z, начало – левый нижний угол. */
function doorFace(M) {
  const W = DOOR.leafW, H = DOOR.leafH, x0 = 11.6, x1 = W - 11.6;
  const lo = [21.2, 70], up = [82.3, 183.7], rise = 4.7;
  const arch = []; // от правого плеча к левому
  const a0 = x0 + 8, a1 = x1 - 8, N = 36;
  arch.push([x1, up[1]]);
  for (let i = 0; i <= N; i++) { const t = i / N; arch.push([a1 + (a0 - a1) * t, up[1] + rise * (1 - Math.cos(2 * Math.PI * t)) / 2]); }
  arch.push([x0, up[1]]);
  const P1 = [[x0, lo[0]], [x1, lo[0]], [x1, lo[1]], [x0, lo[1]]], P2 = [[x0, up[0]], [x1, up[0]], ...arch];
  const g = group(null);
  g.add(flat([[0, 0], [x0, 0], [x0, H], [0, H]], M.doorV), flat([[x1, 0], [W, 0], [W, H], [x1, H]], M.doorV),
    flat([[x0, 0], [x1, 0], [x1, lo[0]], [x0, lo[0]]], M.doorH), flat([[x0, lo[1]], [x1, lo[1]], [x1, up[0]], [x0, up[0]]], M.doorH),
    flat([[x0, H], ...[...arch].reverse(), [x1, H]].reverse(), M.doorH), ...panel(P1, M.doorV, M.doorRelief), ...panel(P2, M.doorV, M.doorRelief));
  return g;
}

/** Ручка на квадратной розетке и завёртка; рычаг смотрит в сторону dir. */
function handleSide(M, dir, turn) {
  const g = group('handle');
  g.add(rbox(5.4, 5.4, .9, .12, M.handle, 0, 0, .45));
  g.add(rbox(2.3, 2.3, 5.2, .22, M.handle, 0, 0, 3.1));
  g.add(rbox(13.6, 2.1, 1.25, .2, M.handle, dir * 5.65, 0, 5.1));
  const y = -9.6;
  g.add(rbox(5.4, 5.4, .9, .12, M.handle, 0, y, .45));
  const ring = mesh(new THREE.CylinderGeometry(1.75, 1.75, .25, 40), M.handle, 0, y, .98); ring.rotation.x = Math.PI / 2; g.add(ring);
  if (turn) g.add(rbox(1.0, 2.9, 1.7, .45, M.handle, 0, y, 1.8));
  else { const c = mesh(new THREE.CylinderGeometry(1.15, 1.15, .2, 40), M.hinge, 0, y, 1.12); c.rotation.x = Math.PI / 2; g.add(c, box(1.9, .3, .08, M.steel, 0, y, 1.23)); }
  return g;
}

/** Плоская карта петли с фигурным краем и отверстиями. Лежит в плоскости XY, ось петли – Y. */
function hingePlate(w, h, notch, M) {
  const s = new THREE.Shape();
  if (notch) { // внешняя карта с окном под внутреннюю
    s.moveTo(0, 0); s.lineTo(w, 0); s.lineTo(w, h); s.lineTo(0, h);
    const c = new THREE.Path(); const a = h * .2, b = h * .8;
    c.moveTo(.15, a); c.bezierCurveTo(w * .3, a, w * .35, a - .3, w * .62, a + .7); c.lineTo(w * .62, b - .7); c.bezierCurveTo(w * .35, b + .3, w * .3, b, .15, b); c.closePath(); s.holes.push(c);
    s.lineTo(0, 0);
  } else {
    s.moveTo(0, .1); s.lineTo(w * .45, .1); s.bezierCurveTo(w * .7, .1, w * .7, -.7, w * .9, -.7); s.lineTo(w, -.4); s.lineTo(w, h + .4); s.lineTo(w * .9, h + .7);
    s.bezierCurveTo(w * .7, h + .7, w * .7, h - .1, w * .45, h - .1); s.lineTo(0, h - .1);
  }
  const screws = notch ? [.1, .37, .63, .9] : [.05, .33, .67, .95];
  for (const k of screws) { const p = new THREE.Path(); p.absarc(w * .82, h * k, .24, 0, Math.PI * 2, true); s.holes.push(p); }
  const heads = screws.map(k => { const c = mesh(new THREE.CylinderGeometry(.24, .24, .12, 16), M.steel, w * .82, h * k, .1); c.rotation.x = Math.PI / 2; return c; });
  return group(null, mesh(new THREE.ExtrudeGeometry(s, { depth: .2, bevelEnabled: false, curveSegments: 12 }), M.hinge), ...heads);
}

/**
 * Дверь. Группа стоит в проёме: X – вдоль стены от южного края, Z=0 – плоскость стены, комната в −Z.
 * Из комнаты петли слева (большой X), ручка справа (малый X).
 */
export function makeDoor(M) {
  const root = group('door'), { w, h, leafW, leafH, casing, casingOut, wall } = DOOR;
  const side = (w - leafW) / 2 - .3, top = h - leafH - .9;
  // коробка
  root.add(box(side, h, wall, M.doorPlain, side / 2, h / 2, wall / 2), box(side, h, wall, M.doorPlain, w - side / 2, h / 2, wall / 2),
    box(w - 2 * side, top, wall, M.doorPlain, w / 2, h - top / 2, wall / 2));
  // притвор
  root.add(box(1.2, h - top, 3, M.doorPlain, side + .6, (h - top) / 2, 6), box(1.2, h - top, 3, M.doorPlain, w - side - .6, (h - top) / 2, 6),
    box(w - 2 * side, 1.2, 3, M.doorPlain, w / 2, h - top - .6, 6));
  // наличники с двух сторон
  for (const z of [-.6, wall + .6]) {
    const x0 = -casingOut, H = h + casingOut;
    root.add(rbox(casing, H - casing, 1.2, .25, M.doorV, x0 + casing / 2, (H - casing) / 2, z), rbox(casing, H - casing, 1.2, .25, M.doorV, w + casingOut - casing / 2, (H - casing) / 2, z),
      rbox(w + 2 * casingOut, casing, 1.2, .25, M.doorH, w / 2, H - casing / 2, z));
  }
  // полотно: ось вращения на лицевой кромке у петель
  const pivot = group(null), T = 3.6, px = w - side - .15, pz = -1.35;
  pivot.position.set(px, .6, pz); root.add(pivot);
  const leaf = group('door'); leaf.position.set(-.15 - leafW, 0, -pz + .1); pivot.add(leaf);
  leaf.add(box(.05, leafH, T, M.doorPlain, 0, leafH / 2, T / 2), box(.05, leafH, T, M.doorPlain, leafW, leafH / 2, T / 2), box(leafW, .05, T, M.doorPlain, leafW / 2, leafH, T / 2),
    box(leafW - .1, leafH - .1, 1.2, M.doorPlain, leafW / 2, leafH / 2, T / 2));
  const front = doorFace(M); front.rotation.y = Math.PI; front.position.set(leafW, 0, 0); leaf.add(front);
  const back = doorFace(M); back.position.set(0, 0, T); leaf.add(back);
  // ручка: 4,9 см от кромки, 100 см от пола; лицевая сторона смотрит в −Z
  const h1 = handleSide(M, -1, true); h1.rotation.y = Math.PI; h1.position.set(4.9, 99.4, 0); leaf.add(h1);
  const h2 = handleSide(M, 1, false); h2.position.set(4.9, 99.4, T); leaf.add(h2);
  leaf.add(group('handle', rbox(.25, 19.6, 2, .1, M.handle, -.08, 95, T / 2), rbox(1.2, 2.6, 1.1, .2, M.handle, -.5, 99.4, T / 2)));
  root.add(group('handle', rbox(.2, 12, 2, .08, M.handle, side + .05, 96, 2)));
  // петли
  for (const y of [20, 172]) {
    const fixed = group('hinge'), H = 10; fixed.position.set(px, y + .6, pz);
    const knuckle = (yy, hh) => mesh(new THREE.CylinderGeometry(.62, .62, hh, 28), M.hinge, 0, yy, 0);
    fixed.add(knuckle(1.1, 2.2), knuckle(H - 1.1, 2.2), mesh(new THREE.CylinderGeometry(.55, .62, .22, 28), M.hinge, 0, H + .1, 0), mesh(new THREE.CylinderGeometry(.62, .55, .22, 28), M.hinge, 0, -.1, 0));
    const outer = hingePlate(3.6, H, true, M); outer.rotation.y = -Math.PI / 2; outer.position.set(.28, 0, .2); fixed.add(outer); root.add(fixed);
    const mov = group('hinge'); mov.position.set(0, y, 0);
    mov.add(mesh(new THREE.CylinderGeometry(.62, .62, H - 4.6, 28), M.hinge, 0, H / 2, 0));
    const inner = hingePlate(3.3, H - 5, false, M); inner.rotation.y = -Math.PI / 2; inner.position.set(.05, 2.5, .2); mov.add(inner); pivot.add(mov);
  }
  // порог
  root.add(box(w - 2 * side, .4, wall, M.plinthEnd, w / 2, .2, wall / 2));
  return { root, pivot };
}

export function makeSwitch(M) {
  const { size: s, depth: d } = SWITCH, g = group('switch');
  g.add(rbox(s, s, d, .35, M.switch, 0, 0, -d / 2));
  g.add(box(6.0, 6.0, .3, M.switchGap, 0, 0, -d + .13));
  const key = group('switch', rbox(5.75, 5.8, .9, .12, M.switch, 0, 0, -.1)); key.position.set(0, 0, -d + .05); g.add(key);
  return { root: g, key };
}

/** Окно: Z=0 – плоскость стены, улица в −Z. */
export function makeWindow(M) {
  const { w, h, depth } = WINDOW, g = group('window'), Z = -depth + 3, sill = 2;
  const frame = (x, y, W, H, t, d, z, mat = M.pvc) => { // рамка из четырёх брусков
    g.add(rbox(W, t, d, .3, mat, x + W / 2, y + t / 2, z), rbox(W, t, d, .3, mat, x + W / 2, y + H - t / 2, z),
      rbox(t, H, d, .3, mat, x + t / 2, y + H / 2, z), rbox(t, H, d, .3, mat, x + W - t / 2, y + H / 2, z));
  };
  frame(0, sill, w, h - sill, 5, 6, Z);
  g.add(rbox(6, h - sill - 8, 6, .3, M.pvc, w / 2, sill + (h - sill) / 2, Z));
  const sw = w / 2 - 6, sh = h - sill - 8;
  for (const x of [4, w / 2 + 2]) {
    frame(x, sill + 4, sw, sh, 6, 5, Z + 2.2); frame(x + 5.8, sill + 9.8, sw - 11.6, sh - 11.6, .5, 3, Z + 2.3, M.gasket);
  }
  const hx = w / 2 + 5; // ручка створки
  g.add(rbox(2.6, 6.5, .9, .3, M.pvc, hx, 78, Z + 5.1), rbox(1.8, 12, 1.2, .5, M.pvc, hx, 73, Z + 7.2), rbox(1.6, 1.6, 2.4, .4, M.pvc, hx, 78, Z + 6.2));
  // подоконник
  g.add(rbox(w - .2, sill, depth - 1, .3, M.pvc, w / 2, sill / 2, -depth / 2), rbox(w + 7, sill, 5, .7, M.pvc, w / 2, sill / 2, 2.4));
  // небо за стеклом
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#b9d3ea'); gr.addColorStop(.7, '#e6eff5'); gr.addColorStop(1, '#f6f5f0'); x.fillStyle = gr; x.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(w - 6, h - 8), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
  sky.userData.noAO = true; sky.position.set(w / 2, h / 2 + 1, Z - 1.5); g.add(sky);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 10, h - 12), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .1, roughness: .02 }));
  glass.position.set(w / 2, h / 2 + 1, Z + 1.6); g.add(glass);
  return { root: g, sky };
}

/** Уголок на боковых и верхнем откосах. */
export function makeCorner(M) {
  const { w, h, sill } = WINDOW, a = 3, t = .15, y = 2, H = h - y, g = group('corner');
  const L = (pts, dz, z) => mesh(new THREE.ExtrudeGeometry(shape(pts), { depth: dz, bevelEnabled: false }), M.corner, 0, 0, z);
  // полка на стене с запилом 45° в верхних углах
  g.add(L([[-a, y], [0, y], [0, h], [-a, h + a]], t, 0), L([[w, y], [w + a, y], [w + a, h + a], [w, h]], t, 0), L([[0, h], [w, h], [w + a, h + a], [-a, h + a]], t, 0));
  g.add(box(t, H, a, M.corner, t / 2, y + H / 2, -a / 2 + t), box(t, H, a, M.corner, w - t / 2, y + H / 2, -a / 2 + t), box(w, t, a, M.corner, w / 2, h - t / 2, -a / 2 + t));
  return g;
}

/** Люстра: девятигранный плафон с треугольными гранями. Начало – точка на потолке, вниз по −Y. */
export function makeLamp(M, glow) {
  const n = 9, R = LAMP.d / 2, H = LAMP.h, pos = [], col = [];
  const ring = (r, y, shift) => Array.from({ length: n }, (_, i) => { const a = (i + shift) / n * Math.PI * 2; return [Math.sin(a) * r, -y, Math.cos(a) * r]; });
  const rings = [ring(R * .87, 1.3, .5), ring(R, H * .42, 0), ring(R * .84, H * .8, .5), ring(R * .6, H * .95, 0)];
  const tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 9; i++) col.push(k); }; // k – оттенок грани
  const tone = [[.97, .78], [.8, .92], [.9, .84]];
  rings.slice(0, -1).forEach((A, k) => { // соседние кольца сдвинуты на полшага
    const B = rings[k + 1], s = k % 2; // k чётное: A сдвинуто вперёд
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (s) { tri(A[i], B[i], A[j], tone[k][0]); tri(A[j], B[i], B[j], tone[k][1]); } else { tri(A[i], B[i], B[j], tone[k][0]); tri(A[i], B[j], A[j], tone[k][1]); } }
  });
  const last = rings[3]; for (let i = 0; i < n; i++) tri(last[i], [0, -H, 0], last[(i + 1) % n], .87);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const base = mesh(new THREE.CylinderGeometry(R * .9, R * .9, 1.4, 64), M.pvc, 0, -.7, 0), g = group('lamp', base, mesh(geo, glow));
  g.traverse(o => { o.castShadow = false; }); return g;
}
