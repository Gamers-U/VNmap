'use strict';
/* ====== Карта с клавиатуры (1.7.79) ======
   Раньше блок можно было выбрать только мышью: стрелки двигали уже выбранные блоки, а добраться до первого с клавиатуры было нечем.
   Теперь на карту можно встать клавишей Tab (она получает рамку и название), а Alt + стрелка выбирает ближайший блок в той стороне
   (если ничего не выбрано, ближайший к середине экрана). Выбранный блок при необходимости прокручивается в видимую часть, а
   программа чтения с экрана произносит его название, тип и число стрелок. Enter открывает блок, Esc снимает выбор, как и раньше.
   Стрелка без Alt, когда блок выбран, двигает его (как прежде); когда не выбрано ничего, а курсор стоит на карте, выбирает блок. */

Object.assign(D, {
  'map.aria': ['Карта новеллы: блоков {0}. Alt и стрелка выбирают соседний блок, Enter открывает выбранный, Esc снимает выбор.', 'Story map: {0} blocks. Alt with an arrow picks the neighbouring block, Enter opens the selected one, Esc clears the selection.'],
  'map.sel': ['Выбран блок «{0}», {1}. Стрелок выходит: {2}, входит: {3}.', 'Selected block “{0}”, {1}. Arrows out: {2}, in: {3}.'],
  'map.none': ['Дальше блоков нет: {0}.', 'No more blocks: {0}.'],
  'map.empty': ['На карте нет блоков.', 'There are no blocks on the map.'],
  'map.dir.left': ['слева', 'to the left'], 'map.dir.right': ['справа', 'to the right'], 'map.dir.up': ['выше', 'above'], 'map.dir.down': ['ниже', 'below'],
});

const MK = { live: null, timer: 0 };

/** Сообщение для программ чтения с экрана: произносится вежливо, не перебивая, и не видно на экране. */
function announce(msg) {
  if (!document.body) return;
  if (!MK.live || !MK.live.isConnected) {
    MK.live = h('div', { class: 'sr-only', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' });
    document.body.append(MK.live);
  }
  clearTimeout(MK.timer); MK.live.textContent = '';
  MK.timer = setTimeout(() => { MK.live.textContent = msg; }, 60);                 // пустая строка и пауза: одинаковое сообщение подряд тоже произносится
}

/** Название и число блоков на самой карте (для читалок); вызывается при каждой перерисовке. */
function mapAria() {
  if (!stage) return;
  const label = t('map.aria', P.nodes.length);
  if (stage.getAttribute('aria-label') !== label) stage.setAttribute('aria-label', label);
}

const mapCenter = n => { const { w, h } = nodeSize(n); return { x: n.x + w / 2, y: n.y + h / 2 }; };

/** Какой блок выбрать: ближайший в нужной стороне от выбранного, а без выбора — ближайший к середине видимой карты. */
function mapNext(dir) {
  const nodes = P.nodes; if (!nodes.length) return null;
  const cur = [...UI.sel].map(nodeById).filter(Boolean).pop();
  if (!cur) {
    const r = stage.getBoundingClientRect(), c = toWorld(r.left + r.width / 2, r.top + r.height / 2);
    let best = null, bd = Infinity;
    for (const n of nodes) { const m = mapCenter(n), d = (m.x - c.x) ** 2 + (m.y - c.y) ** 2; if (d < bd) { bd = d; best = n; } }
    return best;
  }
  const c = mapCenter(cur), vx = dir === 'right' ? 1 : dir === 'left' ? -1 : 0, vy = dir === 'down' ? 1 : dir === 'up' ? -1 : 0;
  let best = null, bs = Infinity;
  for (const n of nodes) {
    if (n === cur) continue;
    const m = mapCenter(n), dx = m.x - c.x, dy = m.y - c.y;
    const along = dx * vx + dy * vy, across = Math.abs(dx * vy) + Math.abs(dy * vx);
    if (along < 8) continue;                                                       // не в ту сторону
    const sc = along + 2 * across;                                                 // прямо впереди лучше, чем сбоку
    if (sc < bs) { bs = sc; best = n; }
  }
  return best;
}

/** Если блок не виден (или упёрся в панели), карта сдвигается так, чтобы он оказался в середине; масштаб не меняется. */
function mapReveal(n) {
  const r = stage.getBoundingClientRect(), v = P.view, { w, h } = nodeSize(n);
  const x0 = v.x + n.x * v.k, y0 = v.y + n.y * v.k, x1 = x0 + w * v.k, y1 = y0 + h * v.k;
  if (x0 < 60 || y0 < 130 || x1 > r.width - 60 || y1 > r.height - 80) centerOn(n.x + w / 2, n.y + h / 2, v.k);
}

function mapSay(n) {
  const out = P.edges.filter(e => e.from === n.id).length, inn = P.edges.filter(e => e.to === n.id).length;
  return t('map.sel', n.title || '—', t('type.' + n.type), out, inn);
}

/** Клавиши карты. true — клавишу забрали. */
function mapKey(e, dir) {
  if (!P.nodes.length) { e.preventDefault(); announce(t('map.empty')); return true; }
  const n = mapNext(dir);
  e.preventDefault();
  if (!n) { announce(t('map.none', t('map.dir.' + dir))); return true; }
  setSel([n.id]); mapReveal(n); announce(mapSay(n));
  return true;
}
