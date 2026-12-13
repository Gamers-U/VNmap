'use strict';
/* ====== Десктопная версия: связь с оболочкой Electron (в браузере всё это молчит) ====== */
const APP_BUILD = '/*BUILD*/', APP_VERSION = '/*VERSION*/';      // подставляет build.py
const SHELL_REV = Number('/*SHELLREV*/') || 0;        // с какого выпуска (номер после второй точки) оболочка подходит этой странице; из version.json, поле shell
const DESK = (typeof window !== 'undefined' && window.vnDesktop && window.vnDesktop.isDesktop) ? window.vnDesktop : null;
const DS = { path: '', dirty: false, saving: false, again: false, rev: 0, savedAt: 0, timer: null, last: {}, sig: '', ssig: '' };
const DESK_AUTOSAVE_MAX = 80 * 1048576;       // проекты тяжелее сохраняются в файл только вручную
const fileBase = p => String(p || '').split(/[\\/]/).pop();
const deskErr = e => String((e && e.message) || e || '?').replace(/^Error invoking remote method '[^']+': (Error: )?/, '');

async function projectBytes() {
  flushHistory();
  const blob = hasAnyFiles() ? await backupZipBlob() : new Blob([JSON.stringify(P, null, 1)], { type: 'application/json' });
  return new Uint8Array(await blob.arrayBuffer());
}
const projectAssetBytes = () => P.assets.reduce((s, a) => s + Object.values(a.files || {}).reduce((x, m) => x + (+m.size || 0), 0), 0);

/** Синхронизирует с оболочкой название, признак «есть несохранённое» и привязку к файлу. */
function deskPush(force) {
  if (!DESK || !P) return;
  const sig = [P.name, DS.dirty, !!DS.path].join('|'), ssig = [DS.dirty, DS.path, DS.saving].join('|');
  if (sig !== DS.sig || force) { if (typeof winbarTitle === 'function') winbarTitle(); DS.sig = sig; DESK.setState({ name: P.name, dirty: DS.dirty, bound: !!DS.path }).catch(() => { }); }
  if (ssig !== DS.ssig || force) { DS.ssig = ssig; updateStatus(); }
}
/** Вызывается при каждом изменении проекта. */
function deskDirty() {
  if (!DESK) return;
  if (typeof driveDirty === 'function') driveDirty();
  DS.rev++; DS.dirty = true;
  clearTimeout(DS.timer);
  if (DS.path && projectAssetBytes() <= DESK_AUTOSAVE_MAX) DS.timer = setTimeout(() => deskSave({ silent: true }), 2500);
  deskPush();
}
/** В памяти нетронутый пример: проект в браузерной памяти не нашёлся и ничего не правилось. */
const deskDemoOnly = () => !!(UI.firstRun && HIST.stack.length <= 1 && !HIST.timer);
/** Проект сам уходит в привязанный файл: копия в браузерной памяти не обязательна (большой проект может в неё не поместиться). */
const deskFileCovers = () => !!(DESK && DS.path && projectAssetBytes() <= DESK_AUTOSAVE_MAX);
/* ---- файл мог измениться без программы (1.7.82) ----
   После каждой нашей записи и чтения запоминаем метку файла (время и размер). При запуске метка не совпала — файл меняли снаружи (облако, другой компьютер, git):
   если проект в файле другой, спрашиваем, какую версию взять, а не записываем свою поверх молча. */
