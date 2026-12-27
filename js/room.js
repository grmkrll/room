// Сборка комнаты: стены, пол, потолок, плинтусы и всё, что на них висит.
import { THREE, mesh, box, group, sweep, makeMaterials } from './kit.js';
import { ROOM, WINDOW as W, DOOR as D, SWITCH as S, SOFA, DESK, SHELF, TV, WARDROBE, BED, PS_SHELF, PRINTER, layout, strips } from './data.js';
import { makeDoor, makeSwitch, makeWindow, makeCorner, makeLamp } from './fittings.js';
import { makeSofa, makeBed, makePSShelf, makeDesk, makeTable, makeShelf, makeTV, makeWardrobe, makeMonitors, makeLaptop, makePrinter, makeCurtain, makePS5, makeChair, makePad, makeCable } from './furniture.js';

const rect = (x0, y0, x1, y1, Kind = THREE.Shape) => { const s = new Kind(); s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.closePath(); return s; };

export function buildRoom() {
  const M = makeMaterials(), { w, l, h } = ROOM, root = group(null);
  root.scale.setScalar(.01); // модель в сантиметрах, сцена в метрах

  // Стена задаётся своей системой: u – вправо, если смотреть изнутри, n – внутрь комнаты.
  const walls = {
    west: { len: w, th: W.depth, origin: [0, 0, 0], rot: 0, hole: [W.x, W.sill, W.x + W.w, W.sill + W.h] },
    east: { len: w, th: D.wall, origin: [w, 0, l], rot: Math.PI, hole: [w - D.x - D.w, 0, w - D.x, D.h] },
    south: { len: l, th: 12, origin: [0, 0, l], rot: Math.PI / 2 },
    north: { len: l, th: 12, origin: [w, 0, 0], rot: -Math.PI / 2 },
  };
  const G = {}, ghosts = group(null), shadow = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const seamMat = new THREE.MeshBasicMaterial({ color: 0x6b5f55, transparent: true, opacity: .13, depthWrite: false });
  for (const [name, o] of Object.entries(walls)) {
    const g = G[name] = group(null); root.add(g);
    const local = group(null); local.position.set(...o.origin); local.rotation.y = o.rot; g.add(local); g.userData.local = local;
    const inner = rect(0, 0, o.len, h); if (o.hole) inner.holes.push(rect(...o.hole, THREE.Path));
    const paper = group('wallpaper', mesh(new THREE.ShapeGeometry(inner), M.wallpaper)); local.add(paper); paper.children[0].castShadow = false;
    // толща стены с торцами, которые видно в разрезе
    const ext = { west: [12, 12], east: [12, 12], south: [0, 0], north: [0, 0] }[name];
    const outer = rect(-ext[0], -8, o.len + ext[1], h); if (o.hole) outer.holes.push(rect(...o.hole, THREE.Path));
    const body = mesh(new THREE.ExtrudeGeometry(outer, { depth: o.th - .1, bevelEnabled: false }), [M.shell, name === 'west' ? M.reveal : M.shell], 0, 0, -o.th);
    body.castShadow = false; local.add(body);
    local.add(mesh(new THREE.BoxGeometry(o.len + ext[0] + ext[1], .3, o.th), M.cap, o.len / 2, h + .15, -o.th / 2));
    // стыки полотен
    let x = 0; const cuts = strips(o.len, 106); cuts.pop();
    for (const c of cuts) {
      x += c;
      const parts = o.hole && x > o.hole[0] && x < o.hole[2] ? [[0, o.hole[1]], [o.hole[3], h]] : [[0, h]];
      for (const [a, b] of parts) if (b - a > 1) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.14, b - a), seamMat); m.position.set(x, (a + b) / 2, .03); m.raycast = () => {}; paper.add(m); }
    }
    // невидимый двойник: держит тень, даже когда стена скрыта в разрезе
    const ps = rect(-15, 0, o.len + 15, h + 5); if (o.hole) ps.holes.push(rect(...o.hole, THREE.Path));
    const ghost = mesh(new THREE.ExtrudeGeometry(ps, { depth: 2, bevelEnabled: false }), shadow, 0, 0, -o.th); ghost.receiveShadow = false; ghost.raycast = () => {};
    const gl = group(null, ghost); gl.position.copy(local.position); gl.rotation.copy(local.rotation); ghosts.add(gl);
  }
  const lid = mesh(new THREE.BoxGeometry(w + 60, 4, l + 60), shadow, w / 2, h + 6, l / 2); lid.receiveShadow = false; lid.raycast = () => {}; ghosts.add(lid); root.add(ghosts);

  // пол: доски вдоль длинной стены
  const fg = new THREE.PlaneGeometry(l, w), uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * l, uv.getY(i) * w);
  const floor = mesh(fg, M.linoleum, w / 2, 0, l / 2); floor.rotation.set(-Math.PI / 2, 0, Math.PI / 2); floor.castShadow = false;
  G.floor = group(null, group('linoleum', floor), box(w + 24, 8, l + 32, M.shell, w / 2, -4.2, l / 2 - 4)); root.add(G.floor);
  G.floor.children[1].castShadow = false;

  // потолок: u совпадает с X, v – с Z, как на плане сверху
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute([0, h, 0, w, h, 0, w, h, l, 0, h, l], 3));
  cg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, w, 0, w, l, 0, l], 2)); cg.setIndex([0, 1, 2, 0, 2, 3]); cg.computeVertexNormals();
  const ceil = mesh(cg, M.tile); ceil.castShadow = false; ceil.position.y = -.4;
  G.ceiling = group(null, group('ceiling-tile', ceil)); root.add(G.ceiling);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe2b8, emissiveIntensity: 0, roughness: .4, vertexColors: true });
  lampMat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= pow(vColor, vec3(1.6));'); }; // грани видны и при включённом свете
  const lamp = makeLamp(M, lampMat); lamp.position.set(w / 2, h, l / 2); G.ceiling.add(lamp);

  // плинтусы: каждый кусок живёт в группе своей стены и скрывается вместе с ней
  const fp = [[0, 0], [2.3, 0], [2.3, .5], [1.75, .75], [1.7, 1.4], [1.55, 4.2], [1.15, 5.2], [.55, 5.7], [0, 5.8]];
  const cp = [[0, h - 6], [.8, h - 6], [1, h - 5.7], [1.15, h - 3], [1.5, h - 2.5], [2.1, h - 2.1], [2.7, h - 1.7], [2.95, h - 1.2], [3, h - .8], [3.4, h - .7], [3.4, h]];
  const K = { west: [[0, 0], [w, 0], [0, 1]], north: [[w, 0], [w, l], [-1, 0]], east: [[w, l], [0, l], [0, -1]], south: [[0, l], [0, 0], [1, 0]] };
  for (const [name, [P, Q, n]] of Object.entries(K)) {
    G[name].add(group('ceiling-plinth', ...sweep(cp, P, Q, n, true, true, M.cornice)));
    if (name !== 'east') G[name].add(group('floor-plinth', ...sweep(fp, P, Q, n, true, true, M.plinth, M.plinthEnd)));
  }
  const xa = D.x - D.casingOut, xb = D.x + D.w + D.casingOut;
  G.east.add(group('floor-plinth', ...sweep(fp, [w, l], [xb, l], [0, -1], true, false, M.plinth, M.plinthEnd), ...sweep(fp, [xa, l], [0, l], [0, -1], false, true, M.plinth, M.plinthEnd)));

  const win = makeWindow(M); win.root.position.set(W.x, W.sill, 0); G.west.add(win.root);
  const corner = makeCorner(M); corner.position.set(W.x, W.sill, 0); G.west.add(corner);
  const door = makeDoor(M); door.root.position.set(D.x, 0, l); G.east.add(door.root);
  const sw = makeSwitch(M); sw.root.position.set(xa - S.fromCasing, S.y, l); G.east.add(sw.root);

  // мебель: на полу – отдельными группами, на стене – вместе со своей стеной
  const stand = name => { const g = group(null); g.position.copy(G[name].userData.local.position); g.rotation.copy(G[name].userData.local.rotation); root.add(g); return g; };
  const sofa = makeSofa(M); sofa.position.set(l - SOFA.z - SOFA.w, 0, SOFA.gap); const south = stand('south'); south.add(sofa);
  const wardrobe = makeWardrobe(M); wardrobe.position.set(WARDROBE.u, 0, WARDROBE.gap); south.add(wardrobe);
  const north = stand('north'), desk = makeDesk(M), laptop = makeLaptop(M), printer = makePrinter(M), ps5 = makePS5(M), pads = [makePad(M), makePad(M)]; north.add(desk, laptop, ps5, ...pads);
  printer.position.set(PRINTER.x - PRINTER.w / 2, DESK.h, 6); desk.add(printer);
  const monitors = makeMonitors(M); monitors.position.y = DESK.h; desk.add(monitors); let cable = null; let table = null;
  const seats = [makeChair(M), makeChair(M)], chairs = stand('north'); chairs.add(...seats); // отдельно, чтобы не закрывали стол на крупных планах
  const tv = makeTV(M); tv.position.set(TV.z, TV.y, 0); G.north.userData.local.add(tv);
  const free = w - D.x - D.w - D.casingOut, shelf = makeShelf(M); shelf.position.set((free - SHELF.w) / 2, SHELF.y, 0); G.east.userData.local.add(shelf);
  const curtain = makeCurtain(M); G.west.add(curtain.root);
  const bed = stand('west'); bed.add(makeBed(M)); bed.children[0].position.set(BED.gap, 0, BED.z);
  const psShelf = makePSShelf(M); psShelf.position.set(PS_SHELF.z, PS_SHELF.y, 0); north.add(psShelf);
  const F = { south, north, chairs, seats, bed, curtain, plan: 'wall', mounted: [tv, shelf, curtain.root], arrange(plan, id) {
    const p = layout(id, plan), T = p.table, far = plan === 'window'; F.plan = plan; sofa.visible = !far; psShelf.visible = far;
    if (table) { table.removeFromParent(); table.traverse(o => o.geometry?.dispose()); }
    table = makeTable(M, T); (far ? south : north).add(table, laptop); desk.position.set(p.deskZ, 0, DESK.gap);
    const x0 = far ? l - p.z - T.w : p.z, front = DESK.gap + T.d; // в группе южной стены X идёт от двери к окну
    table.position.set(x0, 0, DESK.gap); laptop.position.set(x0 + (far ? T.w : T.w - 34) / 2, T.h, front - 32);
    const top = far ? PS_SHELF.y : T.h, px = far ? PS_SHELF.z + PS_SHELF.w - 8 : p.z + T.w - 17; ps5.position.set(px, top, far ? 14.5 : DESK.gap + 15);
    pads.forEach((g, i) => { if (far) { g.position.set(PS_SHELF.z + 10.5, top, 7 + i * 12.5); g.rotation.y = i ? -.05 : .04; } else { g.position.set(px - 12 + i * 19, top, front - 12 + i * 2); g.rotation.y = i ? -.3 : .22; } });
    seats.forEach((g, i) => { g.position.set(p.chairs[i][0], 0, p.chairs[i][1]); g.rotation.y = far ? (i ? Math.PI + .05 : -.06) : Math.PI + (i ? .22 : -.2); });
    if (cable) { north.remove(cable); cable.traverse(o => o.geometry?.dispose()); }
    const cx = Math.min(px, TV.z + TV.w / 2 - 12); // выходит за край столешницы и прячется за экраном
    cable = makeCable(M, [[px, top + 6, DESK.gap + 3], [px, top + 5, 1.6], [px, top + 18, .7], [cx, TV.y - TV.h / 2 - 14, .7], [cx, TV.y - 6, .7], [cx, TV.y, TV.arm - 1]]); north.add(cable);
  } };

  // кусок коридора, который видно в открытую дверь изнутри
  const hall = group(null), hx = D.x + D.w / 2, hz = l + D.wall;
  const plane = (pw, ph, color, x, y, z, rx, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.raycast = () => {}; hall.add(m);
  };
  plane(230, 252, 0xcfcac3, hx, 126, hz + 130, 0, 0); plane(130, 252, 0xc2bdb6, hx - 115, 126, hz + 65, 0, Math.PI / 2); plane(130, 252, 0xc2bdb6, hx + 115, 126, hz + 65, 0, Math.PI / 2);
  plane(230, 130, 0xa5a39e, hx, 0, hz + 65, Math.PI / 2, 0); plane(230, 130, 0xe2e0dc, hx, 252, hz + 65, Math.PI / 2, 0); root.add(hall);

  return { root, G, M, door, sw, lampMat, hall, F, ghosts };
}

