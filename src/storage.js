'use strict';
/* ====== Место в хранилище браузера ======
   Проект автоматически сохраняется в хранилище браузера или программы (localStorage), а там на всё место общее: в Firefox, Safari и прежних Chromium
   5 242 880 знаков на ключи и значения вместе, в новом Chromium (программа для компьютера на Chrome 152) измерено 52 428 800. Поэтому предел не
   предполагается, а проверяется пробной записью (stoProbe). Рядом с проектом лежат настройки, копии несохранённых файлов редактора
   кода (до 3 МБ), журналы прохождений, счётчики использования, подключения. Раньше, если места не хватало, автосохранение молча
   падало с подписью «Браузер не даёт сохранять данные сайта», хотя причина была другая.
   Теперь: (1) при нехватке места программа сама убирает то, что можно восстановить (копии файлов редактора кода, журналы прохождений,
   счётчики, недавние открытия с GitHub), и сохраняет проект; (2) заранее предупреждает, когда занято больше 70 % и больше 90 %;
   (3) подпись «Не сохранено» говорит правду о причине; (4) «Диагностика» показывает, сколько занято и что занимает больше всего.
   Проект, настройки, ключи и входы никогда не удаляются. */

Object.assign(D, {
  'sto.warn': ['Проект и данные программы занимают около {0} МБ из примерно {1} МБ места в браузере. Сохраните проект в файл (Ctrl+S): в файле места хватает. Что занимает место, видно в «Настройки → Диагностика».', 'The project and app data take about {0} MB of the roughly {1} MB of browser storage. Save the project to a file (Ctrl+S): a file has room. What takes the space is shown in Settings → Diagnostics.'],
  'sto.bad': ['Места в браузере почти не осталось: {0} МБ из примерно {1} МБ. Сохраните проект в файл (Ctrl+S) сейчас, иначе новые правки могут не записаться.', 'Browser storage is almost full: {0} MB of roughly {1} MB. Save the project to a file (Ctrl+S) now, or new changes may not be written.'],
  'sto.freed': ['Места в браузере не хватало, поэтому программа убрала то, что можно восстановить: {0}. Проект сохранён.', 'There was not enough room in the browser storage, so the app removed what can be restored: {0}. The project is saved.'],
  'sto.n.ide': ['копии несохранённых файлов редактора кода', 'copies of unsaved code editor files'], 'sto.n.logs': ['журналы прохождений', 'playthrough logs'],
  'sto.n.usage': ['счётчики «Чем вы пользуетесь»', 'the “What you use” counters'], 'sto.n.recent': ['список недавних открытий с GitHub', 'the list of recent GitHub openings'],
  'sto.k.project': ['проект', 'the project'], 'sto.k.settings': ['настройки', 'settings'], 'sto.k.ai': ['подключение ИИ', 'AI connection'], 'sto.k.gh': ['GitHub', 'GitHub'], 'sto.k.drive': ['Google Диск', 'Google Drive'], 'sto.k.other': ['прочее', 'other'],
  'save.error.quota': ['В хранилище браузера не осталось места (проект занимает {0} МБ). Сохраните проект в файл (Ctrl+S), иначе изменения пропадут. «Настройки → Диагностика» покажет, что занимает место.', 'There is no room left in the browser storage (the project takes {0} MB). Save the project to a file (Ctrl+S) or the changes will be lost. Settings → Diagnostics shows what takes the space.'],
  'save.file.tip': ['Проект занимает {0} МБ и не помещается в память программы, поэтому копия в ней не ведётся. Он сохраняется в файл «{1}» сам.', 'The project takes {0} MB and does not fit into the app storage, so no copy is kept there. It is saved to the file “{1}” automatically.'],
  'sto.fail.quota': ['Правки не записались: в хранилище браузера кончилось место. Сохраните проект в файл, пока он открыт.', 'The changes were not written: the browser storage is out of space. Save the project to a file while it is open.'],
  'sto.fail.blocked': ['Правки не записались: браузер не даёт сохранять данные сайта. Сохраните проект в файл, пока он открыт.', 'The changes were not written: the browser does not allow saving site data. Save the project to a file while it is open.'],
  'sto.fail.btn': ['Сохранить в файл', 'Save to a file'],
  'dgn.sto': ['Место в хранилище', 'Storage space'],
  'dgn.sto.v': ['занято около {0} из примерно {1} МБ ({2} %): проект {3} МБ, всё остальное {4} МБ', 'about {0} of roughly {1} MB used ({2} %): the project {3} MB, everything else {4} MB'],
  'dgn.sto.warn': [' Сохраните проект в файл (Ctrl+S).', ' Save the project to a file (Ctrl+S).'],
  'dgn.sto.top': ['Больше всего места', 'Takes the most'],
});

