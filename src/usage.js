'use strict';
/* ====== «Чем вы пользуетесь» ======
   Счётчик: какие функции, кнопки панели, пункты меню и команды Ctrl+K открываются, и экран с итогом. Нужен, чтобы решать по
   числам, а не на глаз: что вынести на панель, что спрятать, а что вы так и не нашли.
   Что считается: имя функции или кнопки, сколько раз и когда последний раз. Больше ничего: ни текстов, ни имён блоков и файлов.
   Где лежит: только в этом браузере или программе (ключ vnmap.usage.v1). Не попадает в проект, в файл .vnmap, в GitHub, в Диск,
   в экспорт и в диагностику; никуда не отправляется. Можно выключить и сбросить.
   Два окна программы (например, второй монитор) пишут в один ключ: каждое добавляет только свои нажатия к тому, что уже лежит. */

Object.assign(D, {
  'use.title': ['Чем вы пользуетесь', 'What you use'], 'use.set': ['Чем пользуетесь', 'What you use'],
  'use.pal': ['Чем вы пользуетесь: какие функции открываются чаще всего', 'What you use: which features you open most'],
  'use.kw': ['usage statistics counter most used rarely used unused features buttons what do i use pin unpin чем пользуюсь счётчик использования статистика нажатий кнопок частые редкие неиспользуемые функции что спрятать вынести на панель закрепить', 'usage statistics counter most used rarely used unused features buttons what do i use pin unpin'],
  'use.intro': ['Программа считает, какие функции, кнопки и пункты меню вы открываете. Считает только на этом компьютере: числа не попадают ни в проект, ни в GitHub, ни в экспорт и никуда не отправляются. По ним видно, что стоит вынести на панель, а что спрятать.', 'The app counts which features, buttons and menu items you open. It counts only on this computer: the numbers never go into the project, GitHub or an export and are not sent anywhere. They show what is worth pinning to the bar and what to hide.'],
  'use.on': ['Считать, чем я пользуюсь (только на этом компьютере)', 'Count what I use (on this computer only)'],
  'use.off.note': ['Счётчик выключен: новые нажатия не записываются, прежние числа остались.', 'The counter is off: new clicks are not recorded, the earlier numbers stay.'],
  'use.sum': ['С {0} записано нажатий: {1}, разных функций и кнопок: {2}.', 'Since {0}: {1} clicks recorded, {2} different features and buttons.'],
  'use.empty': ['Пока пусто. Поработайте в программе, и здесь появятся числа.', 'Nothing yet. Work in the app for a while and the numbers will appear here.'],
  'use.top': ['Чаще всего', 'Most used'], 'use.top.more': ['Показаны первые {0} из {1}.', 'The first {0} of {1} are shown.'],
  'use.never': ['Ни разу не открывали', 'Never opened'],
  'use.never.p': ['Функции, которые есть в вашем режиме, но вы ими ещё не пользовались. Возможно, среди них есть нужная.', 'Features available in your mode that you have not used yet. One of them may be what you need.'],
  'use.never.more': ['и ещё {0}', 'and {0} more'], 'use.never.none': ['Вы открывали всё, что есть в вашем режиме.', 'You have opened everything available in your mode.'],
  'use.k.tool': ['функция', 'feature'], 'use.k.bar': ['кнопка панели', 'bar button'], 'use.k.menu': ['пункт меню', 'menu item'], 'use.k.cmd': ['команда', 'command'],
  'use.n': ['{0}×', '{0}×'], 'use.last': ['последний раз: {0}', 'last: {0}'],
  'use.b.often': ['часто, а на панели нет', 'often used, not on the bar'], 'use.b.stale': ['на панели, но давно не нужна', 'on the bar, but not needed for a while'],
  'use.pin': ['Закрепить на панели', 'Pin to the bar'], 'use.unpin': ['Открепить', 'Unpin'], 'use.open': ['Открыть', 'Open'],
  'use.copy': ['Скопировать как текст', 'Copy as text'], 'use.copied': ['Скопировано', 'Copied'], 'use.copyfail': ['Не удалось скопировать: текст показан ниже', 'Could not copy: the text is shown below'],
  'use.reset': ['Сбросить счётчики', 'Reset the counters'], 'use.reset.q': ['Сбросить счётчики?', 'Reset the counters?'], 'use.reset.t': ['Все числа обнулятся. Проект и настройки не пострадают.', 'All the numbers will be zeroed. The project and the settings are not affected.'],
  'use.reset.done': ['Счётчики сброшены', 'The counters are reset'],
  'use.rep.head': ['Карта новеллы: чем пользуются', 'Story Map: what is used'], 'use.rep.line': ['{0}: {1}×, последний раз {2}', '{0}: {1}×, last {2}'],
  'use.k.search': ['Поиск и команды (Ctrl+K)', 'Search and commands (Ctrl+K)'],
});

