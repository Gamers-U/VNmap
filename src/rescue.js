'use strict';
/* ====== Страховка при запуске ======
   Проект автоматически сохраняется в хранилище браузера, а при запуске читается оттуда. Раньше, если он не читался (повреждён,
   либо в списках была пустая запись, на которой спотыкается normalize), loadProject() молча возвращал null, программа открывала
   демо-проект и сразу записывала его поверх старого: проект пропадал без следа.
   Теперь: (1) пустые записи в списках убираются, и проект открывается; (2) если не читается совсем, исходный текст сохраняется
   отдельно (vnmap.project.broken.v1 и .meta) и предлагается скачать; (3) если для копии нет места, новая работа не пишется
   поверх, пока копию не скачают (UI.holdSave). Копию удаляет только владелец, сама программа её не трогает. */

Object.assign(D, {
  'rsc.bad': ['Прошлый проект в этом браузере не удалось прочитать ({0}). Его копия сохранена, ничего не пропало: скачайте её (кнопка справа или Ctrl+K → «непрочитанный проект»). Сейчас открыт новый демо-проект.', 'The previous project in this browser could not be read ({0}). A copy is kept and nothing is lost: download it (the button, or Ctrl+K → “unreadable project”). A new demo project is open now.'],
  'rsc.hold': ['Прошлый проект в этом браузере не удалось прочитать ({0}), а места для его копии нет. Чтобы не стереть его, новая работа пока не записывается в браузер. Скачайте копию, и запись включится.', 'The previous project in this browser could not be read ({0}), and there is no room for a copy. So as not to erase it, new work is not written to the browser for now. Download the copy and writing will resume.'],
  'rsc.fixed': ['Проект открыт: в нём были пустые записи ({0}), на которых чтение спотыкалось, программа их убрала. Исходный вариант сохранён, его можно скачать.', 'The project is open: it had empty entries ({0}) that reading tripped on, and the app removed them. The original is kept and can be downloaded.'],
  'rsc.dl': ['Скачать копию', 'Download the copy'], 'rsc.released': ['Копия скачана, запись в браузер снова включена.', 'The copy is downloaded, writing to the browser is on again.'],
  'rsc.why.json': ['файл повреждён', 'the data is damaged'], 'rsc.why.shape': ['это не проект', 'it is not a project'], 'rsc.why.normalize': ['проект не разбирается', 'the project cannot be parsed'], 'rsc.why.fixed': ['убраны пустые записи', 'empty entries removed'],
  'rsc.title': ['Непрочитанный проект', 'Unreadable project'],
  'rsc.info': ['Копия от {0}, {1} МБ. Причина: {2}.', 'A copy from {0}, {1} MB. Reason: {2}.'],
  'rsc.keep': ['Копия лежит в хранилище этого браузера и занимает там место. Скачайте её (файл можно открыть в текстовом редакторе или прислать разработчику), потом её можно удалить. Сама программа копию не удаляет.', 'The copy sits in this browser’s storage and takes room there. Download it (the file opens in a text editor, or can be sent to the developer), then you can delete it. The app never deletes the copy by itself.'],
  'rsc.hold.info': ['Копии в хранилище нет: для неё не хватило места, исходный текст пока лежит на прежнем месте и не перезаписывается.', 'There is no copy in the storage: there was no room for it, the original text still sits in its old place and is not overwritten.'],
  'rsc.del': ['Удалить копию', 'Delete the copy'], 'rsc.del.q': ['Удалить копию непрочитанного проекта?', 'Delete the copy of the unreadable project?'],
  'rsc.del.t': ['Если вы её не скачали, вернуть её будет нельзя.', 'If you did not download it, it cannot be brought back.'], 'rsc.del.done': ['Копия удалена.', 'The copy is deleted.'],
  'rsc.pal': ['Непрочитанный проект: скачать или удалить копию', 'Unreadable project: download or delete the copy'],
  'rsc.kw': ['непрочитанный повреждённый сломанный проект не открылся пропал потерялся копия восстановить broken damaged unreadable project recover lost copy', 'unreadable broken damaged project recover lost copy'],
  'rsc.dgn': ['Непрочитанный проект', 'Unreadable project'],
  'rsc.dgn.v': ['сохранена копия от {0} ({1} МБ): {2}. Ctrl+K → «непрочитанный проект»', 'a copy from {0} ({1} MB) is kept: {2}. Ctrl+K → “unreadable project”'],
  'rsc.dgn.hold': ['прошлый проект не прочитан, копии нет (мало места), запись в браузер приостановлена: Ctrl+K → «непрочитанный проект»', 'the previous project was not read, there is no copy (not enough room), writing to the browser is paused: Ctrl+K → “unreadable project”'],
  'rsc.hold.tip': ['Прошлый проект не удалось прочитать, а места для его копии нет. Новая работа не записывается в браузер, пока вы не скачаете копию (Ctrl+K → «непрочитанный проект»). Сохранить в файл (Ctrl+S) можно в любой момент.', 'The previous project could not be read and there is no room for its copy. New work is not written to the browser until you download the copy (Ctrl+K → “unreadable project”). Saving to a file (Ctrl+S) works at any time.'],
  'rsc.snap.h': ['Резервные копии, найденные в этом браузере', 'Backups found in this browser'],
  'rsc.snap.lead': ['Их программа делала сама, пока вы работали. Открыв копию, вы замените ею проект, который открыт сейчас. Копия непрочитанного проекта останется на месте.', 'The app made them by itself while you worked. Opening one replaces the project that is open now. The copy of the unreadable project stays where it is.'],
  'rsc.snap.row': ['{0} · {1} · блоков: {2} · слов: {3}', '{0} · {1} · blocks: {2} · words: {3}'],
  'rsc.snap.open': ['Открыть копию', 'Open the backup'], 'rsc.snap.q': ['Открыть резервную копию?', 'Open the backup?'],
  'rsc.snap.t': ['Копия от {0} заменит проект, который сейчас открыт.', 'The backup from {0} will replace the project that is open now.'],
  'rsc.snap.done': ['Копия открыта. Дальше работа идёт в ней.', 'The backup is open. You continue working in it.'],
  'rsc.snap.has': ['В этом браузере нашлась резервная копия проекта от {0}: её можно открыть.', 'A backup of the project from {0} was found in this browser: it can be opened.'],
  'rsc.snap.wait': ['Сначала скачайте копию непрочитанного проекта: после этого можно открыть резервную.', 'First download the copy of the unreadable project: then a backup can be opened.'],
  'rsc.snap.none': ['Резервных копий в этом браузере не найдено.', 'No backups were found in this browser.'],
  'rsc.show': ['Показать', 'Show'],
  'sto.n.bad': ['копия непрочитанного проекта', 'copy of an unreadable project'],
});