const DISK_LS = 'vnmap.desk.disk';
async function deskDiskStat() { try { const st = DESK && typeof DESK.stat === 'function' ? await DESK.stat() : null; return st && st.sig ? String(st.sig) : ''; } catch (e) { return ''; } }
async function deskDiskMark(path) { const p = path || DS.path; if (!p) return; const sig = await deskDiskStat(); if (sig) lsSet(DISK_LS, JSON.stringify({ path: p, sig })); }
const deskProjSig = p => JSON.stringify(Object.assign({}, p, { view: null, teTabs: null }));
/** 'same' — привязываем как раньше; 'file' — открыть версию из файла; 'mine' — оставить свою (файл будет перезаписан); 'later' — не привязывать. */
async function deskDiskCheck(path) {
  const sig = await deskDiskStat();
  if (!sig) return 'same';                                                          // старая оболочка или файл не читается: проверять нечем
  if (lsGet(SF_LS + path) === '1') { lsSet(DISK_LS, JSON.stringify({ path, sig })); return 'same'; }       // общий файл: чужие правки сливаются сами
  let mk = null; try { mk = JSON.parse(lsGet(DISK_LS) || 'null'); } catch (e) { mk = null; }
  if (!mk || mk.path !== path) { lsSet(DISK_LS, JSON.stringify({ path, sig })); return 'same'; }              // раньше метки не вели: доверяем
  if (mk.sig === sig) return 'same';
  let np = null;
  try { const f = await DESK.readPath(path); if (f && f.bytes) np = (await shareParse(f.bytes)).project; } catch (e) { np = null; }
  if (!np) return 'same';                                                           // файл не читается как проект: не наше дело
  if (np.uid === P.uid && deskProjSig(np) === deskProjSig(P)) { lsSet(DISK_LS, JSON.stringify({ path, sig })); return 'same'; }       // трогали, но содержимое то же
  const v = await deskDiskAsk(path, np);
  if (v !== 'later') lsSet(DISK_LS, JSON.stringify({ path, sig }));
  return v;
}
function deskDiskAsk(path, np) {
  return new Promise(res => {
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    openModal({
      cls: 'dlg wide', onClose: () => fin('later'),
      build: m => h('div', { class: 'dlg-body' }, h('h3', t('dd.title')), h('p', t('dd.text', fileBase(path), np.nodes.length, P.nodes.length)), h('p', { class: 'muted' }, t('dd.hint')),
        h('div', { class: 'dlg-actions' },
          h('button', { class: 'btn', id: 'dd-later', onclick: () => { fin('later'); m.close(); } }, t('dd.later')),
          h('button', { class: 'btn danger-fill', id: 'dd-mine', onclick: () => { fin('mine'); m.close(); } }, t('dd.mine')),
          h('button', { class: 'btn primary', id: 'dd-file', onclick: () => { fin('file'); m.close(); } }, t('dd.file'))))
    });
  });
}
Object.assign(D, {
  'dd.title': ['Файл изменили вне программы', 'The file was changed outside the app'],
  'dd.text': ['Файл «{0}» изменился после того, как программа записала его в последний раз (например, на другом компьютере через облако). В файле блоков: {1}, в программе: {2}. Какую версию взять?', 'The file “{0}” changed after the app last wrote it (for example on another computer through a cloud folder). Blocks in the file: {1}, in the app: {2}. Which version should be used?'],
  'dd.hint': ['«Решить позже» оставит файл как есть и не привяжет к нему проект: сохранить его можно командой «Сохранить как…».', '“Decide later” leaves the file as it is and does not link the project to it; you can save with “Save as…”.'],
  'dd.later': ['Решить позже', 'Decide later'], 'dd.mine': ['Оставить версию программы (файл будет перезаписан)', 'Keep the app version (the file will be overwritten)'], 'dd.file': ['Открыть версию из файла', 'Open the file version'],
});
/** Открывает файл прошлого сеанса вместо примера; не открылся (удалён, перенесён) — привязку снимаем. */
async function deskReopenLast(p) {
  let f = null; try { f = await DESK.readPath(p); } catch (e) { f = null; }
  if (f && f.bytes && await deskOpenFile(f, { noConfirm: true })) return true;
  try { await DESK.unbind(); } catch (e) { /* привязки и так нет */ }
  return false;
}
/** Проект заменён (новый, демо, импорт): привязку к файлу снимаем. */
function deskUnbind() {
  if (!DESK) return;
  if (typeof shareStop === 'function') shareStop(true);
  clearTimeout(DS.timer); DS.path = ''; DS.dirty = false; DS.rev++;
  DESK.unbind().catch(() => { }); deskPush(true);
}

