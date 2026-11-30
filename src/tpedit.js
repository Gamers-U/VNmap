'use strict';
/* ====== Профили тестирования: окно редактора (данные и расчёты — tprof.js) ======
   Слева список профилей, справа выбранный: с чего начинать, значения переменных, постоянные значения,
   открытые концовки и достижения. Запуск идёт во встроенный плеер и в автопрогон. */

let TPW = null;

/** Поле значения: флаг, число или текст по типу переменной (или по самому значению). */
function tpValInput(reg, val, onChange) {
  const type = reg ? reg.type : typeof val === 'boolean' ? 'flag' : typeof val === 'number' ? 'number' : 'choice';
  if (type === 'flag') return cbSelect([['true', t('tp.var.true')], ['false', t('tp.var.false')]], String(val === true), v => onChange(v === 'true'), 'tp-val');
  if (type === 'number') {
    const i = h('input', { class: 'inp sm num tp-val', type: 'number', step: 'any', value: typeof val === 'number' ? val : 0 });
    i.addEventListener('input', () => { const n = parseFloat(i.value); if (isFinite(n)) onChange(n); });
    return i;
  }
  const i = h('input', { class: 'inp sm tp-val', type: 'text', maxlength: '200', placeholder: 'None', value: val === null || val === undefined ? '' : String(val) });
  i.addEventListener('input', () => onChange(i.value === '' ? null : i.value));
  if (reg && Array.isArray(reg.values) && reg.values.length) {
    const dl = h('datalist', { id: 'tp-dl-' + reg.id }, reg.values.map(x => h('option', { value: String(x) })));
    i.setAttribute('list', dl.id);
    return h('span', { class: 'tp-valbox' }, i, dl);
  }
  return i;
}