/** Размерные линии. Каждая набор принадлежит своей стене. */
export function buildDimensions(G, accent = '#d9480f') {
  const all = [], { w, l, h } = ROOM, mat = new THREE.LineBasicMaterial({ color: accent, depthTest: false });
  const label = text => {
    const c = document.createElement('canvas'), k = 4, f = 26 * k; let g = c.getContext('2d'); g.font = `600 ${f}px "IBM Plex Sans",sans-serif`;
    const tw = g.measureText(text).width; c.width = tw + 20 * k; c.height = 38 * k; g = c.getContext('2d');
    g.fillStyle = accent; g.beginPath(); g.roundRect(0, 0, c.width, c.height, 7 * k); g.fill();
    g.fillStyle = '#fff'; g.font = `600 ${f}px "IBM Plex Sans",sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(text, c.width / 2, c.height / 2 + k);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, sizeAttenuation: false, toneMapped: false }));
    s.userData.k = [c.width / c.height, 1]; s.renderOrder = 11; s.raycast = () => {}; return s;
  };
  const dim = (parent, a, b, tick, text) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), t = new THREE.Vector3(...tick).multiplyScalar(4), p = [A, B, A.clone().add(t), A.clone().sub(t), B.clone().add(t), B.clone().sub(t)];
    const line = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(p), mat); line.renderOrder = 10; line.raycast = () => {};
    const s = label(text); s.position.copy(A).add(B).multiplyScalar(.5); const g = group(null, line, s); g.visible = false; parent.add(g); all.push(g);
  };
  const y0 = 30, z = 1;
  dim(G.west, [0, y0, z], [W.x, y0, z], [0, 1, 0], '≈58'); dim(G.west, [W.x, y0, z], [W.x + W.w, y0, z], [0, 1, 0], '135,5'); dim(G.west, [W.x + W.w, y0, z], [w, y0, z], [0, 1, 0], '≈61,5');
  dim(G.west, [W.x - 14, W.sill, z], [W.x - 14, W.sill + W.h, z], [1, 0, 0], '155'); dim(G.west, [W.x - 14, 0, z], [W.x - 14, W.sill, z], [1, 0, 0], '≈78');
  const e = l - 3;
  dim(G.east, [0, 60, e], [D.x, 60, e], [0, 1, 0], '64'); dim(G.east, [D.x, 60, e], [D.x + D.w, 60, e], [0, 1, 0], '87,5'); dim(G.east, [D.x + D.w, 60, e], [w, 60, e], [0, 1, 0], '98*');
  dim(G.east, [D.x + D.w + 18, 0, e], [D.x + D.w + 18, D.h, e], [1, 0, 0], '204,5');
  dim(G.south, [z, 128, 0], [z, 128, l], [0, 1, 0], '354'); dim(G.north, [w - z, 128, 0], [w - z, 128, l], [0, 1, 0], '354');
  dim(G.south, [z, 0, 60], [z, h, 60], [0, 0, 1], '255'); dim(G.north, [w - z, 0, 60], [w - z, h, 60], [0, 0, 1], '255');
  dim(G.floor, [0, 1, l / 2], [w, 1, l / 2], [0, 0, 1], '255');
  dim(G.ceiling, [0, h - 2, 246], [w, h - 2, 246], [0, 0, 1], '255'); dim(G.ceiling, [60, h - 2, 0], [60, h - 2, l], [1, 0, 0], '354');
  return all;
}