async function deskSave(o = {}) {
  if (!DESK) return false;
  if (DS.saving) { DS.again = true; return false; }
  clearTimeout(DS.timer);
  DS.saving = true; deskPush();
  let ok = false, rev = DS.rev;
  try {
    if (SF.on && !o.as) { await shareCheck(); clearTimeout(DS.timer); rev = DS.rev; }      // совместный файл: сперва подтянуть чужие правки
    flushHistory();
    const ents = SF.on ? mgEntities(P) : null, was = DS.path;
    const bytes = await projectBytes();
    const r = await DESK.saveProject(slug(P.name) || 'project', bytes, !!o.as);
    if (r) {
      DS.path = r.path; DS.savedAt = Date.now(); UI.lastBackup = DS.savedAt; lsSet(LS_B, String(DS.savedAt));
      if (UI.lsStale) { try { localStorage.removeItem(LS_P); } catch (e) { /* нечего убирать */ } UI.lastStored = ''; }       // в памяти браузера остался старый вариант: пусть при запуске не подменяет файл
      if (typeof updateSaveBadge === 'function') updateSaveBadge();
      if (DS.rev === rev) DS.dirty = false;
      ok = true; await deskDiskMark(r.path);
      if (SF.on) { if (r.path === was) await shareAfterSave(ents); else shareStop(true); }
      if (!o.silent) toast(t('desk.saved', r.name || fileBase(r.path)));
    }
  } catch (e) { toast(t('save.fail') + ' (' + deskErr(e) + ')', 5000); }
  DS.saving = false; deskPush(true);
  if (DS.again || (ok && DS.rev !== rev && DS.path)) { DS.again = false; DS.timer = setTimeout(() => deskSave({ silent: true }), 600); }
  return ok;
}

async function deskOpenFile(f, opts = {}) {
  if (!f || !f.bytes) return false;
  const file = new File([f.bytes], f.name || 'project.vnmap');
  const ok = await readImport(file, opts);
  if (!ok) return false;
  if (/\.vnmap$/i.test(f.name || '') && f.path) { DS.path = f.path; try { await DESK.bind(f.path); } catch (e) { /* привязка не удалась — работаем без неё */ } await deskDiskMark(f.path); }
  DS.dirty = false; DS.rev++; DS.savedAt = Date.now(); deskPush(true);
  if (typeof closeLauncher === 'function') closeLauncher();
  if (typeof shareAuto === 'function') shareAuto();
  return true;
}
async function deskOpen() {
  closePopover();
  try { const f = await DESK.openDialog(); if (f) await deskOpenFile(f); }
  catch (e) { toast(t('imp.bad') + ' (' + deskErr(e) + ')', 4500); }
}
/** Файл, брошенный на окно: пробуем узнать его путь, чтобы привязать проект. */
async function deskDropFile(file) {
  let p = ''; try { p = DESK.pathForFile(file) || ''; } catch (e) { p = ''; }
  if (p && /\.vnmap$/i.test(p)) {
    const f = await DESK.readPath(p).catch(() => null);
    if (f) return deskOpenFile(f);
  }
  readImport(file);
}

async function deskSaveQuit() {
  const ok = await deskSave({ silent: true });
  if (ok || !DS.dirty) DESK.closeNow();
}

/** Команды из меню оболочки и горячих клавиш (двойной вызов одной команды за долю секунды гасим). */
function deskCommand(cmd, arg) {
  if (!DESK) return;
  if (typeof SAT !== 'undefined' && SAT.tool) { satForwardCmd(cmd, arg); return; }          // вынесенное окно: файл и проект у главного окна
  const now = Date.now();
  if (cmd !== 'lang' && DS.last[cmd] && now - DS.last[cmd] < 350) return;
  DS.last[cmd] = now;
  switch (cmd) {
    case 'new': newProject(false); break;
    case 'open': deskOpen(); break;
    case 'save': deskSave(); break;
    case 'saveas': deskSave({ as: true }); break;
    case 'copy': exportJSON(); break;
    case 'build': openBuild(); break;
    case 'theme': toggleTheme(); break;
    case 'lang': if (arg === 'ru' || arg === 'en') setLang(arg); break;
    case 'help': openHelp(); break;
    case 'drive': openDrivePanel(); break;
    case 'launcher': if (typeof openLauncher === 'function') openLauncher(); break;
    case 'update': if (typeof openUpdateDialog === 'function') openUpdateDialog(); break;
    case 'save-quit': deskSaveQuit(); break;
  }
}

