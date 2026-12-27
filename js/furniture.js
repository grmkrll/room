// Мебель. Каждый предмет построен лицом к +Z, начало – левый задний нижний угол, если смотреть спереди.
import { THREE, mesh, box, rbox, group } from './kit.js';
import { SOFA, BED, PS_SHELF, DESK, SHELF, TV, WARDROBE, MONITOR, SCREENS, PRINTER, PS5, CURTAIN } from './data.js';

const cyl = (r, h, mat, x, y, z, r2 = r) => mesh(new THREE.CylinderGeometry(r2, r, h, 32), mat, x, y, z);

/** Развёртка в сантиметрах по граням, чтобы ткань не тянулась. */
function cmUV(m) {
  const g = m.geometry, p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (az >= ax && az >= ay) uv.setXY(i, p.getX(i), p.getY(i)); else if (ay >= ax) uv.setXY(i, p.getX(i), p.getZ(i)); else uv.setXY(i, p.getZ(i), p.getY(i));
  }
  return m;
}
/** Мягкая тень на полу под предметом. */
function contact(w, d, k = .42) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.filter = 'blur(9px)'; x.fillStyle = '#000'; x.fillRect(22, 22, 84, 84);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.5, d * 1.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: k, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(w / 2, .12, d / 2); m.raycast = () => {}; return m;
}
function cushion(w, h, t, mat) {
  const g = new THREE.BoxGeometry(w, h, t, 28, 20, 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / (w / 2), v = p.getY(i) / (h / 2), z = p.getZ(i) / (t / 2);
    const puff = (Math.max(0, 1 - Math.abs(u) ** 5) * Math.max(0, 1 - Math.abs(v) ** 5)) ** .4, k = 1 - .035 * z * z; // кромка тоньше, середина полнее
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, z * t / 2 * (.5 + .5 * puff));
  }
  g.computeVertexNormals(); return cmUV(mesh(g, mat));
}

export function makeSofa(M) {
  const { w, d, h } = SOFA, g = group('sofa'), leg = 12, seat = 38;
  const add = m => g.add(cmUV(m));
  add(rbox(w, seat - leg, d, 1.6, M.sofa, w / 2, (seat + leg) / 2, d / 2));
  add(rbox(w - .6, 72 - seat, 11, 1.4, M.sofa, w / 2, (72 + seat) / 2 - .6, 5.6));
  for (const s of [-1, 1]) { const c = cushion(71, h - seat + 1, 19, M.sofa); c.position.set(w / 2 + s * 35.6, (h + seat) / 2 - .3, 20.5); c.rotation.x = -.1; g.add(c); }
  for (const x of [8, w - 8]) for (const z of [9, d - 9]) g.add(cyl(2.5, leg - 1, M.chrome, x, leg / 2 + .5, z), cyl(3.7, 1.2, M.chrome, x, .6, z, 3.3));
  for (const x of [30, w - 30]) g.add(cyl(2.3, leg, M.beech, x, leg / 2, d - 15));
  g.add(contact(w, d, .5)); return g;
}

/** Тот же диван, разложенный: спинка опущена вровень с сиденьем. X – вдоль окна, изголовье у X = 0, +Z – в комнату. */
export function makeBed(M) {
  const { w, d, h, back } = BED, g = group('sofa'), leg = 12, front = d - back;
  const add = m => g.add(cmUV(m));
  add(rbox(w - .6, h - leg - 8, back - .4, 1.6, M.sofa, w / 2, h - (h - leg - 8) / 2, back / 2));
  add(rbox(w, h - leg, front - .4, 1.6, M.sofa, w / 2, (h + leg) / 2, back + front / 2));
  for (const x of [8, w - 8]) for (const z of [9, d - 9]) { const H = z < back ? leg + 8 : leg; g.add(cyl(2.5, H - 1, M.chrome, x, H / 2 + .5, z), cyl(3.7, 1.2, M.chrome, x, .6, z, 3.3)); }
  for (const x of [30, w - 30]) g.add(cyl(2.3, leg, M.beech, x, leg / 2, d - 15));
  // одна подушка прислонена к стене, другая лежит под головой
  const tall = cushion(71, 46, 19, M.sofa), flat = cushion(71, 46, 19, M.sofa);
  tall.rotation.set(-.2, Math.PI / 2, 0, 'YXZ'); tall.position.set(13, h + 22.5, d / 2); flat.rotation.set(-Math.PI / 2 + .1, Math.PI / 2, 0, 'YXZ'); flat.position.set(47, h + 9.5, d / 2);
  g.add(tall, flat, contact(w, d, .5)); return g;
}

