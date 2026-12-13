'use strict';
/* ====== Оболочка приложения: верхняя панель, горячие клавиши, запуск ====== */
const BTN = {};

function tbtn(ic, label, tip, onClick, cls = '') {
  const pinned = /\bpin-btn\b/.test(cls);                                      // закреплённую функцию считает toolRun (счётчик «Чем вы пользуетесь»), остальные кнопки панели считаем здесь
  const cl = cls.split(/\s+/).filter(c => c && c !== 'on'), name = label || String(tip || '').split('. ')[0].replace(/\s*\(.*$/, '');
  const ukey = 'bar:' + (cl.length ? cl.join(' ') : (ic === 'sun' || ic === 'moon' ? 'theme' : ic) + ':' + name);    // «Блок» и «Приблизить» оба со значком plus: различаются по названию
  return h('button', { class: 'btn tbn ' + cls, 'data-tip': tip || label, onclick: ev => { if (!pinned) useTick(ukey, name, 'bar'); onClick(ev.currentTarget, ev); } }, icon(ic, 18), label ? h('span', { class: 'tlbl' }, label) : null);
}
/** Кнопки правой части панели по id. Какие показывать и в каком порядке, решают режим интерфейса и вкладка «Панель» в Настройках (uimode.js). */
function barBuilders() {
  const saveItems = (withBackups = true) => [...(withBackups ? [{ label: t('wb.open'), icon: 'folder', kbd: DESK ? 'Ctrl+O' : undefined, onClick: () => (DESK ? deskCommand('open') : importJSONFile()) }, { label: t('sn.btn'), icon: 'undo', onClick: () => openSnapshots() }] : []), ...(DESK ? [
    { label: t('desk.save'), icon: 'save', kbd: 'Ctrl+S', onClick: () => deskCommand('save') },
    { label: t('desk.saveas'), icon: 'save', kbd: 'Ctrl+Shift+S', onClick: () => deskCommand('saveas') },
    { label: t('desk.copy'), icon: 'copy', onClick: exportJSON }] : [{ label: t('exp.json'), icon: 'save', kbd: 'Ctrl+S', onClick: exportJSON }])];
  return {
    play: () => tbtn('play', t('pl.btn'), t('pl.tip'), () => openPlayer(), 'pl-top-btn'),
    text: () => tbtn('pen', t('te.top'), t('te.top.tip'), () => { const id = [...UI.sel][0], n = id && nodeById(id); openTextEditor(n && n.type !== 'note' ? { nodeId: n.id } : {}); }, 'te-top-btn'),
    registry: () => tbtn('layers', t('top.registry'), t('top.registry.tip'), () => openRegistry()),
    export: () => (uiPro() ? tbtn('download', t('top.export'), t('top.export.tip'), b => menuAt(b, [
      { label: t('exp.build'), icon: 'box', kbd: DESK ? 'Ctrl+B' : undefined, onClick: () => openBuild() },
      { sep: true },
      { label: t('exp.svg.dark'), icon: 'image', onClick: () => exportSVG('dark') },
      { label: t('exp.svg.light'), icon: 'image', onClick: () => exportSVG('light') },
      { label: t('mp.menu'), icon: 'image', onClick: () => openMapPdf() },
      { label: t('dg.menu'), icon: 'rows', onClick: () => openDigest() },
      { sep: true }, ...saveItems(false),                                   // резервные копии в «Экспорте» не нужны: они в «Настройки → Копии» и в меню «Файл» простого режима
      { label: t('exp.map'), icon: 'rows', onClick: exportMap }]), 'build-btn') : null),
    build: () => (uiPro() ? null : tbtn('box', t('ui.build'), t('ui.build.tip') + (DESK ? ' (Ctrl+B)' : ''), () => openBuild(), 'build-btn')),
    file: () => (uiPro() ? null : tbtn('save', t('ui.file'), t('ui.file.tip'), b => menuAt(b, [...saveItems(), { sep: true },
      { label: t('exp.svg.dark'), icon: 'image', onClick: () => exportSVG('dark') },
      { label: t('exp.svg.light'), icon: 'image', onClick: () => exportSVG('light') },
      { label: t('mp.menu'), icon: 'image', onClick: () => openMapPdf() },
      { label: t('exp.map'), icon: 'rows', onClick: exportMap }]), 'file-btn')),
  };
}
/** Кнопка закреплённой функции: значок и название, как у «Запуск» и «Реестр»; у пункта с подменю («Команда») открывается меню. */
function pinButton(id) {
  const it = TOOL_ITEMS.find(x => x.id === id); if (!it) return null;
  const b = tbtn(it.ic, pinLabel(it), pinLabel(it) + (it.kbd ? ' (' + it.kbd + ')' : ''), el => (it.sub ? menuAt(el, it.sub()) : toolRun(it, el)), 'pin-btn');
  b.dataset.pin = id; return b;
}
/** Правая часть верхней панели: зависит от режима интерфейса и настройки «Панель» (uimode.js). */
function topRight(langSeg) {
  const B = barBuilders(), out = [];
  for (const id of barIds('main')) { const b = id.startsWith('pin:') ? pinButton(id.slice(4)) : B[id] && B[id](); if (b) out.push(b); }
  out.push(h('div', { class: 'tsep' }), tbtn('sliders', '', t('top.settings'), () => openSettingsWindow()));
  if (uiShow('bar.theme')) out.push(BTN.theme = tbtn(S.theme === 'dark' ? 'sun' : 'moon', '', t('top.theme'), () => toggleTheme()));
  else BTN.theme = null;
  if (uiShow('bar.lang')) out.push(langSeg);
  out.push(tbtn('help', '', t('top.help') + ' (?)', () => openHelp()));
  return out;
}
function buildChrome() {
  BTN.team = BTN.collab = null;
  const nameI = h('input', { class: 'proj-name', id: 'proj-name', type: 'text', spellcheck: 'false', 'aria-label': t('top.name'), 'data-tip': t('top.name') });
  nameI.value = P.name;
  nameI.addEventListener('input', () => { P.name = nameI.value; commit(); });
  nameI.addEventListener('keydown', e => { if (e.key === 'Enter') nameI.blur(); });
  const badge = h('div', { class: 'save-badge', id: 'save-badge', role: 'button', tabindex: '0', onclick: () => openSnapshots(), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSnapshots(); } } });
  BTN.undo = tbtn('undo', '', t('c.undo') + ' (Ctrl+Z)', () => undo());
  BTN.redo = tbtn('redo', '', t('c.redo') + ' (Ctrl+Shift+Z)', () => redo());
  BTN.theme = tbtn(S.theme === 'dark' ? 'sun' : 'moon', '', t('top.theme'), () => toggleTheme());
  const langSeg = segmented([{ value: 'ru', label: 'RU' }, { value: 'en', label: 'EN' }], S.lang, v => setLang(v), 'mini');
  const logo = h('button', { class: 'logo', id: 'app-logo', type: 'button', 'data-tip': t('wb.menu'), 'aria-label': t('wb.menu'), onclick: e => appMenu(e.currentTarget) }, icon('fork', 18, 2));      // значок рядом с названием открывает меню «Файл, Вид, Справка» (с 1.7.9)
  const identity = h('div', { class: 'bar', id: 'bar-id' }, logo, nameI, badge);
  const core = h('div', { class: 'bar', id: 'bar-core' }, BTN.undo, BTN.redo, h('div', { class: 'tsep' }),
    tbtn('plus', t('top.add'), t('top.add.tip'), b => menuAt(b, NODE_TYPES.map(tp => ({ label: t('type.' + tp), icon: TYPE_ICON[tp], onClick: () => addNodeAtCenter(tp) })))),
    tbtn('search', t('top.search'), t('top.search') + ' (Ctrl+K)', () => openSearch()),
    uiPro() ? tbtn('grid', '', t('tools.btn') + '. ' + t('tools.tip'), b => toolsMenu(b), 'tools-btn') : tbtn('grid', t('ui.more'), t('ui.more.tip'), b => uiMoreMenu(b), 'more-btn'));      // один значок (четыре кубика) во всех режимах
  const strip = uiStrip();
  const mainBar = h('div', { class: 'bar', id: 'bar-main' }, ...topRight(langSeg));
  document.body.classList.toggle('ui-pro', uiPro());
  const zb = $('#zoombar'); zb.replaceChildren(h('div', { class: 'bar' },
    tbtn('minus', '', t('zoom.out'), () => zoomCenter(1 / 1.25)),
    h('button', { class: 'btn zlabel', id: 'zoom-label', 'data-tip': t('zoom.reset'), onclick: () => { const r = stage.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1); } }, '100%'),
    tbtn('plus', '', t('zoom.in'), () => zoomCenter(1.25)),
    h('div', { class: 'tsep' }),
    tbtn('fit', '', t('c.fit') + ' (F)', () => fitAll()),
    ...(uiPlain('bar.layers') ? [h('div', { class: 'tsep' }),
    (BTN.echo = tbtn('flag', '', t('tb.echo'), b => { S.echo = !S.echo; saveSettings(); b.classList.toggle('on', S.echo); renderEchoes(); }, S.echo ? 'on' : '')),
    (BTN.jumps = tbtn('link', '', t('tb.jumps'), b => { S.jumps = !S.jumps; saveSettings(); b.classList.toggle('on', S.jumps); renderJumps(); }, S.jumps ? 'on' : ''))] : [])));
  BTN.echo = uiPlain('bar.layers') ? BTN.echo : null; BTN.jumps = uiPlain('bar.layers') ? BTN.jumps : null;
  dockLayout({ core, strip, main: mainBar, zoom: zb, status: $('#statusbar') }, identity);
  updateUndoButtons(); updateSaveBadge(); updateZoomLabel(); updateStatus();
  if (typeof collabRefreshUI === 'function') collabRefreshUI(); if (BTN.collab) BTN.collab.hidden = !(typeof collabAvail === 'function' && collabAvail());
}
function updateUndoButtons() {
  if (BTN.undo) BTN.undo.disabled = !canUndo();
  if (BTN.redo) BTN.redo.disabled = !canRedo();
}
/** Начало подсказки метки «Сохранено»: когда проект последний раз записан в браузер и (в программе для компьютера) в файл. */
function saveWhenTip() {
  const a = [];
  if (UI.savedAt) a.push(t('save.at', snWhen(UI.savedAt)));
  if (typeof DS !== 'undefined' && DS && DS.path && DS.savedAt) a.push(t('save.atfile', snWhen(DS.savedAt)));
  return a.length ? a.join(' ') + ' ' : '';
}
Object.assign(D, { 'app.name': ['Карта новеллы', 'Story Map'] });
/** Название вкладки браузера: «Название проекта — Карта новеллы» (1.7.81). Две вкладки с разными проектами различаются в списке вкладок. В программе для компьютера заголовок окна ведёт оболочка, у окон-спутников и у HTML-игры свои заголовки. */
function updateDocTitle() {
  if ((typeof DESK !== 'undefined' && DESK) || (typeof GAME !== 'undefined' && GAME) || (typeof SAT !== 'undefined' && SAT.tool)) return;
  const nm = typeof P !== 'undefined' && P && typeof P.name === 'string' ? P.name.replace(/\s+/g, ' ').trim().slice(0, 60) : '';
  const s = nm ? nm + ' — ' + t('app.name') : t('app.name');
  if (document.title !== s) document.title = s;
}
function updateSaveBadge() {
  updateDocTitle();
  const el = $('#save-badge'); if (!el) return;
  const st = UI.saveState;
  el.className = 'save-badge ' + st;
  el.textContent = t('save.' + st);
  el.setAttribute('data-tip', st === 'saved' && UI.saveWhy === 'file' ? t('save.file.tip', stoMB(UI.saveSize || 0), fileBase(DS.path)) : st === 'error' ? (UI.saveWhy === 'tab' ? t('tab.tip') : UI.saveWhy === 'hold' ? t('rsc.hold.tip') : UI.saveWhy === 'quota' ? t('save.error.quota', stoMB(UI.saveSize || 0)) : t('save.error.tip')) : saveWhenTip() + t('save.tip') + t('sn.badge'));
}
function updateZoomLabel() { const el = $('#zoom-label'); if (el && P) el.textContent = Math.round(P.view.k * 100) + '%'; }
function ago(ms) {
  const m = Math.floor((Date.now() - ms) / 60000);
  if (m < 1) return t('ago.now');
  if (m < 60) return t('ago.min', m);
  const hh = Math.floor(m / 60); if (hh < 24) return t('ago.hour', hh);
  return t('ago.day', Math.floor(hh / 24));
}
function updateStatus() {
  const el = $('#statusbar'); if (!el || !P) return;
  const st = projectStats();
  const stale = P.nodes.length && (!UI.lastBackup || Date.now() - UI.lastBackup > 864e5);
  el.replaceChildren(h('div', { class: 'bar' },
    h('button', { class: 'btn stat', 'data-tip': t('sh.tip'), onclick: () => openStatsHub() },
      h('span', t('status.blocks', st.nodes)), h('span', { class: 'sep-dot', 'aria-hidden': 'true' }, '·'), h('span', t('status.files', st.files)), h('span', { class: 'sep-dot', 'aria-hidden': 'true' }, '·'), h('span', { class: 'strong' }, Math.round(st.pct * 100) + '%')),
    typeof aclChip === 'function' ? aclChip() : null,
    typeof tkChip === 'function' ? tkChip() : null,
    DESK ? [deskStatusChip(), syncChip(), updChip()]
      : [h('button', { class: 'btn stat' + (stale ? ' warn' : ''), 'data-tip': t('status.backup.tip'), onclick: () => exportJSON() }, icon('save', 15), UI.lastBackup ? t('status.backup', ago(UI.lastBackup)) : t('status.nobackup')), syncChip()]));
  if (typeof syRefreshOpen === 'function') syRefreshOpen();
}
function toggleTheme() {
  S.themeAuto = false;                                          // выбрали сами: больше за системой не следуем
  S.theme = S.theme === 'dark' ? 'light' : 'dark';
  applyTheme(); saveSettings(); renderAll(); themeBtnSync();
}
function themeBtnSync() {
  if (BTN.theme) { const nb = tbtn(S.theme === 'dark' ? 'sun' : 'moon', '', t('top.theme'), () => toggleTheme()); BTN.theme.replaceWith(nb); BTN.theme = nb; }
}
/** Тёмная ли тема в системе (null — не узнать). */
function systemDark() { try { return window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { return null; } }
/** «Как в системе»: пока включено, тема переключается вместе с системной (в том числе днём и ночью). */
function themeAutoSet(on) {
  S.themeAuto = !!on;
  const was = S.theme; themeFromSystem(); applyTheme(); saveSettings();
  if (S.theme !== was) { renderAll(); themeBtnSync(); }
}
let _themeWatch = false;
function themeWatch() {
  if (_themeWatch) return; _themeWatch = true;
  try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (S.themeAuto) themeAutoSet(true); }); } catch (e) { /* старый браузер */ }
}
/** Если выбрано «как в системе», берёт тему из системы (сам вид не меняет: для этого applyTheme). */
function themeFromSystem() { if (S.themeAuto) { const d = systemDark(); if (d !== null) S.theme = d ? 'dark' : 'light'; } }
function applyTheme() {
  document.documentElement.setAttribute('data-theme', S.theme);
  document.documentElement.lang = S.lang;
  if (typeof winbarSync === 'function') winbarSync();
}
function setLang(l) {
  if (l === S.lang) return;
  S.lang = l; saveSettings(); applyTheme(); closePopover();
  if (DESK) DESK.setLang(l).catch(() => { });
  if (typeof winbarTitle === 'function') winbarTitle();
  MODALS.slice().forEach(m => { if (!NMODAL || m !== NMODAL.m) m.close(); });
  clearMeasure(); reindex(); buildChrome(); renderAll(); refreshNodeModal();
}
function onProjectReplaced() {
  AUTH_SIG = null;
  renderAll(); applyView(); refreshNodeModal();
  if (REG && !REG.m.closed) renderReg();
  const pn = $('#proj-name'); if (pn) pn.value = P.name;
  updateDocTitle(); updateStatus(); updateUndoButtons();
  if (typeof mfAfterReplace === 'function') mfAfterReplace();
  if (typeof hsAfterReplace === 'function') hsAfterReplace();
  if (typeof tpAfterReplace === 'function') tpAfterReplace();
  if (typeof aclAutoJoin === 'function') aclAutoJoin();
}

