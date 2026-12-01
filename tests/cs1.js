'use strict';
/* «Столкновения имён в вёрстке» (1.7.57): строки реестра не ломаются окном «Чем вы пользуетесь»; одинаковый класс не получает разные «display».
   Запуск: python3 build.py && node tests/cs1.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

/** Правила вне @media (вложенные блоки вырезаются): { селектор → [тела] } для простых «.класс». */
function plainRules(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let out = '', depth = 0, skipDepth = -1;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '{') { depth++; if (skipDepth < 0 && /@[\w-]+[^{}]*$/.test(out.slice(Math.max(0, out.lastIndexOf('}') + 1)))) { skipDepth = depth; } }
    if (skipDepth < 0) out += c;
    if (c === '}') { if (depth === skipDepth) { skipDepth = -1; out += '}'; } depth--; }
  }
  const by = new Map();
  for (const m of out.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const s of m[1].split(',')) { const sel = s.trim(); if (/^\.[\w-]+$/.test(sel)) { if (!by.has(sel)) by.set(sel, []); by.get(sel).push(m[2]); } }
  }
  return by;
}

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  console.log('— вёрстка: один класс, два разных «display»');
  const css = fs.readFileSync(path.resolve(__dirname, '..', 'src', 'style.css'), 'utf8');
  const by = plainRules(css);
  const clash = [];
  for (const [sel, bodies] of by) {
    const d = [...new Set(bodies.map(b => (/(?:^|;)\s*display\s*:\s*([\w-]+)/.exec(b) || [])[1]).filter(Boolean))];
    if (d.length > 1) clash.push(sel + ' → ' + d.join(' / '));
  }
  ok(clash.length === 0, 'нет простых классов, которым в таблице стилей дважды задан разный «display» (вне @media)', clash);

  console.log('— реестр: «Задаётся в» и «Проверяется в»');
  await ev(() => {
    document.querySelectorAll('.backdrop').forEach(x => x.remove()); if (typeof MODALS !== 'undefined') MODALS.length = 0;
    openRegistry('vars');
    return true;
  });
  await page.waitForSelector('.use-box .use-row', { timeout: 8000 });
  await page.waitForTimeout(500);
  const r = await ev(() => {
    const rows = [...document.querySelectorAll('.use-box .use-row')];
    const chips = rows.flatMap(row => [...row.querySelectorAll('.use-chip')].map(c => ({ row: rows.indexOf(row), r: c.getBoundingClientRect(), over: c.scrollWidth > c.clientWidth + 1 })));
    let overlap = 0;
    for (let i = 0; i < chips.length; i++) for (let j = i + 1; j < chips.length; j++) { const p = chips[i].r, q = chips[j].r; if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) overlap++; }
    return { rows: rows.length, disp: [...new Set(rows.map(x => getComputedStyle(x).display))], chips: chips.length, overlap, over: chips.filter(c => c.over).length, inside: rows.every(row => [...row.querySelectorAll('.use-chip')].every(c => c.getBoundingClientRect().right <= row.getBoundingClientRect().right + 1)) };
  });
  ok(r.rows >= 2 && r.chips >= 3 && JSON.stringify(r.disp) === '["flex"]', 'строки реестра: гибкая строка с переносом, а не сетка', r);
  ok(r.overlap === 0 && r.over === 0 && r.inside, 'таблички не налезают друг на друга и не выходят за строку', r);
  await ev(() => { document.querySelectorAll('.backdrop').forEach(x => x.remove()); if (typeof MODALS !== 'undefined') MODALS.length = 0; });

  console.log('— окно «Чем вы пользуетесь» осталось сеткой');
  await ev(() => {
    useReset(); const now = Date.now(), DAY = 864e5;
    localStorage.setItem('vnmap.usage.v1', JSON.stringify({ v: 1, since: now - 40 * DAY, d: {
      'tool:zz1': { n: 12, t: now - 3600e3, nm: 'Х', k: 'tool' },
      'bar:zz-bar': { n: 4, t: now - DAY, nm: 'Тестовая кнопка', k: 'bar' } } }));
    openUsage();
  });
  await page.waitForSelector('.use-m #use-list .uwn-row', { timeout: 6000 });
  const g = await ev(() => {
    const row = document.querySelector('#use-list .uwn-row');
    return { has: !!row, disp: row ? getComputedStyle(row).display : '', cols: row ? getComputedStyle(row).gridTemplateColumns.split(' ').length : 0, old: document.querySelectorAll('#use-list .use-row').length };
  });
  ok(g.has && g.disp === 'grid' && g.cols >= 4 && g.old === 0, 'строки окна «Чем вы пользуетесь»: сетка из нескольких колонок под новым именем «uwn-row»', g);

  console.log('— «Что нового»');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c57 = cl.find(x => x.v === '1.7.57');
  ok(c57 && (c57.fix || []).length === 1 && /Задаётся в/.test(JSON.stringify(c57.fix)), 'в «Что нового» запись об исправлении есть', c57 && c57.v);

  done(errors);
})().catch(e => { console.error(e); process.exit(2); });
