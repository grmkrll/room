// Интерфейс: виды, кнопки и карточка предмета.
import { MATERIALS, TABLES, PLANS, layout, furniture } from './data.js';

const $ = id => document.getElementById(id), nf = v => String(v).replace('.', ',');
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* хранилище закрыто */ } } };
const items = () => [...MATERIALS, ...furniture(plan)], COVER = new Set(['wallpaper', 'linoleum', 'floor-plinth', 'ceiling-plinth', 'handle']);
const VIEWS = [['all', 'Общий'], ['inside', 'Изнутри'], ['west', 'Окно'], ['east', 'Дверь'], ['north', 'Телевизор'], ['south', 'Диван'], ['ceiling', 'Потолок']];
// предметы без фото показаны рисунком
const DRAWN = {
  tv: '<svg viewBox="0 0 120 80" aria-hidden="true"><rect x="10" y="10" width="100" height="58" rx="2" fill="#1b1c1e"/><rect x="12" y="12" width="96" height="53" fill="#34363a"/></svg>',
  'tv-table': '<svg viewBox="0 0 120 80" aria-hidden="true"><g fill="none" stroke="#d9480f" stroke-width="2" stroke-dasharray="6 4"><path d="M10 26h100v5H10zM16 31v42M104 31v42"/></g></svg>',
  monitors: '<svg viewBox="0 0 120 80" aria-hidden="true"><g fill="#1b1c1e"><path d="M14 6h50v29H14zM14 37h50v29H14zM36 66h6v6h-6zM26 72h26v3H26zM72 12h29v50H72z"/></g></svg>',
  chairs: '<svg viewBox="0 0 120 80" aria-hidden="true"><g fill="#2a2b2e"><path d="M50 4h20c3 0 4 4 5 8 5 1 7 4 6 9l-4 24H43l-4-24c-1-5 1-8 6-9 1-4 2-8 5-8zM38 46h44c3 0 4 8 0 9H38c-4-1-3-9 0-9zM32 34h5v14h-5zM83 34h5v14h-5zM58 55h4v10h-4zM40 70l20-7 20 7v3l-20-5-20 5z"/><circle cx="41" cy="75" r="3"/><circle cx="60" cy="75" r="3"/><circle cx="79" cy="75" r="3"/></g><path d="M52 16h16l-2 27H54z" fill="#9a9da2"/></svg>',
  ps5: '<svg viewBox="0 0 120 80" aria-hidden="true"><path d="M40 6c5 4 6 8 6 14v52h5V14c0-6-5-8-11-8zM68 6c-5 4-6 8-6 14v52h-5V14c0-6 5-8 11-8z" fill="#f1f1ef" stroke="#66676a"/><path d="M50 14h8v58h-8z" fill="#1b1c1e"/><path d="M76 60c0-6 3-8 6-8h14c3 0 6 2 6 8 1 12-4 14-7 8h-12c-3 6-8 4-7-8z" fill="#f1f1ef" stroke="#66676a"/></svg>',
  laptop: '<svg viewBox="0 0 120 80" aria-hidden="true"><path d="M30 14h60v40H30z" fill="#1b1c1e"/><path d="M20 58h80l-4 6H24z" fill="#a9adb1"/></svg>',
  printer: '<svg viewBox="0 0 120 80" aria-hidden="true"><path d="M24 26h72v34H24z" fill="#1b1c1e"/><path d="M26 18h68v8H26z" fill="#34363a"/><path d="M38 52h44v14H38z" fill="#e8e8e6" stroke="#66676a"/></svg>',
  curtain: '<svg viewBox="0 0 120 80" aria-hidden="true"><path d="M12 5h96v5H12z" fill="#f1f1ef" stroke="#66676a"/><path d="M16 10h26v64H16zM78 10h26v64H78z" fill="#1b1c1e"/><path d="M23 10v64M29 10v64M36 10v64M85 10v64M91 10v64M98 10v64" stroke="#46484c" stroke-width="2"/></svg>',
  wardrobe: '<svg viewBox="0 0 120 80" aria-hidden="true"><path d="M43 3h34v74H43z" fill="#f1f1ef" stroke="#66676a"/><path d="M60 3v74" stroke="#66676a"/><path d="M57.5 34v12M62.5 34v12" stroke="#1b1c1e" stroke-width="1.6"/></svg>',
};
const pic = (m, c = '') => DRAWN[m.id] || `<img src="assets/materials/${m.id}.webp" alt="" class="${c}">`;

let scene = null, current = null, table = store.get('room-table'), view = 'all';
const fromHash = () => PLANS.find(p => p.hash === location.hash)?.id;
let plan = fromHash() || PLANS.find(p => p.id === store.get('room-plan'))?.id || 'wall';
if (!TABLES.some(t => t.id === table)) table = 'line';