/** Настенная полка под приставку. Начало – левый край у стены, верх полки на y = 0. */
export function makePSShelf(M) {
  const { w, d } = PS_SHELF, g = group('ps5', rbox(w, 2.2, d, .3, M.board, w / 2, -1.1, d / 2));
  for (const x of [6, w - 6]) g.add(box(2, 9, .5, M.steel, x, -6.7, .25), box(2, .5, d - 6, M.steel, x, -2.45, (d - 6) / 2));
  return g;
}

/** Фасад ящика с вырезом под пальцы. */
function drawer(w, h, M) {
  const s = new THREE.Shape(), a = w * .22, b = w * .78;
  s.moveTo(0, 0); s.lineTo(w, 0); s.lineTo(w, h); s.lineTo(b, h); s.bezierCurveTo(b - 4, h, b - 4, h - 2.8, b - 9, h - 2.8); s.lineTo(a + 9, h - 2.8); s.bezierCurveTo(a + 4, h - 2.8, a + 4, h, a, h); s.lineTo(0, h); s.closePath();
  return mesh(new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: false }), M.white);
}
export function makeDesk(M) {
  const { w, d, h } = DESK, g = group('desk'), top = 3.4, pw = 36, px = w - pw - .6, pd = d - 2, foot = 4, ph = h - top - foot;
  g.add(rbox(w, top, d, .25, M.white, w / 2, h - top / 2, d / 2));
  for (const z of [7, d - 7]) g.add(cyl(3, h - top - 1, M.white, 7, (h - top - 1) / 2 + 1, z), cyl(3.05, 1, M.black, 7, .5, z));
  g.add(box(pw, ph, pd - 2, M.white, px + pw / 2, foot + ph / 2, pd / 2), box(pw - 3, ph - 3, .4, M.black, px + pw / 2, foot + ph / 2, pd - .9));
  for (const [x, W, y, H] of [[0, 1.6, 0, ph], [pw - 1.6, 1.6, 0, ph], [0, pw, 0, 1.6], [0, pw, ph - 1.6, 1.6]]) g.add(box(W, H, 2, M.white, px + x + W / 2, foot + y + H / 2, pd - .6));
  const H = [15.4, 15.4, 15.4, 10.2, 10.2], k = (ph - 3.4 - 4 * .35) / H.reduce((a, b) => a + b); let y = foot + 1.8;
  for (const v of H) { const f = drawer(pw - 3.7, v * k, M); f.position.set(px + 1.85, y, pd - 1.1); g.add(f); y += v * k + .35; }
  for (const x of [5, pw - 5]) for (const z of [7, pd - 5]) g.add(cyl(2.4, foot, M.black, px + x, foot / 2, z));
  g.add(contact(w, d, .3)); return g;
}

/** Стол, который ещё не выбран: полупрозрачный объём с нужными габаритами. */
export function makeTable(M, t) {
  const g = group('tv-table'), D = M.draft;
  g.add(rbox(t.w, 3.4, t.d, .25, D, t.w / 2, t.h - 1.7, t.d / 2));
  for (const x of [6, t.w - 6]) for (const z of [6, t.d - 6]) g.add(cyl(2.6, t.h - 3.4, D, x, (t.h - 3.4) / 2, z));
  g.add(contact(t.w, t.d, .22)); return g;
}

export function makeShelf(M) {
  const { w, h, d } = SHELF, g = group('shelf'), t = 1.8, mid = (h - t) / 2, B = M.board;
  const hor = y => g.add(box(w, t, d, B, w / 2, y + t / 2, d / 2)), ver = (x, y) => g.add(box(t, mid - t, d, B, x + t / 2, y + t + (mid - t) / 2, d / 2));
  hor(0); hor(mid); hor(h - t);
  ver(0, mid); ver(w * .62, mid); ver(w * .3, 0); ver(w - t, 0);
  for (const x of [w * .15, w * .67]) g.add(box(4, 2.6, .3, M.steel, x, h + 1.2, .3));
  return g;
}