/** Плашка в строке состояния: показывает файл проекта и его состояние. */
function deskStatusChip() {
  const bound = !!DS.path;
  const text = DS.saving ? t('desk.saving') : !bound ? t('desk.nofile') : DS.dirty ? t('desk.dirty', fileBase(DS.path)) : t('desk.synced', fileBase(DS.path));
  return h('button', { class: 'btn stat' + (!bound || DS.dirty ? ' warn' : ''), 'data-tip': bound ? DS.path : t('desk.nofile.tip'), onclick: () => deskSave() },
    icon(bound && !DS.dirty && !DS.saving ? 'check' : 'save', 15), text);
}

/* ---- сборка игры прямо в папку ---- */
async function bldWriteFolder(st) {
  if (!DESK || st.busy) return;
  st.busy = true; renderBuildFoot(st);
  try {
    const res = compileProject(null, await availableBlobs());
    const r = await DESK.writeBuild(await buildGameEntries(res));
    if (r) {
      st.outDir = r.dir;
      toast(t('desk.build.done', r.written, r.dir) + (r.removed ? ' ' + t('desk.build.removed', r.removed) : ''), 7000);
    }
  } catch (e) { toast(t('bld.fail') + ' (' + deskErr(e) + ')', 6000); }
  st.busy = false;
  if (BLD === st && !st.m.closed) renderBuildFoot(st);
}

function deskInit() {
  if (!DESK) return;
  document.documentElement.classList.add('desktop');
  if (typeof winbarInit === 'function') winbarInit();
  if (typeof satMainInit === 'function') satMainInit();
  DESK.onCommand(deskCommand);
  if (typeof driveInit === 'function') driveInit();
  if (typeof updAutoStart === 'function') updAutoStart();
  if (typeof updShellAuto === 'function') updShellAuto();
  DESK.onOpenFile(f => deskOpenFile(f));
  DESK.setLang(S.lang).catch(() => { });
  if (document.fonts && document.fonts.load) Promise.all(['400 14px Inter', '500 14px Inter', '600 14px Inter', '700 14px Inter'].map(f => document.fonts.load(f))).then(() => { clearMeasure(); reindex(); renderAll(); }).catch(() => { });
  DESK.ready().then(async info => {
    let reopen = '';
    if (info && info.path) {
      /* В памяти нетронутый пример (проекта в хранилище браузера не нашлось: очищено или не поместился), а оболочка помнит файл прошлого сеанса.
         Привязывать пример к этому файлу нельзя: первая же правка записала бы пример поверх проекта (1.7.82). */
      if (deskDemoOnly()) { if (!info.open && !info.launcher && !(RS && RS.bad)) reopen = info.path; else DESK.unbind().catch(() => { }); }
      else {
        const v = info.open ? 'same' : await deskDiskCheck(info.path);            // файл могли изменить без программы (облако, другой компьютер)
        if (v === 'file') reopen = info.path;
        else if (v === 'later') DESK.unbind().catch(() => { });
        else { DS.path = info.path; DS.dirty = v === 'mine'; DS.savedAt = Date.now(); if (v === 'mine') deskDirty(); }
      }
    }
    deskPush(true);
    if (reopen) deskReopenLast(reopen);
    else if (!(info && info.open) && typeof shareAuto === 'function') shareAuto();
    if (info && info.open) deskOpenFile(info.open);
    else if (info && info.launcher && S.launcher !== false && DESK.recent && typeof openLauncher === 'function') openLauncher();
    if (info && info.notice && typeof deskNotice === 'function') setTimeout(() => deskNotice(info.notice), 700);
  }).catch(() => { });
}