const LS_USE = 'vnmap.usage.v1', USE_MAX = 300, USE_STALE_DAYS = 30, USE_OFTEN = 5;
/** Что ещё не записано в хранилище: { ключ: { n, t, nm, k } }. Хранилище читается заново при каждой записи (см. useFlush). */
const USE = { delta: {}, timer: 0, hooked: false };
const useOn = () => !(typeof S === 'object' && S && S.useOff === true);
function useRead() {
  try { const j = JSON.parse(lsGet(LS_USE) || 'null'); if (j && typeof j === 'object' && j.d && typeof j.d === 'object') return { since: +j.since || 0, d: j.d }; } catch (e) { /* пусто */ }
  return { since: 0, d: {} };
}
/** Прибавляет к записи нажатия: n — сколько, t — когда последний раз (больший из двух), имя берётся самое свежее. */
function useAdd(d, key, n, tm, nm, kind) {
  const e = d[key] || (d[key] = { n: 0, t: 0, nm: '', k: kind });
  e.n += n; if (tm >= e.t) { e.t = tm; if (nm) e.nm = nm; } e.k = kind || e.k;
}
/** Не больше USE_MAX записей: лишние (самые редкие и самые старые) отбрасываются, чтобы хранилище не росло без конца. */
function usePrune(d) {
  const ks = Object.keys(d); if (ks.length <= USE_MAX) return;
  ks.sort((a, b) => d[b].n - d[a].n || d[b].t - d[a].t);
  for (const k of ks.slice(Math.floor(USE_MAX * 0.85))) delete d[k];
}
function useFlush() {
  clearTimeout(USE.timer); USE.timer = 0;
  const keys = Object.keys(USE.delta); if (!keys.length) return;
  const cur = useRead(); if (!cur.since) cur.since = Date.now();
  for (const k of keys) { const e = USE.delta[k]; useAdd(cur.d, k, e.n, e.t, e.nm, e.k); }
  usePrune(cur.d);
  if (lsSet(LS_USE, JSON.stringify({ v: 1, since: cur.since, d: cur.d }))) USE.delta = {};
}
/** Записывает одно нажатие. key — «вид:имя» (tool:, bar:, menu:, cmd:), name — как это называется на экране сейчас. */
function useTick(key, name, kind) {
  if (!useOn() || !key) return;
  try {
    useAdd(USE.delta, key, 1, Date.now(), String(name || '').slice(0, 80), kind || String(key).split(':')[0]);
    if (!USE.hooked) { USE.hooked = true; window.addEventListener('pagehide', useFlush); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') useFlush(); }); }
    if (!USE.timer) USE.timer = setTimeout(useFlush, 3000);
  } catch (e) { /* счётчик не должен мешать работе */ }
}
/** Запуск функции из «Инструментов»: все входы (меню, закреплённая кнопка, Ctrl+K) считаются одним ключом tool:<id>. */
function toolRun(it, anchor) { useTick('tool:' + it.id, t(it.key).replace(/[….]+$/, '').trim(), 'tool'); return it.run(anchor); }
/** Итог для экрана и отчёта: записанное + то, что ещё не успело записаться. */
function useData() {
  const cur = useRead(); const d = cur.d;
  for (const k of Object.keys(USE.delta)) { const e = USE.delta[k]; useAdd(d, k, e.n, e.t, e.nm, e.k); }
  let total = 0; const items = [];
  for (const k of Object.keys(d)) { const e = d[k]; total += e.n; items.push({ key: k, kind: e.k || k.split(':')[0], n: e.n, t: e.t, nm: e.nm }); }
  items.sort((a, b) => b.n - a.n || b.t - a.t);
  let since = cur.since; for (const x of items) if (!since || (x.t && x.t < since)) since = x.t || since;
  return { since, total, items };
}
function useReset() { clearTimeout(USE.timer); USE.timer = 0; USE.delta = {}; try { localStorage.removeItem(LS_USE); } catch (e) { /* нечего сбрасывать */ } }
const useToolOf = x => (x.kind === 'tool' && typeof TOOL_ITEMS !== 'undefined') ? TOOL_ITEMS.find(i => i.id === x.key.slice(5)) || null : null;
const useLabel = x => { const it = useToolOf(x); return it ? t(it.key).replace(/[….]+$/, '').trim() : (x.key === 'cmd:search' ? t('use.k.search') : x.nm || x.key); };
const useKindName = k => t('use.k.' + (['tool', 'bar', 'menu', 'cmd'].includes(k) ? k : 'tool'));
const useDay = ms => { try { return new Date(ms).toLocaleDateString(S && S.lang === 'en' ? 'en-GB' : 'ru-RU'); } catch (e) { return String(ms); } };
/** Функции, доступные в нынешнем режиме, которых в счётчике нет (ни разу не открывали). */
function useNever(items) {
  if (typeof TOOL_ITEMS === 'undefined') return [];
  const seen = new Set(items.filter(x => x.kind === 'tool').map(x => x.key.slice(5)));
  return TOOL_ITEMS.filter(it => !it.sub && it.menu !== false && it.id !== 'usage' && uiShow(it.id) && !seen.has(it.id));
}
function useText() {
  const d = useData(), lines = [t('use.rep.head'), ''];
  lines.push(t('use.sum', d.since ? useDay(d.since) : '—', d.total, d.items.length), '');
  for (const x of d.items) lines.push(t('use.rep.line', useLabel(x), x.n, x.t ? useDay(x.t) : '—') + ' [' + useKindName(x.kind) + ']');
  const nv = useNever(d.items); if (nv.length) lines.push('', t('use.never') + ':', nv.map(it => t(it.key).replace(/[….]+$/, '').trim()).join(', '));
  return lines.join('\n');
}

let USW = null;
function openUsage() {
  if (USW && USW.m && !USW.m.closed) { USW.paint(); return USW.m; }
  const st = { m: null, body: null, showText: false };
  USW = st;
  const m = openModal({
    cls: 'use-m', onClose: () => { if (USW === st) USW = null; },
    build: mm => {
      st.m = mm; st.body = h('div', { class: 'use-body', id: 'use-body' });
      return h('div', { class: 'm-wrap' }, modalHead(t('use.title'), mm), st.body);
    },
  });
  const pinBtn = it => {
    if (!barPinnable(it)) return null;
    const on = barPinned(it.id);
    return h('button', { class: 'btn sm', type: 'button', 'data-pin': it.id, onclick: () => { barPinToggle(it.id); setTimeout(paint, 60); } }, icon('pin', 13), t(on ? 'use.unpin' : 'use.pin'));
  };
  const rowOf = (x, max) => {
    const it = useToolOf(x), now = Date.now();
    const stale = x.t && now - x.t > USE_STALE_DAYS * 864e5;
    const badges = [];
    if (it && barPinnable(it)) {
      if (!barPinned(it.id) && x.n >= USE_OFTEN) badges.push(h('span', { class: 'use-badge often' }, t('use.b.often')));
      if (barPinned(it.id) && stale) badges.push(h('span', { class: 'use-badge stale' }, t('use.b.stale')));
    }
    return h('div', { class: 'uwn-row', 'data-key': x.key },
      h('div', { class: 'use-name' }, h('b', useLabel(x)), h('span', { class: 'use-tag' }, useKindName(x.kind)), ...badges),
      h('div', { class: 'use-bar' }, h('i', { style: { width: Math.max(2, Math.round(x.n / max * 100)) + '%' } })),
      h('div', { class: 'use-n' }, t('use.n', x.n)),
      h('div', { class: 'use-last' }, x.t ? t('use.last', ago(x.t)) : ''),
      h('div', { class: 'use-act' }, it ? pinBtn(it) : null));
  };
  const copy = async () => {
    const txt = useText(); let ok = false;
    try { await navigator.clipboard.writeText(txt); ok = true; } catch (e) { /* запасной путь ниже */ }
    if (!ok) { try { const ta = h('textarea', { style: { position: 'fixed', left: '-9999px' } }); ta.value = txt; document.body.append(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (e) { ok = false; } }
    if (ok) toast(t('use.copied'), 2200); else { st.showText = true; paint(); toast(t('use.copyfail'), 5000); }
  };
  const reset = async () => {
    const yes = await confirmDlg({ title: t('use.reset.q'), text: t('use.reset.t'), ok: t('use.reset'), danger: true });
    if (!yes) return; useReset(); toast(t('use.reset.done'), 2200); paint();
  };
  function paint() {
    if (st.m.closed) return;
    const d = useData(), kids = [];
    kids.push(h('div', { class: 'hint' }, t('use.intro')));
    kids.push(h('label', { class: 'use-sw' }, h('input', { type: 'checkbox', id: 'use-on', checked: useOn(), onchange: ev => { S.useOff = !ev.target.checked; saveSettings(); paint(); } }), h('span', t('use.on'))));
    if (!useOn()) kids.push(h('div', { class: 'hint warn', id: 'use-off' }, t('use.off.note')));
    if (!d.items.length) kids.push(h('div', { class: 'empty small', id: 'use-empty' }, t('use.empty')));
    else {
      kids.push(h('div', { class: 'use-sum', id: 'use-sum' }, t('use.sum', d.since ? useDay(d.since) : '—', d.total, d.items.length)));
      const top = d.items.slice(0, 30), max = top[0].n || 1;
      kids.push(h('div', { class: 'use-sec' }, h('div', { class: 'use-h' }, t('use.top')), h('div', { class: 'use-list', id: 'use-list' }, ...top.map(x => rowOf(x, max))),
        d.items.length > top.length ? h('div', { class: 'hint' }, t('use.top.more', top.length, d.items.length)) : null));
    }
    const nv = useNever(d.items);
    kids.push(h('div', { class: 'use-sec', id: 'use-never' }, h('div', { class: 'use-h' }, t('use.never')),
      nv.length ? h('div', { class: 'hint' }, t('use.never.p')) : h('div', { class: 'hint' }, t('use.never.none')),
      ...nv.slice(0, 30).map(it => h('div', { class: 'use-nrow', 'data-tool': it.id },
        h('span', { class: 'use-nic' }, icon(it.ic || 'wand', 15)), h('span', { class: 'use-nn' }, t(it.key).replace(/[….]+$/, '').trim()),
        h('button', { class: 'btn sm', type: 'button', 'data-open': it.id, onclick: () => { st.m.close(); setTimeout(() => toolRun(it, document.querySelector('.tools-btn') || document.querySelector('#topbar .tbn')), 0); } }, t('use.open')), pinBtn(it))),
      nv.length > 30 ? h('div', { class: 'hint' }, t('use.never.more', nv.length - 30)) : null));
    kids.push(h('div', { class: 'row-actions left' },
      h('button', { class: 'btn primary', id: 'use-copy', type: 'button', onclick: copy }, icon('copy', 15), t('use.copy')),
      h('button', { class: 'btn danger', id: 'use-reset', type: 'button', onclick: reset }, icon('trash', 15), t('use.reset'))));
    if (st.showText) kids.push(h('textarea', { class: 'inp mono use-text', id: 'use-text', readonly: true, rows: 12, spellcheck: 'false' }, useText()));
    const sc = st.body.scrollTop; st.body.replaceChildren(...kids); st.body.scrollTop = sc;
  }
  st.paint = paint; paint();
  return m;
}