/** Телевизор: начало – точка на стене за центром экрана. */
export function makeTV(M) {
  const { w, h, d, arm } = TV, g = group('tv');
  g.add(rbox(18, 24, 1, .2, M.black, 0, 0, .5), box(5, 8, arm - 1, M.black, 0, 0, arm / 2 + .5), rbox(40, 26, 2, .3, M.black, 0, 0, arm + .6));
  const head = group('tv', rbox(w, h, d - 1.6, .5, M.black, 0, 0, d / 2 + .8), box(w - 1.6, h - 2.6, .1, M.screen, 0, .5, d + .05));
  head.position.z = arm; head.rotation.x = TV.tilt * Math.PI / 180; g.add(head);
  return g;
}

/** Шкаф: две распашные двери, чёрные ручки в тон дверной. */
export function makeWardrobe(M) {
  const { w, d, h } = WARDROBE, g = group('wardrobe'), base = 7, t = 1.8, door = (w - .9) / 2;
  g.add(box(w - 2, base, d - 5, M.white, w / 2, base / 2, (d - 5) / 2), box(w, h - base, d - t - .2, M.white, w / 2, (h + base) / 2, (d - t) / 2), box(w - .4, h - base - .4, .2, M.gasket, w / 2, (h + base) / 2, d - t - .05));
  for (const s of [0, 1]) {
    g.add(rbox(door, h - base - .6, t, .15, M.white, .3 + door / 2 + s * (door + .3), (h + base) / 2, d - t / 2));
    const x = w / 2 + (s ? 3.6 : -3.6); g.add(rbox(1, 34, 1, .2, M.handle, x, 108, d + 2.6), box(.8, .8, 2.4, M.handle, x, 94, d + 1), box(.8, .8, 2.4, M.handle, x, 122, d + 1));
  }
  g.add(contact(w, d, .45)); return g;
}

/** Мониторы: нижний на подставке, остальные на настенных кронштейнах. Начало – левый задний угол столешницы. */
export function makeMonitors(M) {
  const { w, h, d } = MONITOR, g = group('monitors');
  for (const c of SCREENS) {
    const panel = group('monitors', rbox(w, h, d, .3, M.black, 0, 0, 0), box(w - 1.2, h - 1.8, .1, M.screen, 0, .3, d / 2 + .03), rbox(11, 11, 1.6, .3, M.black, 0, 0, -1));
    const head = group('monitors', panel); if (c.upright) panel.rotation.z = Math.PI / 2;
    head.position.set(c.x, c.y, c.z); head.rotation.set(c.tilt, c.turn, 0); g.add(head);
    if (c.mount === 'stand') g.add(rbox(24, 1.1, 19, .5, M.black, c.x, .55, c.z - 2), rbox(4.5, c.y + 3, 2, .4, M.black, c.x, (c.y + 3) / 2, c.z - 3.4));
    else { // пластина на стене и рычаг
      const wall = -DESK.gap, len = c.z - 1.5 - wall;
      g.add(rbox(9, 16, .9, .2, M.black, c.x, c.y, wall + .5), box(3.4, 4.5, len, M.black, c.x, c.y, wall + len / 2), cyl(2.1, 6, M.black, c.x, c.y, wall + len * .5));
    }
  }
  return g;
}
export function makeLaptop(M) {
  const g = group('laptop'), lid = group('laptop', rbox(35.8, 23.4, .6, .25, M.silver, 0, 11.7, 0), box(34.4, 21.4, .08, M.screen, 0, 12, .33));
  g.add(rbox(35.8, 1.5, 24, .5, M.silver, 0, .75, 12), box(30, .08, 10.5, M.black, 0, 1.52, 9), box(11, .06, 7, M.steel, 0, 1.52, 19)); lid.position.set(0, 1.3, .6); lid.rotation.x = -.3; g.add(lid); return g;
}
export function makePrinter(M) {
  const { w, d, h } = PRINTER, g = group('printer');
  g.add(rbox(w, h - 4, d, 1.2, M.black, 0, (h - 4) / 2, d / 2), rbox(w - .6, 3.6, d - 1, 1, M.gloss, 0, h - 1.9, d / 2 - .3), box(w - 9, 4.4, .3, M.gasket, 0, 6.2, d + .02), rbox(w - 10, .8, 12, .3, M.black, 0, 3.6, d + 4));
  g.add(rbox(12, 3, .5, .2, M.gasket, 10, h - 5.2, d + .1), box(21, .15, 9, M.white, 0, 4.1, d + 3)); return g;
}