/* ---------- горячие клавиши ---------- */
function onKey(e) {
  const tg = e.target;
  const typing = tg && (/^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName) || tg.isContentEditable);
  const mod = e.ctrlKey || e.metaKey, key = e.key.toLowerCase();
  if (e.key === 'Escape') {
    const topM = MODALS[MODALS.length - 1];
    if (topM && topM.peek && (UI.connectMode || UI.sel.size || UI.edge)) { if (UI.connectMode) endConnectMode(); else setSel([]); e.preventDefault(); }   // окно редактора «плавает»: Esc сначала относится к карте
    else if (MODALS.length) { topM.close(); e.preventDefault(); }
    else if (UI.connectMode) endConnectMode();
    else if (UI.sel.size || UI.edge) setSel([]);
    return;
  }
  if (typeof LCH !== 'undefined' && LCH && !MODALS.length && !(mod && key.length === 1 && 'son'.includes(key))) return;    // пока открыт стартовый экран, карта под ним не реагирует на клавиши
  if (mod && key === 'k') { e.preventDefault(); if (!(typeof SAT !== 'undefined' && SAT.tool)) openSearch(); return; }
  if (mod && key === 's') { e.preventDefault(); if (DESK) deskCommand(e.shiftKey ? 'saveas' : 'save'); else exportJSON(); return; }
  if (DESK && mod && key === 'o') { e.preventDefault(); deskCommand('open'); return; }
  if (mod && key === 'b') { e.preventDefault(); if (DESK) deskCommand('build'); else openBuild(); return; }
  if (DESK && mod && key === 'n') { e.preventDefault(); deskCommand('new'); return; }
  if (typing) return;
  if (mod && key === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
  if (mod && key === 'y') { e.preventDefault(); redo(); return; }
  if (MODALS.some(x => !x.peek)) return;   // «плавающее» окно не мешает горячим клавишам карты
  if (e.key === 'Delete' || e.key === 'Backspace') { if (UI.sel.size || UI.edge) { e.preventDefault(); deleteSelection(); } return; }
  if (mod && key === 'd') { e.preventDefault(); duplicateSelection(); return; }
  if (mod && key === 'a') { e.preventDefault(); setSel(P.nodes.map(n => n.id)); return; }
  if (mod) return;
  if (key === 'f') { fitAll(); return; }
  if (key === '?' || key === '/') { e.preventDefault(); openHelp(); return; }
  if (key === '1') { const r = stage.getBoundingClientRect(); zoomAt(r.left + r.width / 2, r.top + r.height / 2, 1); return; }
  if (key === '=' || key === '+') { zoomCenter(1.25); return; }
  if (key === '-') { zoomCenter(1 / 1.25); return; }
  if (key === 'enter') { if (UI.sel.size === 1) { e.preventDefault(); openNodeModal([...UI.sel][0]); } else if (UI.edge) openEdgeModal(UI.edge); return; }
  if (key.startsWith('arrow') && !e.ctrlKey && (e.altKey || (!UI.sel.size && document.activeElement === stage)) && mapKey(e, key.slice(5))) return;      // выбор блока с клавиатуры (mapkeys.js)
  if (key.startsWith('arrow') && UI.sel.size) {
    e.preventDefault();
    const st = (e.shiftKey ? 5 : 1) * GRID;
    nudgeSelection(key === 'arrowleft' ? -st : key === 'arrowright' ? st : 0, key === 'arrowup' ? -st : key === 'arrowdown' ? st : 0);
  }
}

