'use strict';
/* ====== Две вкладки ======
   Проект автосохраняется в одно и то же место хранилища браузера. Если открыто две вкладки, раньше последняя запись побеждала:
   старая вкладка при закрытии (beforeunload) или при уходе из окна (visibilitychange) записывала своё устаревшее состояние
   поверх свежей работы из другой вкладки, даже без единой правки.
   Теперь saveNow() сверяется с хранилищем (tabCheck): 1) если с последней записи в этой вкладке проект не менялся, не пишем
   ничего («same»); 2) если другая вкладка изменила проект, а здесь правок нет, чужое не трогаем; 3) если правки есть с обеих
   сторон, запись приостанавливается (UI.tabHold) и окно спрашивает, какую версию оставить; проигравшая версия сохраняется в
   «Копиях» (IndexedDB), а если там не получилось, как «непрочитанный проект» (rescue.js). Положение карты и вкладки редактора
   (view, teTabs) расхождением не считаются. */

Object.assign(D, {
  'tab.title': ['Проект изменили в другой вкладке', 'The project was changed in another tab'],
  'tab.lead': ['Пока эта вкладка была открыта, проект записали из другой вкладки или окна браузера, а здесь тоже есть свои правки. Если записать отсюда, правки из другой вкладки заменятся этими; если открыть версию оттуда, пропадут правки отсюда. Проигравшая версия не пропадёт: она сохранится в «Настройки → Копии».', 'While this tab was open, the project was written from another tab or window of the browser, and this one has changes of its own too. If you save from here, the other tab’s changes are replaced by these; if you open the version from there, the changes made here are lost. The losing version is not lost: it is kept in Settings → Backups.'],
  'tab.mine': ['Записать мою версию (из этой вкладки)', 'Save my version (from this tab)'],
  'tab.theirs': ['Открыть версию из другой вкладки', 'Open the version from the other tab'],
  'tab.later': ['Решить позже', 'Decide later'],
  'tab.later.hint': ['Пока вы не выбрали, эта вкладка ничего не записывает. Сохранить проект в файл (Ctrl+S) можно в любой момент. Окно закрывается кнопкой, Esc или щелчком мимо.', 'Until you choose, this tab writes nothing. You can save the project to a file (Ctrl+S) at any time. The window closes with the button, Esc or a click outside.'],
  'tab.done.mine': ['Записана версия из этой вкладки. Версия из другой вкладки лежит в «Копиях».', 'The version from this tab is saved. The other tab’s version is in Backups.'],
  'tab.done.theirs': ['Открыта версия из другой вкладки. Ваши правки отсюда лежат в «Копиях», а Ctrl+Z вернёт их.', 'The version from the other tab is open. Your changes from here are in Backups, and Ctrl+Z brings them back.'],
  'tab.fail': ['Не удалось сохранить версию другой вкладки, поэтому ваша не записана, чтобы не затереть ту. Сохраните проект в файл (Ctrl+S).', 'The other tab’s version could not be kept, so yours is not saved, so as not to overwrite that one. Save the project to a file (Ctrl+S).'],
  'tab.tip': ['Проект изменили в другой вкладке. Эта вкладка ничего не записывает, пока вы не выберете версию (Ctrl+K → «другая вкладка»). Сохранить в файл (Ctrl+S) можно в любой момент.', 'The project was changed in another tab. This tab writes nothing until you choose a version (Ctrl+K → “another tab”). You can save to a file (Ctrl+S) at any time.'],
  'tab.fail2': ['Не удалось сохранить копию вашей версии, поэтому версия из другой вкладки не открыта: ваши правки остаются здесь. Сохраните проект в файл (Ctrl+S).', 'A copy of your version could not be kept, so the other tab’s version is not opened: your changes stay here. Save the project to a file (Ctrl+S).'],
  'tab.pal': ['Другая вкладка: выбрать версию проекта', 'Another tab: choose the project version'],
  'tab.kw': ['другая вкладка две вкладки конфликт версия проекта перезаписать another tab two tabs conflict overwrite version', 'another tab two tabs conflict overwrite version'],
  'sn.why.tab': ['версия из другой вкладки', 'version from another tab'],
  'rsc.why.tab': ['версия из другой вкладки', 'the version from another tab'],
});

UI.lastStored = null;                 // что лежит в хранилище по нашим сведениям: прочитали при запуске или записали сами
UI.tabHold = false; UI.tabAsk = 0; UI.tabModal = null;