/** Потолочный карниз с двумя прорезями и штора. set(0) – собрана справа, set(1) – закрывает окно. */
export function makeCurtain(M) {
  const { x, w, z, rail: [a, b], pack, top } = CURTAIN, g = group('curtain'), y = top + .9;
  const bar = (z0, z1, mat, h = 1.6) => g.add(box(w, h, z1 - z0, mat, x + w / 2, y + (1.6 - h) / 2, (z0 + z1) / 2));
  const slots = [a + 2.1, z]; // ближняя к окну и та, на которой висит штора
  bar(a, slots[0] - .35, M.white); bar(slots[0] + .35, slots[1] - .35, M.white); bar(slots[1] + .35, b, M.white);
  for (const s of slots) bar(s - .35, s + .35, M.black, .7);
  // два полотна: левое собирается к началу карниза, правое – к концу
  const folds = 9, nx = folds * 14, ny = 24, H = top - 1.5, full = w / 2 - 1;
  const cloths = [-1, 1].map(side => { const m = mesh(new THREE.PlaneGeometry(1, 1, nx, ny), M.curtain); g.add(m); return { side, geo: m.geometry }; });
  const set = k => {
    const W = pack + (full - pack) * k, amp = 3.3 - .9 * k;
    for (const { side, geo } of cloths) {
      const p = geo.attributes.position, x0 = side < 0 ? x + 2 : x + w - 2 - W;
      for (let j = 0, i = 0; j <= ny; j++) for (let n = 0; n <= nx; n++, i++) {
        const u = n / nx, v = j / ny, f = u * folds * Math.PI * 2, drift = Math.sin(u * 17 + side) * .5 * v * v; // книзу складки чуть расходятся
        p.setXYZ(i, x0 + u * W + Math.sin(f * 2) * .5 * W / full + drift, top - v * H, z + Math.sin(f + drift * .5) * amp * (.55 + .45 * Math.min(1, v * 6)) * (1 + .12 * Math.sin(u * 29)));
      }
      p.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere(); geo.computeBoundingBox();
    }
  };
  set(0); return { root: g, set };
}

/** PlayStation 5 вертикально: чёрное ядро и две белые изогнутые панели. */
export function makePS5(M) {
  const { w, h, d } = PS5, g = group('ps5');
  g.add(cyl(7.5, 1.2, M.black, 0, .6, 0), rbox(w - 4.4, h - 5, d - 2.4, .8, M.gloss, 0, h / 2 - .6, -.4));
  for (const s of [-1, 1]) {
    const geo = new THREE.BoxGeometry(.9, h - 1.4, d, 1, 24, 16), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = p.getY(i) / (h / 2), q = p.getZ(i) / (d / 2), front = Math.max(0, q);
      p.setX(i, p.getX(i) + s * (.75 * Math.max(0, v) ** 2 * (.4 + .6 * front) - .5 * (1 - front)));
      p.setY(i, p.getY(i) + (v > .9 ? .9 * q : 0));
    }
    geo.computeVertexNormals(); const m = mesh(geo, M.white, s * (w / 2 - 1.5), h / 2 + .5, 0); g.add(m, box(.16, h - 8, .2, M.glow, s * (w / 2 - 2.35), h / 2, d / 2 - 1.5));
  }
  return g;
}

/** Геймпад, лежит на столе; X – ширина, +Z – к игроку. */
export function makePad(M) {
  const g = group('ps5'), s = new THREE.Shape();
  s.moveTo(-5, 3.4); s.lineTo(5, 3.4); s.bezierCurveTo(7.6, 3.4, 8, 1, 8.1, -2.6); s.bezierCurveTo(8.2, -6.4, 5.6, -7.2, 4.6, -4.4); s.bezierCurveTo(4, -2.7, 3.4, -2.3, 2.2, -2.3);
  s.lineTo(-2.2, -2.3); s.bezierCurveTo(-3.4, -2.3, -4, -2.7, -4.6, -4.4); s.bezierCurveTo(-5.6, -7.2, -8.2, -6.4, -8.1, -2.6); s.bezierCurveTo(-8, 1, -7.6, 3.4, -5, 3.4);
  const body = mesh(new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: true, bevelSize: .55, bevelThickness: .8, bevelSegments: 5, curveSegments: 14 }), M.pad); body.rotation.x = -Math.PI / 2; body.position.y = .85; g.add(body);
  g.add(rbox(5.6, .5, 2.9, .2, M.pad, 0, 3.4, -1.6), rbox(8.2, .4, 2.4, .2, M.black, 0, 3.2, 1.3));
  for (const x of [-2.7, 2.7]) g.add(cyl(.62, .9, M.black, x, 3.7, 1.2), cyl(.95, .35, M.black, x, 4.2, 1.2));
  for (const [x, z] of [[0, -.9], [0, .9], [-.9, 0], [.9, 0]]) g.add(cyl(.32, .3, M.gasket, 5.5 + x, 3.35, -1.2 + z), box(.75, .25, .75, M.gasket, -5.5 + x * .8, 3.35, -1.2 + z * .8));
  return g;
}