const LS_QUOTA = 5 * 1024 * 1024;                  // знаков на все ключи и значения вместе: так в Firefox, Safari и прежних Chromium (5 242 880)
const LS_QUOTA_BIG = 10 * LS_QUOTA;                // так в новом Chromium (в программе для компьютера на Chrome 152 измерено ровно 52 428 800)
const STO_WARN = 0.7, STO_BAD = 0.9;
let STO_Q = 0;                                     // измеренный предел этого браузера (0 — ещё не измеряли)
/** Предел зависит от браузера и его версии, поэтому его не предполагают, а проверяют: удаётся ли записать больше 5 МБ (пробная запись сразу удаляется). */
function stoProbe(total) {
  if (total > LS_QUOTA * 1.2) return LS_QUOTA_BIG;                 // уже занято больше, чем вмещают старые пределы
  const k = 'vnmap.probe'; let big = false;
  try { localStorage.setItem(k, 'p'.repeat(Math.max(1000, Math.round(LS_QUOTA * 1.2) - total))); big = true; } catch (e) { big = false; }
  try { localStorage.removeItem(k); } catch (e) { /* пробная запись не нужна */ }
  return big ? LS_QUOTA_BIG : LS_QUOTA;
}
/** Что занимает место: все ключи этого сайта (место общее), по убыванию. size в знаках (ключ + значение). */
function stoInfo(probe) {
  const keys = []; let total = 0, proj = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i); if (k == null) continue;
      const n = k.length + (localStorage.getItem(k) || '').length;
      keys.push({ key: k, size: n }); total += n; if (k === LS_P) proj = n;
    }
  } catch (e) { /* хранилище закрыто */ }
  keys.sort((a, b) => b.size - a.size);
  if (!STO_Q && (probe || total >= LS_QUOTA * 0.5)) STO_Q = stoProbe(total);    // меряем, когда занято немало или когда просят (в «Диагностике»)
  const quota = STO_Q || LS_QUOTA;
  return { total, proj, other: total - proj, quota, pct: total / quota, keys, measured: !!STO_Q };
}
const stoLevel = pct => (pct >= STO_BAD ? 'bad' : pct >= STO_WARN ? 'warn' : 'ok');
const stoMB = n => (n / 1048576 >= 10 ? Math.round(n / 1048576) : Math.max(n > 0 ? 1 : 0, Math.round(n / 104857.6)) / 10).toString().replace('.', S && S.lang === 'en' ? '.' : ',');   // не меньше 0,1: «0 МБ» про непустой проект сбивает с толку
/** Понятное имя ключа хранилища. */
function stoName(key) {
  if (key === LS_P) return t('sto.k.project');
  if (key === LS_S) return t('sto.k.settings');
  if (key === LS_IDE_BAK) return t('sto.n.ide');
  if (key.indexOf('vnmap.logs.v1') === 0) return t('sto.n.logs');
  if (key === LS_USE) return t('sto.n.usage');
  if (key === LS_BAD || key === LS_BADM) return t('sto.n.bad');
  if (key === LS_AI) return t('sto.k.ai');
  if (key === LS_D) return t('sto.k.drive');
  if (key.indexOf('vnmap.gh') === 0 || key === LS_GH) return t(key === LS_GHR ? 'sto.n.recent' : 'sto.k.gh');
  return key.replace(/^vnmap\./, '');
}
/** Что можно убрать, не потеряв ничего важного: копии можно восстановить, а счётчики и журналы вторичны. Порядок: от самого безобидного. */
function stoExpendable() {
  const out = [];
  try {
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('vnmap.logs.v1') === 0) out.push({ key: k, name: 'sto.n.logs' }); }
  } catch (e) { /* ничего */ }
  return [{ key: LS_IDE_BAK, name: 'sto.n.ide' }, ...out, { key: LS_USE, name: 'sto.n.usage' }, { key: LS_GHR, name: 'sto.n.recent' }];
}
/** Освобождает место по одному ключу из «можно убрать», пока попытка записи проекта не удастся. Возвращает названия убранного. */
function stoMakeRoom(str) {
  const freed = [];
  for (const x of stoExpendable()) {
    let had = false; try { had = localStorage.getItem(x.key) != null; } catch (e) { had = false; }
    if (!had) continue;
    try { localStorage.removeItem(x.key); } catch (e) { continue; }
    if (x.key === LS_USE) { USE.delta = {}; }
    if (!freed.includes(x.name)) freed.push(x.name);
    if (str != null && lsSet(LS_P, str)) break;
  }
  return freed;
}
let STO_AT = 0, STO_SEEN = '';
/** После удачного сохранения: не чаще раза в минуту смотрит, не пора ли предупредить. Каждое предупреждение один раз за запуск. */
function stoWatch(force) {
  const now = Date.now(); if (!force && now - STO_AT < 60000) return null; STO_AT = now;
  const i = stoInfo(), lv = stoLevel(i.pct);
  if (lv === 'ok' || STO_SEEN === lv || (STO_SEEN === 'bad' && lv === 'warn')) return lv;
  STO_SEEN = lv;
  toast(t(lv === 'bad' ? 'sto.bad' : 'sto.warn', stoMB(i.total), stoMB(i.quota)), lv === 'bad' ? 12000 : 9000);
  return lv;
}
/** Строки для «Диагностики»: сколько занято и что занимает больше всего. */
function stoDiagRows(row) {
  const i = stoInfo(true), lv = stoLevel(i.pct), rows = [];
  rows.push(row(lv, t('dgn.sto'), t('dgn.sto.v', stoMB(i.total), stoMB(i.quota), Math.round(i.pct * 100), stoMB(i.proj), stoMB(i.other)) + (lv === 'ok' ? '' : t('dgn.sto.warn'))));
  const top = i.keys.slice(0, 3).filter(x => x.size > 20000);
  if (top.length) rows.push(row('info', t('dgn.sto.top'), top.map(x => stoName(x.key) + ' ' + stoMB(x.size) + ' ' + (S && S.lang === 'en' ? 'MB' : 'МБ')).join(', ')));
  return rows;
}
/** Запись проекта не удалась: подпись «Не сохранено» легко не заметить, поэтому один раз на полосу неудач (и снова через 5 минут, если не прошло) приходит сообщение с кнопкой «Сохранить в файл». */
function stoFailNotice(why) {
  const now = Date.now();
  if (UI.saveWarnAt && now - UI.saveWarnAt < 300000) return false;
  UI.saveWarnAt = now;
  toastAct(t(why === 'quota' ? 'sto.fail.quota' : 'sto.fail.blocked'), t('sto.fail.btn'), stoSaveFile, 30000);
  return true;
}
/** Тот же путь, что у Ctrl+S: в программе для компьютера файл проекта, в браузере скачивание .vnmap. */
function stoSaveFile() { if (typeof DESK !== 'undefined' && DESK) deskCommand('save'); else exportJSON(); }