/* ---------- запуск ---------- */
function boot() {
  if (typeof GAME !== 'undefined' && GAME) { gameBoot(); return; }
  if (typeof satIsWin === 'function' && satIsWin()) { satBoot(); return; }          // вынесенное окно (satellite.js)
  loadSettings();
  themeFromSystem(); applyTheme(); themeWatch();
  let p = loadProject(), first = false;
  if (!p) { p = demoProject(); first = true; }
  rsEarly();                                                                  // непрочитанный проект: копия или защита от перезаписи, до первой записи
  P = p; reindex(); resetHistory(); UI.firstRun = first;
  initCanvas();
  deskInit();
  buildChrome();
  if (typeof uiFirstNotice === 'function') uiFirstNotice();
  if (typeof snStart === 'function') snStart();
  renderAll(); if (first) fitAll(false); else applyView();
  document.addEventListener('keydown', onKey);
  window.addEventListener('beforeunload', e => {
    flushHistory(); saveNow();
    const unsafe = !DESK && UI.saveState === 'error' && !!UI.editedAt && !(UI.lastBackup >= UI.editedAt);             // правки не легли в память браузера и в файл не сохранялись: браузер переспросит (1.7.82)
    if (UI.tabHold || unsafe) { e.preventDefault(); e.returnValue = ''; }
  });         // выбор версии не сделан: браузер переспросит перед закрытием
  document.addEventListener('visibilitychange', () => { if (document.hidden) { flushHistory(); saveNow(); } });
  window.addEventListener('dragover', e => { if (e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files')) e.preventDefault(); });
  window.addEventListener('drop', e => {
    if (e.defaultPrevented) return;
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!f) return;
    e.preventDefault();
    if (/\.(vnmap|json|zip)$/i.test(f.name)) { if (DESK) deskDropFile(f); else readImport(f); }
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { clearMeasure(); reindex(); renderAll(); });
  setTimeout(blobGC, 4000);
  collabInit();
  if (typeof ghInit === 'function') ghInit();
  if (typeof ghOpenFromUrl === 'function') ghOpenFromUrl();
  if (first) { saveNow(); setTimeout(() => toast(t('welcome'), 7000), 600); }
  else setSaveState('saved');
  rsBoot();
  if (typeof wnStartup === 'function') { if (first) wnStartup(true); else setTimeout(wnStartup, 2200); }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