/** Проект без того, что у каждой вкладки своё: положение карты и вкладки редактора текста. */
function tabKey(s) {
  try { const o = JSON.parse(s); delete o.view; delete o.teTabs; return JSON.stringify(o); } catch (e) { return String(s); }
}
/** Перед записью: 'write' (пишем), 'same' (писать нечего или нельзя затирать чужое), 'hold' (ждём выбора владельца). */
function tabCheck(str) {
  if (UI.tabHold) { if (!(UI.tabModal && !UI.tabModal.closed) && Date.now() - UI.tabAsk > 30000) tabAsk(); return 'hold'; }
  const cur = lsGet(LS_P) || '', mine = UI.lastStored == null ? cur : UI.lastStored;
  if (!cur) return 'write';                             // хранилище пустое (очищено): чужой работы там нет, возвращаем свою
  if (cur === mine) return str === cur ? 'same' : 'write';
  if (str === cur) { UI.lastStored = cur; return 'same'; }
  const mk = tabKey(mine);
  if (tabKey(cur) === mk) return 'write';              // в другой вкладке изменилось только положение карты
  if (tabKey(str) === mk) return 'same';               // здесь правок нет: чужое не трогаем
  UI.tabHold = true; tabAsk(); return 'hold';
}
/** Версию другой вкладки в «Копии» (IndexedDB); true, если записалось. */
async function tabKeep(raw) {
  try {
    if (typeof snDb !== 'function' || typeof snWrite !== 'function') return false;
    const db = await snDb(); if (!db) return false;
    const o = JSON.parse(raw); if (!o || !Array.isArray(o.nodes)) return false;
    const meta = { id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7), uid: o.uid || P.uid, pname: o.name || '', t: Date.now(), kind: 'safe', why: 'tab', name: '', sig: snSig(raw), bytes: raw.length, nodes: o.nodes.length, files: o.nodes.reduce((a, n) => a + ((n && n.files) || []).length, 0), words: 0 };
    return !!(await snWrite(db, (m, d) => { m.put(meta); d.put({ id: meta.id, json: raw }); }));
  } catch (e) { return false; }
}
/** Своя версия (открытая сейчас) должна лежать в копиях, прежде чем её заменит чужая. true, если лежит. */
async function tabSafeMine() {
  const raw = JSON.stringify(P);
  try {
    if (typeof snTake === 'function') {
      if (await snTake('replace')) return true;
      const l = await snList(P.uid);                            // снимок не делается, если такой же уже лежит последним: это тоже копия
      if (l && l[0] && l[0].sig === snSig(raw)) return true;
    }
  } catch (e) { /* пробуем иначе */ }
  return !rsMeta() && rsKeep(raw, 'tab', '');                    // копий нет (например, закрыт IndexedDB): отдельной записью; чужую копию не затираем
}
async function tabMine(m) {
  const cur = lsGet(LS_P) || '';
  let kept = cur ? await tabKeep(cur) : true;
  if (!kept) kept = rsKeep(cur, 'tab', '');
  if (!kept) { toast(t('tab.fail'), 9000); return; }
  UI.lastStored = cur; UI.tabHold = false; m.close(); saveNow(); toast(t('tab.done.mine'), 7000);
}
async function tabTheirs(m) {
  const cur = lsGet(LS_P) || '', r = rsLoad(cur);
  if (!r.p) { toast(t('sn.bad')); return; }
  if (!(await tabSafeMine())) { toast(t('tab.fail2'), 9000); return; }       // своя версия должна лежать в копиях, прежде чем её заменит чужая
  flushHistory();
  const np = r.p, same = np.uid === P.uid;
  UI.lastStored = cur; UI.tabHold = false; m.close();
  if (same) {                                                   // тот же проект: привязки к файлу, GitHub и Диску остаются
    const v = P.view, tt = P.teTabs; P = np; P.view = v; if (tt) P.teTabs = tt; reindex();
    for (const id of [...UI.sel]) if (!nodeById(id)) UI.sel.delete(id);
    if (UI.edge && !edgeById(UI.edge)) UI.edge = null;
    commit(true); onProjectReplaced();
  } else { setProject(np); fitAll(false); }
  toast(t('tab.done.theirs'), 8000);
}
/** Окно выбора версии. */
function tabAsk() {
  UI.tabAsk = Date.now();
  if (UI.tabModal && !UI.tabModal.closed) return UI.tabModal;
  UI.tabModal = openModal({
    cls: 'tab-m', onClose: () => { UI.tabModal = null; },
    build: m => h('div', { class: 'm-wrap' }, modalHead(t('tab.title'), m),
      h('div', { class: 'tab-body', id: 'tab-body' },
        h('div', { class: 'hint', id: 'tab-lead' }, t('tab.lead')),
        h('div', { class: 'row-actions left tab-acts' },
          h('button', { class: 'btn primary', id: 'tab-mine', type: 'button', onclick: () => tabMine(m) }, icon('save', 15), t('tab.mine')),
          h('button', { class: 'btn', id: 'tab-theirs', type: 'button', onclick: () => tabTheirs(m) }, icon('open', 15), t('tab.theirs')),
          h('button', { class: 'btn', id: 'tab-later', type: 'button', onclick: () => m.close() }, t('tab.later'))),
        h('div', { class: 'hint' }, t('tab.later.hint')))),
  });
  return UI.tabModal;
}
