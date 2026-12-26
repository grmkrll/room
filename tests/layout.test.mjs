import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOM, WINDOW, DOOR as D, DOOR_GAP, SWITCH, SOFA, DESK, SHELF, WARDROBE as C, TABLES, MATERIALS, TV, MONITOR, PRINTER, SCREENS, PS5, CHAIR, LAMP, CURTAIN, layout, strips } from '../js/data.js';

test('размеры сходятся с планом', () => {
  assert.equal(WINDOW.x + WINDOW.w + WINDOW.right, ROOM.w);
  assert.equal(WINDOW.sill + WINDOW.h + 22, ROOM.h);
  assert.equal(D.h + 50.5, ROOM.h);
  assert.equal(DOOR_GAP, 5.5);
  assert.equal(MATERIALS.length, 10);
});
test('полотна обоев как в раскрое плана', () => {
  assert.deepEqual(strips(354), [106, 106, 106, 36]);
  assert.deepEqual(strips(255), [106, 106, 43]);
});
test('мебель помещается и не мешает двери', () => {
  const doorZ = ROOM.l - D.leafW, leafX = D.x + D.w - 4; // полотно, открытое под прямым углом
  assert.ok(SOFA.z + SOFA.w < doorZ);
  assert.ok(ROOM.w - DESK.gap - DESK.d > leafX);
  assert.ok(SHELF.w <= ROOM.w - D.x - D.w - D.casingOut);
  for (const t of TABLES) { const p = layout(t.id); assert.ok(p.z >= 0 && p.free >= 0 && p.aisle >= 80, t.id); assert.ok(p.deskZ >= p.z + t.w); }
  assert.equal(layout('line').aisle, 115);
});
test('шкаф не закрывает выключатель, дверь и диван', () => {
  const front = C.gap + C.d, key = D.x - D.casingOut - SWITCH.fromCasing - SWITCH.size / 2;
  assert.ok(key - front >= 4, `до выключателя ${key - front}`);
  assert.ok(front < D.x - D.casingOut);
  assert.equal(ROOM.l - C.u - C.w - SOFA.z - SOFA.w, 39.5);
  assert.ok(C.h < ROOM.h - 6);
});
test('техника помещается, экран выше ноутбука и головы сидящего', () => {
  assert.ok(TV.y - TV.h / 2 >= 130);
  const [low, high, tall] = SCREENS;
  assert.ok(low.x - MONITOR.w / 2 >= 0 && high.y - low.y >= MONITOR.h);
  assert.ok(low.x + MONITOR.w / 2 < tall.x - MONITOR.h / 2 && tall.x + MONITOR.h / 2 < PRINTER.x - PRINTER.w / 2);
  assert.ok(PRINTER.x + PRINTER.w / 2 <= DESK.w);
  for (const t of TABLES) assert.ok(t.w / 2 + 36 / 2 - 17 / 2 < t.w - 17 - PS5.w / 2, t.id);
  assert.ok(TABLES[0].h + PS5.h < TV.y - TV.h / 2);
});
test('кресла не мешают друг другу, двери и проходу к дивану', () => {
  for (const t of TABLES) {
    const [[a, da], [b, db]] = layout(t.id).chairs;
    assert.ok(b - a >= CHAIR.w + 10, t.id);
    for (const d of [da, db]) assert.ok(ROOM.w - d - CHAIR.back - SOFA.gap - SOFA.d >= 40, `${t.id}: до дивана`);
    const dx = Math.max(0, ROOM.w - db - CHAIR.back - (D.x + D.w)), dz = ROOM.l - b - CHAIR.w / 2; // от петель до ближнего края кресла
    assert.ok(Math.hypot(dx, dz) >= D.leafW, `${t.id}: дверь`);
  }
});
test('люстра по центру не задевает телевизор, шкаф и открытую дверь', () => {
  assert.equal(LAMP.d, 37.5);
  assert.ok(ROOM.h - LAMP.h > D.h && ROOM.w / 2 - LAMP.d / 2 > C.gap + C.d);
});
test('штора перекрывает окно и проходит между подоконником и диваном', () => {
  assert.ok(CURTAIN.x <= WINDOW.x - 20 && CURTAIN.x + CURTAIN.w >= WINDOW.x + WINDOW.w + 20);
  assert.ok(CURTAIN.z - 4 > 5 && CURTAIN.z + 4 < SOFA.z);
  assert.ok(CURTAIN.x + 2 + CURTAIN.pack <= WINDOW.x && CURTAIN.x + CURTAIN.w - 2 - CURTAIN.pack >= WINDOW.x + WINDOW.w); // раздвинуты – окно открыто целиком
});