const LS_BAD = 'vnmap.project.broken.v1', LS_BADM = 'vnmap.project.broken.meta';
const RS = { bad: null, fixed: 0, fixedRaw: '', kept: false };

/** Убирает пустые (null) записи из всех списков; возвращает, сколько убрано. Применяется только когда обычное чтение уже упало. */
function rsDropNulls(x) {
  let n = 0;
  if (Array.isArray(x)) { for (let i = x.length - 1; i >= 0; i--) { if (x[i] == null) { x.splice(i, 1); n++; } else n += rsDropNulls(x[i]); } }
  else if (x && typeof x === 'object') for (const k of Object.keys(x)) n += rsDropNulls(x[k]);
  return n;
}
/** Сколько записей в списках проекта (блоки, стрелки, персонажи, ресурсы, переменные и файлы глав): до и после чтения видно, сколько убрано. */
function rsSizes(o) {
  const r = ['nodes', 'edges', 'characters', 'assets', 'vars'].map(k => (Array.isArray(o[k]) ? o[k].length : 0));
  r.push(Array.isArray(o.nodes) ? o.nodes.reduce((a, x) => a + (x && typeof x === 'object' && Array.isArray(x.files) ? x.files.length : 0), 0) : 0);
  return r;
}
/** Читает сохранённый текст проекта. {p} — готовый проект (при починке ещё и fixed), иначе {why, msg}. */
function rsLoad(raw) {
  let obj; try { obj = JSON.parse(raw); } catch (e) { return { why: 'json', msg: String((e && e.message) || e).slice(0, 100) }; }
  if (!obj || !Array.isArray(obj.nodes)) return { why: 'shape', msg: '' };
  let first = '';
  /* с 1.7.81 normalize сам отбрасывает пустые и «не объектные» записи и не падает: сообщаем об этом так же, как о починке (сообщение и копия исходного текста) */
  const b = rsSizes(obj);
  try { const p = normalize(obj), a = rsSizes(p), n = b.reduce((x, v, i) => x + Math.max(0, v - a[i]), 0); return n ? { p, fixed: n } : { p }; } catch (e) { first = String((e && e.message) || e).slice(0, 100); }
  try { const o2 = JSON.parse(raw), n = rsDropNulls(o2); if (n) return { p: normalize(o2), fixed: n }; } catch (e) { first = first || String((e && e.message) || e).slice(0, 100); }
  return { why: 'normalize', msg: first };
}
/** Копия исходного текста рядом с проектом. Удалось ли записать (оба ключа). */
function rsKeep(raw, why, msg) {
  if (!lsSet(LS_BAD, raw)) return false;
  if (!lsSet(LS_BADM, JSON.stringify({ at: Date.now(), why, msg: String(msg || '').slice(0, 120), size: raw.length }))) { try { localStorage.removeItem(LS_BAD); } catch (e) { /* нечего убирать */ } return false; }
  return true;
}
function rsMeta() { try { const m = JSON.parse(lsGet(LS_BADM) || 'null'); return m && m.at && lsGet(LS_BAD) ? m : null; } catch (e) { return null; } }
const rsRaw = () => (RS.bad && RS.bad.raw) || lsGet(LS_BAD) || '';
/** Сразу после чтения, до первой записи: сохраняем исходный текст или, если некуда, не даём затереть его. */
function rsEarly() {
  if (RS.bad) {
    RS.kept = rsKeep(RS.bad.raw, RS.bad.why, RS.bad.msg);
    if (!RS.kept && typeof stoMakeRoom === 'function') { stoMakeRoom(null); RS.kept = rsKeep(RS.bad.raw, RS.bad.why, RS.bad.msg); }   // убираем то, что можно восстановить
    if (!RS.kept) UI.holdSave = true;                                         // копии нет: старый текст остаётся на месте, пока его не скачают
  } else if (RS.fixed) RS.kept = rsKeep(RS.fixedRaw, 'fixed', String(RS.fixed));
}
/** Резервные копии (IndexedDB) других проектов этого браузера, новые сверху: открытое сейчас демо в них не входит. */
async function rsSnaps() {
  if (typeof snList !== 'function') return [];
  let l = null; try { l = await snList(null); } catch (e) { l = null; }
  return (l || []).filter(m => m.uid !== P.uid && (m.nodes || 0) > 0).slice(0, 5);
}
/** После отрисовки: сообщение с кнопкой «Скачать копию» (или «Показать», если нашлась резервная копия). */
async function rsBoot() {
  if (!RS.bad && !(RS.fixed && RS.kept)) return;
  await new Promise(r => setTimeout(r, 900));
  if (RS.bad) {
    let snaps = []; try { snaps = await rsSnaps(); } catch (e) { snaps = []; }
    const base = t(RS.kept ? 'rsc.bad' : 'rsc.hold', rsWhy(RS.bad.why, RS.bad.msg)), extra = snaps.length ? ' ' + t('rsc.snap.has', snWhen(snaps[0].t)) : '';
    if (snaps.length) toastAct(base + extra, t('rsc.show'), openRescue, 45000); else toastAct(base, t('rsc.dl'), rsDownload, 45000);
  } else { toastAct(t('rsc.fixed', RS.fixed), t('rsc.dl'), rsDownload, 30000); saveNow(); }          // починенный проект записываем, копия исходного уже лежит отдельно
}
const rsWhy = (why, msg) => t('rsc.why.' + (why || 'json')) + (msg && why === 'normalize' ? ': ' + msg : '');
const rsDay = at => new Date(at).toLocaleString(S && S.lang === 'en' ? 'en-GB' : 'ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
/** Скачивание копии; после него запись в браузер, если она была приостановлена, снова включается. */
async function rsDownload() {
  const raw = rsRaw(); if (!raw) return false;
  const d = new Date(); const name = 'vnmap-unreadable-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.json';
  const ok = await saveFile(name, raw, 'application/json');
  if (ok && UI.holdSave) { UI.holdSave = false; saveNow(); toast(t('rsc.released'), 4000); }
  return ok;
}
function rsDrop() { try { localStorage.removeItem(LS_BAD); localStorage.removeItem(LS_BADM); } catch (e) { /* ничего */ } RS.bad = null; }
/** Открыть резервную копию вместо текущего (демо) проекта. */
async function rsOpenSnap(m) {
  if (UI.holdSave) { toast(t('rsc.snap.wait'), 5000); return false; }                            // старый текст ещё лежит на прежнем месте: сначала его скачать
  const json = await snGet(m.id);
  let np = null; try { np = json ? normalize(JSON.parse(json)) : null; } catch (e) { np = null; }
  if (!np) { toast(t('sn.bad')); return false; }
  if (!(await confirmDlg({ title: t('rsc.snap.q'), text: t('rsc.snap.t', snWhen(m.t)), ok: t('rsc.snap.open') }))) return false;
  setProject(np); fitAll(false);
  toast(t('rsc.snap.done'), 6000);
  return true;
}
/** Окно «Непрочитанный проект»: сведения, «Скачать копию», «Удалить копию». */
function openRescue() {
  const m = openModal({
    cls: 'rsc-m',
    build: mm => {
      const meta = rsMeta(), body = h('div', { class: 'rs-body', id: 'rs-body' });
      let snaps = null;                                                                  // null — ещё ищем
      const load = async () => { try { snaps = await rsSnaps(); } catch (e) { snaps = []; } if (!mm.closed) paint(); };
      const paint = () => {
        const mt = rsMeta(), kids = [];
        if (mt) {
          kids.push(h('div', { class: 'hint', id: 'rs-info' }, t('rsc.info', rsDay(mt.at), stoMB(mt.size || 0), rsWhy(mt.why, mt.msg))), h('div', { class: 'hint' }, t('rsc.keep')));
        } else if (UI.holdSave) kids.push(h('div', { class: 'hint warn', id: 'rs-info' }, t('rsc.hold.info')));
        else kids.push(h('div', { class: 'empty small', id: 'rs-none' }, t('rsc.del.done')));
        if (mt || UI.holdSave) kids.push(h('div', { class: 'row-actions left' },
          h('button', { class: 'btn primary', id: 'rs-dl', type: 'button', onclick: async () => { await rsDownload(); paint(); } }, icon('save', 15), t('rsc.dl')),
          mt ? h('button', { class: 'btn danger', id: 'rs-del', type: 'button', onclick: async () => { if (!(await confirmDlg({ title: t('rsc.del.q'), text: t('rsc.del.t'), ok: t('rsc.del'), danger: true }))) return; rsDrop(); toast(t('rsc.del.done'), 2500); paint(); } }, icon('trash', 15), t('rsc.del')) : null));
        kids.push(h('div', { class: 'rs-snaps', id: 'rs-snaps' }, h('div', { class: 'use-h' }, t('rsc.snap.h')),
          snaps === null ? h('div', { class: 'hint' }, '…')
            : !snaps.length ? h('div', { class: 'hint', id: 'rs-snap-none' }, t('rsc.snap.none'))
              : h('div', null, h('div', { class: 'hint' }, t('rsc.snap.lead')), ...snaps.map(x => h('div', { class: 'rs-snap', 'data-snap': x.id },
                h('span', { class: 'rs-snap-t' }, t('rsc.snap.row', snWhen(x.t), x.pname || '—', x.nodes || 0, x.words || 0)),
                h('button', { class: 'btn sm', type: 'button', 'data-open': x.id, disabled: !!UI.holdSave, onclick: async () => { if (await rsOpenSnap(x)) { mm.close(); } } }, t('rsc.snap.open')))))));
        body.replaceChildren(...kids);
      };
      paint(); load();
      return h('div', { class: 'm-wrap' }, modalHead(t('rsc.title'), mm), body);
    },
  });
  return m;
}
/** Строка «Диагностики». */
function rsDiagRows(row) {
  const m = rsMeta(), out = [];
  if (UI.holdSave) out.push(row('bad', t('rsc.dgn'), t('rsc.dgn.hold')));
  else if (m) out.push(row('warn', t('rsc.dgn'), t('rsc.dgn.v', rsDay(m.at), stoMB(m.size || 0), rsWhy(m.why, m.msg))));
  return out;
}