function openTProf(o) {
  o = o || {};
  closePopover();
  if (TPW && TPW.m && !TPW.m.closed) { if (o.sel) TPW.select(o.sel); return TPW.m; }
  const st = { sel: '' };
  const api = TPW = { m: null, select: id => select(id), repaint: () => { if (!tpById(st.sel)) st.sel = (tpList()[0] || {}).id || ''; paintList(); paintRight(); } };
  const list = h('div', { class: 'bb-tree', id: 'tp-list' }), right = h('div', { class: 'bb-right', id: 'tp-right' }), count = h('div', { class: 'hint', id: 'tp-count' });
  const cur = () => tpById(st.sel);
  const touch = p => { p.at = Date.now(); commit(); };
  function select(id) { st.sel = tpById(id) ? id : ''; paintList(); paintRight(); }

  /* --- список слева --- */
  function paintList() {
    const all = tpList();
    count.textContent = t('tp.count', all.length);
    if (!all.length) { list.replaceChildren(h('div', { class: 'empty small', id: 'tp-empty' }, t('tp.empty'))); return; }
    list.replaceChildren(...all.map(p => h('div', { class: 'bb-row' + (p.id === st.sel ? ' on' : ''), 'data-id': p.id, onclick: () => select(p.id) },
      icon('sliders', 15), h('div', { class: 'bb-rt' }, tpName(p)),
      h('div', { class: 'bb-rc' }, p.start.nid ? '→ ' + ((nodeById(p.start.nid) || {}).title || '?') : ''))));
  }
  const newProfile = o2 => { const p = tpAdd(o2); if (p) { select(p.id); setTimeout(() => { const i = document.getElementById('tp-name'); if (i) { i.focus(); i.select(); } }, 30); } return p; };
  function tplMenu(anchor) {
    const T = tpTemplates();
    const mk = x => ({ label: x.name, icon: 'plus', onClick: () => { const p = tpAdd(Object.assign({}, x.make(), { desc: x.desc || '' })); if (p) { if (!x.make().name) { p.name = x.name; commit(true); } select(p.id); toast(t('tp.tpl.made', tpName(p))); } } });
    const items = T.base.map(mk);
    if (T.nums.length) items.push({ sep: true }, { header: t('tp.tpl.nums') }, ...T.nums.map(mk));
    if (T.flags.length) items.push({ sep: true }, { header: t('tp.tpl.flags') }, ...T.flags.map(mk));
    menuAt(anchor, items);
  }
  function fileMenu(anchor) {
    const p = cur();
    menuAt(anchor, [
      { label: t('tp.exp'), icon: 'save', disabled: !p, onClick: () => tpExport([p], tpName(p)) },
      { label: t('tp.exp.all'), icon: 'save', disabled: !tpList().length, onClick: () => tpExport(tpList()) },
      { sep: true },
      { label: t('tp.imp'), icon: 'upload', onClick: () => pickFiles('.json,application/json', true, async fl => { const n = await tpImport(fl); if (n) { const l = tpList(); select(l[l.length - 1].id); } }) }]);
  }

  /* --- блок старта --- */
  function pickBlock(anchor, p) {
    const lst = h('div', { class: 'plist' });
    const blocks = tpInfo().blocks;
    for (const b of blocks) {
      const nd = nodeById(b.id); if (!nd) continue;
      lst.append(h('div', { class: 'pi', 'data-id': b.id, onclick: () => { closePopover(); p.start.nid = b.id; touch(p); paintList(); paintRight(); } },
        h('span', { class: 'dot big', style: { background: palColor(nd.color) } }), h('div', { class: 'pi-t' }, h('div', { class: 'pi-n' }, b.title))));
    }
    popover(anchor, h('div', { class: 'picker' }, lst), { cls: 'pick-pop' });
  }

  /* --- переменные --- */
  function varRows(p, key) {
    const m = p[key], box = h('div', { class: 'tp-vars', id: 'tp-' + key });
    const names = Object.keys(m);
    if (!names.length) box.append(h('div', { class: 'hint', id: 'tp-' + key + '-none' }, t(key === 'vars' ? 'tp.vars.none' : 'tp.pers.none')));
    for (const n of names) {
      const reg = varByName(n);
      box.append(h('div', { class: 'tp-vr', 'data-n': n },
        h('div', { class: 'tp-vn' }, reg ? icon(VAR_TYPE_ICON[reg.type] || 'variable', 14) : null, h('span', n)),
        tpValInput(reg, m[n], v => { m[n] = v; touch(p); }),
        h('div', { class: 'tp-vp hint' }, reg ? t('tp.var.proj', reg.value === '' || reg.value == null ? 'None' : reg.value) : t('tp.var.free')),
        h('button', { class: 'btn icon sm', type: 'button', 'data-tip': t('tp.var.del'), 'aria-label': t('tp.var.del'), onclick: () => { delete m[n]; touch(p); paintRight(); } }, icon('x', 14))));
    }
    return box;
  }
  function addVar(anchor, p, key) {
    const m = p[key], per = key === 'pers';
    const reg = P.vars.filter(v => tpIdent(v.name) && !!v.persist === per && !Object.prototype.hasOwnProperty.call(m, v.name));
    const put = (name, v0) => {
      if (Object.keys(m).length >= TP_VMAX) { toast(t('tp.var.max', TP_VMAX)); return; }
      const r = varByName(name);
      m[name] = v0 !== undefined ? v0 : r ? (r.type === 'flag' ? anBool(r.value) : r.type === 'number' ? (AN_RE_NUM.test(String(r.value).trim()) ? parseFloat(r.value) : 0) : String(r.value == null ? '' : r.value).replace(/^["']|["']$/g, '') || null) : 0;
      touch(p); paintRight();
    };
    const items = reg.map(v => ({ label: v.name, icon: VAR_TYPE_ICON[v.type] || 'variable', onClick: () => put(v.name) }));
    if (!items.length) items.push({ label: t('tp.vars.allused'), disabled: true });
    items.push({ sep: true }, { label: t('tp.vars.custom'), icon: 'plus', onClick: async () => {
      const nm = await promptDlg({ title: t('tp.var.name'), value: '', empty: false });
      if (nm == null) return;
      const n = String(nm).trim();
      if (!tpIdent(n)) { toast(t('tp.var.bad'), 4200); return; }
      if (Object.prototype.hasOwnProperty.call(m, n)) { toast(t('tp.var.dup')); return; }
      put(n);
    } });
    menuAt(anchor, items);
  }

  /* --- концовки и достижения --- */
  function checkList(p, key, items, emptyKey) {
    const box = h('div', { class: 'tp-chk', id: 'tp-' + key });
    const keys = new Set(items.map(x => x.key));
    if (!items.length && !p[key].length) { box.append(h('div', { class: 'hint' }, t(emptyKey))); return box; }
    const row = (k, title, gone) => {
      const c = h('input', { type: 'checkbox', checked: p[key].includes(k), 'data-k': k });
      c.addEventListener('change', () => { p[key] = c.checked ? [...new Set([...p[key], k])] : p[key].filter(x => x !== k); touch(p); });
      return h('label', { class: 'tp-ck' + (gone ? ' gone' : '') }, c, h('span', title), gone ? h('span', { class: 'hint' }, ' · ' + t('tp.end.gone')) : null);
    };
    for (const x of items) box.append(row(x.key, x.title || x.key, false));
    for (const k of p[key]) if (!keys.has(k)) box.append(row(k, k, true));
    return box;
  }
  const allBtns = (p, key, items) => h('span', { class: 'tp-all' },
    h('button', { class: 'btn sm', type: 'button', id: 'tp-' + key + '-all', onclick: () => { p[key] = tpCleanKeys([...p[key], ...items.map(x => x.key)]); touch(p); paintRight(); } }, t('tp.end.all')),
    h('button', { class: 'btn sm', type: 'button', id: 'tp-' + key + '-none', onclick: () => { p[key] = []; touch(p); paintRight(); } }, t('tp.end.none')));

  /* --- правая часть --- */
  function paintRight() {
    const p = cur();
    if (!p) { right.replaceChildren(h('div', { class: 'empty', id: 'tp-select' }, t('tp.select'))); return; }
    const I = tpInfo();
    const nameIn = h('input', { class: 'inp bb-title', id: 'tp-name', type: 'text', maxlength: '80', value: p.name, placeholder: t('tp.untitled') });
    nameIn.addEventListener('input', () => { p.name = nameIn.value; touch(p); const r = list.querySelector('.bb-row[data-id="' + p.id + '"] .bb-rt'); if (r) r.textContent = tpName(p); });
    const desc = h('textarea', { class: 'inp', id: 'tp-desc', rows: 2, maxlength: '600', placeholder: t('tp.ph.desc') }); desc.value = p.desc;
    desc.addEventListener('input', () => { p.desc = desc.value; touch(p); });
    const head = h('div', { class: 'bb-head' }, nameIn, h('div', { class: 'bb-acts' },
      h('button', { class: 'btn primary', id: 'tp-run', type: 'button', onclick: () => openPlayer({ profile: p.id }) }, icon('play', 14), t('tp.run')),
      h('button', { class: 'btn', id: 'tp-auto', type: 'button', onclick: () => { arCfg().prof = p.id; saveSettings(); openAutorun(); }, 'data-tip': t('tp.auto') }, icon('fastfwd', 14), t('tp.auto'))));

    /* старт */
    const mode = p.start.nid ? 'block' : 'game';
    const startNode = p.start.nid ? nodeById(p.start.nid) : null;
    const known = startNode && I.blocks.some(b => b.id === startNode.id);
    const startSec = h('div', { class: 'bb-sec', id: 'tp-startsec' }, h('div', { class: 'bb-sh' }, t('tp.s.start')),
      h('div', { class: 'bb-mr' },
        segmented([{ value: 'game', label: t('tp.start.game') }, { value: 'block', label: t('tp.start.block') }], mode, v => {
          if (v === 'game') { p.start.nid = ''; touch(p); paintList(); paintRight(); } else if (!p.start.nid) { const b = I.blocks.find(x => x.reach) || I.blocks[0]; if (b) { p.start.nid = b.id; touch(p); paintList(); paintRight(); } }
        }, 'tp-startseg'),
        mode === 'block' ? h('button', { class: 'btn', id: 'tp-start-pick', type: 'button', onclick: ev => pickBlock(ev.currentTarget, p) }, icon('target', 14), startNode ? startNode.title : t('tp.start.pick')) : null),
      mode === 'block' && !known ? h('div', { class: 'bs-hint warn', id: 'tp-start-gone' }, icon('alert', 15), t('tp.start.gone')) : null,
      mode === 'block' && known ? h('div', { class: 'hint' }, t('tp.start.note')) : null);

    /* что не хватает при старте с середины */
    let missSec = null;
    if (mode === 'block' && known) {
      const M = tpMissing(p);
      if (M.unreach) missSec = h('div', { class: 'bs-hint warn', id: 'tp-miss' }, icon('alert', 15), t('tp.miss.unreach'));
      else if (M.rows.length) {
        missSec = h('div', { class: 'bs-hint warn', id: 'tp-miss' }, icon('alert', 15), h('div', {}, h('div', {}, t('tp.miss.h', tpMissText(M.rows))),
          h('div', { class: 'row-actions left' }, h('button', { class: 'btn sm', id: 'tp-miss-fill', type: 'button', onclick: () => { const n = tpFillUsual(p); toast(n ? t('tp.miss.filled', n) : t('tp.miss.none'), 4200); paintRight(); } }, t('tp.miss.fill')))));
      } else missSec = h('div', { class: 'hint', id: 'tp-miss-ok' }, t('tp.miss.ok'));
    }

    const varSec = (key, tkey, hint) => h('div', { class: 'bb-sec', id: 'tp-sec-' + key }, h('div', { class: 'bb-sh' }, t(tkey)), h('div', { class: 'hint' }, t(hint)), varRows(p, key),
      h('div', { class: 'row-actions left' }, h('button', { class: 'btn sm', id: 'tp-' + key + '-add', type: 'button', onclick: ev => addVar(ev.currentTarget, p, key) }, icon('plus', 13), t('tp.vars.add'))));
    const endSec = h('div', { class: 'bb-sec', id: 'tp-sec-end' }, h('div', { class: 'bb-sh' }, t('tp.s.end'), ' ', I.endings.length ? allBtns(p, 'endings', I.endings) : null), checkList(p, 'endings', I.endings, 'tp.end.empty'));
    const achSec = I.ach.length || p.ach.length ? h('div', { class: 'bb-sec', id: 'tp-sec-ach' }, h('div', { class: 'bb-sh' }, t('tp.s.ach'), ' ', I.ach.length ? allBtns(p, 'ach', I.ach) : null), checkList(p, 'ach', I.ach, 'tp.ach.empty')) : null;

    const acts = h('div', { class: 'bb-sec' }, h('div', { class: 'row-actions left' },
      h('button', { class: 'btn', id: 'tp-fromrun', type: 'button', onclick: () => { if (!PLAY || PLAY.m.closed || !PLAY.g) { toast(t('tp.fromrun.none'), 5200); return; } tpSaveFromRun(PLAY); } }, icon('play', 14), t('tp.fromrun')),
      h('button', { class: 'btn', id: 'tp-code', type: 'button', onclick: async () => { await copyText(tpCommands(p)); toast(t('tp.code.done'), 4200); } }, icon('code', 14), t('tp.code')),
      h('button', { class: 'btn', id: 'tp-dup', type: 'button', onclick: () => { const c = tpDup(p); if (c) select(c.id); } }, icon('copy', 14), t('tp.dup')),
      h('div', { class: 'grow' }),
      h('button', { class: 'btn danger', id: 'tp-del', type: 'button', onclick: async () => { if (await confirmDlg({ title: t('tp.del.q', tpName(p)), ok: t('tp.del'), danger: true })) { tpRemove(p.id); st.sel = ''; api.repaint(); } } }, icon('trash', 14), t('tp.del'))));

    right.replaceChildren(head, desc, startSec, missSec, varSec('vars', 'tp.s.vars', 'tp.vars.hint'), varSec('pers', 'tp.s.pers', 'tp.pers.hint'), endSec, achSec, acts);
  }

  openModal({
    cls: 'bb-m tp-m', onClose: () => { if (TPW === api) TPW = null; },
    build: m => {
      api.m = m;
      if (o.sel && tpById(o.sel)) st.sel = o.sel; else st.sel = (tpList()[0] || {}).id || '';
      const left = h('div', { class: 'bb-left' },
        h('div', { class: 'bb-tools' },
          h('button', { class: 'btn primary', id: 'tp-new', type: 'button', onclick: () => newProfile({}) }, icon('plus', 14), t('tp.new')),
          h('button', { class: 'btn', id: 'tp-tpl', type: 'button', onclick: ev => tplMenu(ev.currentTarget) }, icon('wand', 14), t('tp.tpl')),
          h('button', { class: 'btn icon', id: 'tp-file', type: 'button', 'data-tip': t('tp.file'), onclick: ev => fileMenu(ev.currentTarget) }, icon('save', 15))),
        list, count);
      paintList(); paintRight();
      return h('div', { class: 'm-wrap' }, modalHead(t('tp.title'), m), h('div', { class: 'bb-cols' }, left, right));
    }
  });
  return api.m;
}
/** После отмены/повтора правок окно перерисовывается по новым данным. */
function tpAfterReplace() { if (TPW && TPW.m && !TPW.m.closed) TPW.repaint(); }

/** «Сохранить состояние как профиль» из плеера: спрашивает название, создаёт профиль и открывает окно профилей. */
async function tpSaveFromRun(st) {
  const d = tpFromRun(st); if (!d) return null;
  const name = await promptDlg({ title: t('tp.pl.name'), value: t('tp.new.name', tpList().length + 1), empty: false });
  if (name == null) return null;
  const p = tpAdd({ name: String(name).trim() || undefined, start: d.start, vars: d.vars, pers: d.pers, endings: d.endings, ach: d.ach });
  if (!p) return null;
  toast(t('tp.pl.saved', tpName(p)) + (d.start.nid ? '' : ' ' + t('tp.pl.noblock')) + (d.skipped.length ? ' ' + t('tp.pl.skipped', d.skipped.slice(0, 5).join(', ')) : ''), 6500);
  if (typeof TPW !== 'undefined' && TPW && TPW.m && !TPW.m.closed) TPW.select(p.id);
  return p;
}

/* ---------- в плеере ---------- */
/** При запуске профиля: короткая подпись, а если стартуем с середины, то и предупреждение о незаданных переменных. */
function tpIntro(st) {
  const p = st.profile; if (!p) return;
  const sp = tpStartOf(st.R.blockLabels, p);
  let msg = t('tp.pl.started', tpName(p), sp && sp.label ? t('tp.pl.s.b', sp.title) : t('tp.pl.s.g'));
  if (sp && sp.missing) { msg += ' ' + t('tp.start.gone'); st.g.warn(t('tp.start.gone')); }
  const M = sp && sp.label ? tpMissing(p) : { rows: [] };
  if (M.rows.length) { st.g.warn(t('tp.pl.warn', tpName(p), tpMissText(M.rows))); msg += ' ' + t('tp.pl.warn.s', tpMissText(M.rows)); }
  toast(msg, M.rows.length ? 9000 : 3600);
  plTabs(st);
}
function tpPlayerBtn(st) {
  return h('button', { class: 'btn' + (st.profile ? ' on' : ''), id: 'pl-prof', 'data-tip': t('tp.pl.tip'), onclick: ev => tpPlayerMenu(st, ev.currentTarget) },
    icon('sliders', 15), h('span', st.profile ? t('tp.pl.on', tpName(st.profile)) : t('tp.pl.btn')));
}
function tpPlayerMenu(st, anchor) {
  const items = [];
  if (st.profile) items.push({ label: t('tp.pl.reset'), icon: 'refresh', onClick: () => tpPlayerReset(st) });
  items.push({ label: t('tp.pl.save'), icon: 'plus', disabled: !st.g, onClick: () => tpSaveFromRun(st) });
  const others = tpList().filter(p => !st.profile || p.id !== st.profile.id);
  if (others.length || st.profile) items.push({ sep: true }, { header: t('tp.pl.pick') });
  if (st.profile) items.push({ label: t('tp.pl.none'), icon: 'play', onClick: () => openPlayer({ profile: '' }) });
  for (const p of others) items.push({ label: tpName(p), icon: 'sliders', onClick: () => openPlayer({ profile: p.id }) });
  items.push({ sep: true }, { label: t('tp.pl.open'), icon: 'list', onClick: () => openTProf(st.profile ? { sel: st.profile.id } : {}) });
  menuAt(anchor, items);
}
/** Возвращает всё к значениям профиля и запускает заново с его старта. */
function tpPlayerReset(st) {
  const p = st.profile && tpById(st.profile.id); if (!p || !st.g) return;
  st.profile = p;
  tpResetRun(p, st.g, tpStore(p));
  st.g.initVars = p.vars;
  plRestart(st);
  toast(t('tp.pl.reset.done', tpName(p)), 3200);
}
/** Вкладка «Изменения»: итог с начала запуска и журнал по порядку. */
function tpChgPane(st, body) {
  const g = st.g, now = tpScalars(g.vars), s0 = st.startVars || {};
  const names = [...new Set([...Object.keys(s0), ...Object.keys(now)])].sort();
  const diff = names.filter(k => !(Object.prototype.hasOwnProperty.call(s0, k) && Object.prototype.hasOwnProperty.call(now, k) && s0[k] === now[k]));
  const fmt = (has, v) => has ? tpFmt(v) : '—';
  body.append(h('div', { class: 'hint' }, t('tp.chg.hint')));
  if (!diff.length) body.append(h('div', { class: 'empty', id: 'tp-chg-none' }, t('tp.chg.none')));
  else {
    body.append(h('div', { class: 'pl-sec', id: 'tp-chg-sum' }, t('tp.chg.sum', diff.length)));
    const tbl = h('div', { class: 'pl-vars', id: 'tp-chg-tbl' });
    for (const k of diff) tbl.append(h('div', { class: 'pl-var chg', 'data-n': k }, h('span', { class: 'pl-vk' }, k),
      h('span', { class: 'pl-vv static' }, fmt(Object.prototype.hasOwnProperty.call(s0, k), s0[k]) + ' → ' + fmt(Object.prototype.hasOwnProperty.call(now, k), now[k]))));
    body.append(tbl);
  }
  if (st.profile) body.append(h('button', { class: 'btn', id: 'tp-chg-reset', onclick: () => tpPlayerReset(st) }, icon('refresh', 14), t('tp.chg.reset')));
  const log = st.vlog || [];
  if (log.length) {
    body.append(h('div', { class: 'pl-sec' }, t('tp.chg.log')));
    const box = h('div', { class: 'tp-log', id: 'tp-chg-log' });
    for (const x of log.slice(-200).reverse()) box.append(h('div', { class: 'tp-lr' }, h('b', x.k), ' ' + fmt(x.has, x.a) + ' → ' + fmt(true, x.b), h('span', { class: 'hint' }, ' · ' + (x.where ? x.where + ', ' : '') + t('tp.chg.at', x.n))));
    body.append(box);
  }
}

TOOL_ITEMS.push({ id: 'tprof', group: 'play', ic: 'sliders', key: 'tp.btn', kw: 'test profile profiles preset start chapter variables initial persistent endings achievements autorun state playthrough qa тестирование профиль профили стартовые условия начальные значения переменных постоянные концовки достижения состояние прохождение с середины', run: () => openTProf() });