/** Общие нормали у совпадающих вершин: мягкая обивка без граней. */
function smooth(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal, sum = new Map(), key = i => `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), v = sum.get(k) || sum.set(k, new THREE.Vector3()).get(k); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); }
  for (let i = 0; i < p.count; i++) { const v = sum.get(key(i)).clone().normalize(); n.setXYZ(i, v.x, v.y, v.z); }
}

/** Игровое кресло. Начало – центр основания на полу, сиденьем к +Z. */
export function makeChair(M) {
  const g = group('chairs'), arm = new THREE.CylinderGeometry(1.7, 2.7, 29, 12);
  for (let i = 0; i < 5; i++) { // пятилучье и ролики
    const a = i / 5 * Math.PI * 2 + .3, leg = mesh(arm, M.black); leg.scale.z = 1.25; leg.rotation.set(0, 0, -Math.PI / 2 - .1); leg.position.set(16.5, 9, 0);
    const wheel = group('chairs', cyl(3, 1.6, M.gloss, 30.5, 3, -1.5), cyl(3, 1.6, M.gloss, 30.5, 3, 1.5), cyl(1, 5, M.black, 30.5, 5.6, 0)); wheel.children.slice(0, 2).forEach(w => { w.rotation.x = Math.PI / 2; });
    const ray = group('chairs', leg, wheel); ray.rotation.y = a; g.add(ray);
  }
  g.add(cyl(4.5, 6, M.black, 0, 10.5, 0), cyl(2.6, 26, M.gloss, 0, 25, 0), box(26, 3.5, 30, M.black, 0, 38.5, 0));
  // сиденье с боковой поддержкой
  g.add(rbox(38, 9, 52, 4, M.leather, 0, 45, 1), rbox(22, 1.6, 44, .8, M.accent, 0, 49, 2));
  for (const s of [-1, 1]) { const b = rbox(10, 11, 50, 4.5, M.leather, s * 21.5, 46.5, 0); b.rotation.z = s * .22; g.add(b); }
  // спинка: силуэт «ковша» с двумя прорезями
  const half = [[15, 0], [22, 5], [23, 18], [20.5, 32], [24, 46], [27, 57], [22.5, 65], [15.5, 69], [13.5, 75], [8, 79]], P = (x, y) => new THREE.Vector2(x, y);
  const line = new THREE.CatmullRomCurve3([...half, ...half.map(([x, y]) => [-x, y]).reverse()].map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal').getPoints(120);
  const shape = new THREE.Shape(line.map(p => P(p.x, p.y)));
  for (const s of [-1, 1]) { const h = new THREE.Path(); h.absellipse(s * 9.5, 63.5, 3.6, 1.9, 0, Math.PI * 2, false, s * -.25); shape.holes.push(h); }
  const cloth = mesh(new THREE.ExtrudeGeometry(shape, { depth: 4, bevelEnabled: true, bevelSize: 1.6, bevelThickness: 2, bevelSegments: 5, curveSegments: 24 }), M.leather); smooth(cloth.geometry);
  const back = group('chairs', cloth, rbox(20, 52, 1.8, .9, M.accent, 0, 29, 6.2), rbox(30, 15, 8, 3.8, M.leather, 0, 15, 9.5), rbox(25, 11, 7, 3.4, M.leather, 0, 71, 8.5));
  for (const s of [-1, 1]) { const b = rbox(7.5, 42, 9, 3.6, M.leather, s * 19, 27, 7.5); b.rotation.y = s * -.35; back.add(b); }
  back.position.set(0, 48, -26); back.rotation.x = -.16; g.add(back);
  for (const s of [-1, 1]) g.add(box(9, 2, 7, M.black, s * 26, 39, -3), rbox(3.4, 27, 7, 1, M.black, s * 30, 52, -3), rbox(8.5, 2.8, 27, 1.3, M.black, s * 29.7, 67, 1));
  return g;
}

/** Кабель от приставки вверх по стене к телевизору. */
export function makeCable(M, pts) {
  return group('ps5', mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', .3), 60, .32, 8), M.black));
}