/* ---------- карточка ---------- */
const picker = () => `<div class="pick" role="group" aria-label="Вариант стола">${TABLES.map(t => `<button data-table="${t.id}" aria-pressed="${t.id === table}">${t.name}</button>`).join('')}</div>`;
function describe(m) {
  if (m.id !== 'tv-table' || plan !== 'wall') return m;
  const p = layout(table), t = p.table;
  return { ...m, size: `Пример ${t.w} × ${nf(t.h)} × ${t.d} см`, about: `Ещё не выбран, примерьте варианты. ${t.note} До дивана ${nf(p.aisle)} см.` };
}
function card(id) {
  current = id; const m = describe(items().find(m => m.id === id));
  $('card').className = 'one';
  $('card').innerHTML = `<div class="big">${pic(m, COVER.has(id) ? 'cover' : '')}</div><h2>${m.name}</h2><p class="${m.size ? 'size' : 'about'}">${m.size || m.where}</p>${m.size ? `<p>${m.where}</p>` : ''}${m.about ? `<p>${m.about}</p>` : ''}${id === 'tv-table' && plan === 'wall' ? picker() : ''}<button class="all" data-all>Все предметы</button>`;
  open(true);
}
function list() {
  const row = m => `<button class="item" data-id="${m.id}"><i>${pic(m)}</i>${m.name}</button>`;
  current = null; $('card').className = ''; $('card').innerHTML = `<h2>Что в комнате</h2><h3>Отделка</h3>${MATERIALS.map(row).join('')}<h3>Мебель и техника</h3>${furniture(plan).map(row).join('')}`; $('card').scrollTop = 0; open(true);
}
function pads() {
  const small = matchMedia('(max-width:760px)').matches, on = !$('panel').hidden;
  return { t: 108, l: 0, r: on && !small ? $('panel').offsetWidth + 20 : 0, b: on && small ? $('card').offsetHeight + 72 : 62 };
}
function open(on) { $('panel').hidden = !on; $('btn-list').setAttribute('aria-expanded', on); if (!on) current = null; scene?.pad(pads()); }
const show = id => { card(id); for (const b of $('views').children) b.setAttribute('aria-pressed', false); if (scene) scene.focus(id); };

$('btn-list').onclick = () => ($('panel').hidden ? list() : open(false));
$('close').onclick = () => { open(false); $('btn-list').focus(); };
$('card').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('all' in b.dataset) list();
  else if (b.dataset.id) show(b.dataset.id);
  else if (b.dataset.table) { table = b.dataset.table; store.set('room-table', table); scene?.plan(plan, table); card('tv-table'); $('card').querySelector(`[data-table="${table}"]`).focus(); }
});
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('panel').hidden) $('close').click(); });
addEventListener('resize', () => scene?.pad(pads()));

/* ---------- комната ---------- */
$('views').innerHTML = VIEWS.map(([k, n]) => `<button data-view="${k}" aria-pressed="${k === 'all'}">${n}</button>`).join('');
$('views').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  for (const x of $('views').children) x.setAttribute('aria-pressed', x === b);
  view = b.dataset.view; open(false); scene ? scene.view(view) : still();
});

/* ---------- расстановки ---------- */
const MOVES = new Set(['sofa', 'tv-table', 'laptop', 'ps5', 'chairs']);
function setPlan(id) {
  plan = id; store.set('room-plan', id);
  for (const b of $('tabs').children) { const on = b.dataset.plan === id; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; }
  $('views').querySelector('[data-view=south]').textContent = id === 'window' ? 'Стол и шкаф' : 'Диван';
  if (scene) scene.plan(id, table); else if (!$('fallback').hidden) still();
  if ($('panel').hidden) return;
  if (!current) return list();
  card(current); if (scene && MOVES.has(current)) scene.focus(current); // предмет переехал, камера едет за ним
}
$('tabs').innerHTML = PLANS.map(p => `<button role="tab" data-plan="${p.id}" aria-controls="stage">${p.name}</button>`).join('');
const choose = id => { try { history.replaceState(null, '', PLANS.find(p => p.id === id).hash); } catch { /* адрес менять нельзя */ } setPlan(id); };
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.plan !== plan) choose(b.dataset.plan); });
$('tabs').addEventListener('keydown', e => {
  const n = PLANS.length, i = PLANS.findIndex(p => p.id === plan), to = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
  if (to === undefined) return; e.preventDefault(); choose(PLANS[to].id); $('tabs').children[to].focus();
});
addEventListener('hashchange', () => { const id = fromHash(); if (id && id !== plan) setPlan(id); });
const toggle = (id, on, off, act) => { $(id).setAttribute('aria-pressed', on); $(id).textContent = on ? act : off; };
$('btn-door').onclick = () => scene.door(); $('btn-light').onclick = () => scene.light(); $('btn-curtain').onclick = () => scene.curtain(); $('btn-furn').onclick = () => scene.furniture();
$('btn-dims').onclick = () => { const on = $('btn-dims').getAttribute('aria-pressed') !== 'true'; $('btn-dims').setAttribute('aria-pressed', on); scene.dims(on); };

function still() { $('canvas').hidden = true; $('fallback').hidden = false; $('fallback').src = `assets/views/${plan === 'window' ? 'window/' : ''}${view}.webp`; }
async function start() {
  try {
    await Promise.race([document.fonts.load('600 20px "IBM Plex Sans"', '1'), new Promise(r => setTimeout(r, 1500))]).catch(() => {});
    const { createScene } = await import('./scene.js');
    scene = createScene($('canvas'), {
      ready() { $('status').hidden = true; },
      door: on => toggle('btn-door', on, 'Открыть дверь', 'Закрыть дверь'),
      light: on => toggle('btn-light', on, 'Включить свет', 'Выключить свет'),
      curtain: on => toggle('btn-curtain', on, 'Закрыть шторы', 'Открыть шторы'),
      furniture: on => $('btn-furn').setAttribute('aria-pressed', on),
      pick(id) {
        if (id === 'lamp' || id === 'switch') scene.light();
        if (id === 'door') scene.door();
        if (id === 'curtain') scene.curtain();
        if (items().some(m => m.id === id)) { card(id); scene.flash(id); }
      },
    }, { plan, table, pad: pads() });
    window.roomScene = scene;
  } catch (e) {
    console.warn('3D недоступно:', e.message); scene = null; still();
    for (const id of ['btn-door', 'btn-light', 'btn-curtain', 'btn-furn', 'btn-dims']) $(id).hidden = true;
    $('status').textContent = 'Браузер не поддерживает 3D, поэтому здесь готовые изображения.'; $('status').className = 'note';
  }
}
setPlan(plan); start();
