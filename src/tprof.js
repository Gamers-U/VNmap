'use strict';
/* ====== Профили тестирования: данные и расчёты (окно — tpedit.js) ======
   Профиль — набор стартовых условий для пробного прохождения: с какого блока начать, какие значения у переменных,
   какие концовки и достижения уже открыты. Лежит в P.tprofiles (синхронизируется как остальные данные проекта).
   Профиль только подставляется во встроенный плеер и в автопрогон, значения самого проекта и итоговая сборка не меняются. */
Object.assign(D, {
  'tp.btn': ['Профили тестирования…', 'Test profiles…'],
  'tp.title': ['Профили тестирования', 'Test profiles'],
  'tp.new': ['Новый профиль', 'New profile'], 'tp.new.name': ['Профиль {0}', 'Profile {0}'], 'tp.untitled': ['Без названия', 'Untitled'],
  'tp.count': [['Профилей: {0}', 'Профилей: {0}', 'Профилей: {0}'], ['Profiles: {0}']],
  'tp.limit': ['Профилей может быть не больше {0}.', 'There can be at most {0} profiles.'],
  'tp.empty': ['Профилей пока нет. Профиль хранит стартовые условия пробного прохождения: блок, значения переменных, открытые концовки. Нажмите «Новый профиль» или «Образцы».', 'There are no profiles yet. A profile keeps the starting conditions of a trial run: the block, variable values, opened endings. Press “New profile” or “Templates”.'],
  'tp.select': ['Выберите профиль слева или создайте новый.', 'Pick a profile on the left or create a new one.'],
  'tp.f.name': ['Название', 'Name'], 'tp.f.desc': ['Заметка', 'Note'], 'tp.ph.desc': ['Для чего этот профиль', 'What this profile is for'],
  'tp.s.start': ['С чего начинать', 'Where to start'], 'tp.start.game': ['С начала игры', 'From the start of the game'], 'tp.start.block': ['С блока', 'From a block'],
  'tp.start.pick': ['Выбрать блок…', 'Pick a block…'], 'tp.start.none': ['Блок не выбран', 'No block chosen'],
  'tp.start.gone': ['Этого блока нет на карте или в игру он не попадает. Запуск пойдёт с начала игры.', 'This block is not on the map or does not go into the game. The run will start from the beginning.'],
  'tp.start.note': ['Игра начнётся с начала блока. Всё, что игра обычно успевает задать в прошлых главах, берётся только из профиля.', 'The game will start at the beginning of the block. Everything the game normally sets in earlier chapters comes only from the profile.'],
  'tp.s.vars': ['Начальные значения переменных', 'Starting variable values'],
  'tp.vars.hint': ['Подставляются в начале запуска поверх обычных значений. В самом проекте ничего не меняется.', 'Applied at the start of a run on top of the usual values. Nothing changes in the project itself.'],
  'tp.vars.none': ['Ничего не задано: все переменные такие, как в проекте.', 'Nothing is set: all variables are as in the project.'],
  'tp.vars.add': ['Добавить переменную', 'Add a variable'], 'tp.vars.custom': ['Своё имя…', 'Another name…'], 'tp.vars.allused': ['Все переменные реестра уже в списке', 'All registry variables are already listed'],
  'tp.var.name': ['Имя переменной', 'Variable name'], 'tp.var.bad': ['Имя: латинские буквы, цифры и «_», не с цифры.', 'Name: Latin letters, digits and “_”, not starting with a digit.'],
  'tp.var.dup': ['Эта переменная уже в списке.', 'This variable is already listed.'], 'tp.var.max': ['Слишком много переменных в профиле (не больше {0}).', 'Too many variables in a profile (at most {0}).'],
  'tp.var.proj': ['в проекте: {0}', 'in the project: {0}'], 'tp.var.free': ['не из реестра', 'not from the registry'], 'tp.var.del': ['Убрать из профиля', 'Remove from the profile'],
  'tp.var.true': ['Да (True)', 'Yes (True)'], 'tp.var.false': ['Нет (False)', 'No (False)'],
  'tp.s.pers': ['Постоянные значения', 'Persistent values'],
  'tp.pers.hint': ['Постоянные переменные (persistent) Ren\'Py помнят между запусками. Здесь они помнятся, пока программа открыта: после запуска значения сохраняются для следующего запуска этого профиля.', 'Persistent variables in Ren\'Py survive between runs. Here they are kept while the app is open: after a run the values are stored for the next run of this profile.'],
  'tp.pers.none': ['Постоянных значений не задано.', 'No persistent values are set.'],
  'tp.s.end': ['Уже открытые концовки', 'Endings already opened'], 'tp.end.empty': ['В проекте пока нет концовок.', 'There are no endings in the project yet.'],
  'tp.end.all': ['Все', 'All'], 'tp.end.none': ['Ни одной', 'None'], 'tp.end.gone': ['нет в проекте', 'not in the project'],
  'tp.s.ach': ['Полученные достижения', 'Achievements already earned'], 'tp.ach.empty': ['Достижений нет (или они выключены в сборке).', 'There are no achievements (or they are switched off in the build).'],
  'tp.s.miss': ['Старт с середины игры', 'Starting mid-story'],
  'tp.miss.h': ['К этому блоку игра обычно уже меняет переменные, а в профиле они не заданы: {0}. Скрипт может пойти не так, как в настоящем прохождении.', 'By this block the game usually has already changed some variables, and they are not set in the profile: {0}. The script may go differently from a real playthrough.'],
  'tp.miss.unreach': ['По карте до этого блока не дойти (стрелки и условия не пускают), поэтому программа не может сказать, какие значения здесь обычно.', 'The map does not lead to this block (arrows and conditions do not let you in), so the app cannot tell what the values usually are here.'],
  'tp.miss.fill': ['Подставить обычные значения', 'Fill in the usual values'], 'tp.miss.filled': ['Подставлено значений: {0}. Остальные неоднозначны, задайте их сами.', 'Values filled in: {0}. The rest are ambiguous, set them yourself.'],
  'tp.miss.none': ['Подставлять нечего: у этих переменных до блока бывают разные значения.', 'Nothing to fill in: these variables have different values before the block.'],
  'tp.miss.ok': ['Переменные, которые игра меняет до этого блока, в профиле заданы или не меняются.', 'The variables the game changes before this block are set in the profile or do not change.'],
  'tp.miss.amb': ['{0} (по-разному: {1})', '{0} (varies: {1})'], 'tp.miss.usual': ['{0} (обычно {1})', '{0} (usually {1})'],
  'tp.run': ['Запустить в плеере', 'Run in the player'], 'tp.auto': ['Автопрогон с профилем', 'Autorun with the profile'],
  'tp.dup': ['Копия', 'Duplicate'], 'tp.del': ['Удалить', 'Delete'], 'tp.del.q': ['Удалить профиль «{0}»?', 'Delete the profile “{0}”?'], 'tp.copy.name': ['{0} (копия)', '{0} (copy)'],
  'tp.code': ['Копировать как команды Ren\'Py', 'Copy as Ren\'Py commands'], 'tp.code.done': ['Команды скопированы. Они не попадают в игру сами: вставьте их туда, куда сочтёте нужным.', 'Commands copied. They never go into the game by themselves: paste them where you decide.'],
  'tp.code.head': ['Профиль «{0}»: только для проверки, в игру не входит', 'Profile “{0}”: for testing only, not part of the game'],
  'tp.file': ['Файл', 'File'], 'tp.exp': ['Экспорт в файл', 'Export to a file'], 'tp.exp.all': ['Экспорт всех профилей', 'Export all profiles'], 'tp.imp': ['Импорт из файла…', 'Import from a file…'],
  'tp.imp.done': ['Импортировано профилей: {0}', 'Profiles imported: {0}'], 'tp.imp.bad': ['Файл «{0}» не похож на профили тестирования.', 'The file “{0}” does not look like test profiles.'],
  'tp.imp.none': ['В файле «{0}» нет подходящих профилей.', 'There are no suitable profiles in “{0}”.'],
  'tp.imp.lost': ['Блок «{0}» из файла в этом проекте не найден: профиль «{1}» начнёт с начала игры.', 'The block “{0}” from the file is not in this project: the profile “{1}” will start from the beginning.'],
  'tp.exp.done': ['Профили сохранены в файл.', 'Profiles saved to a file.'],
  'tp.fromrun': ['Из прохождения в плеере', 'From the run in the player'],
  'tp.fromrun.none': ['Плеер сейчас не открыт. Откройте его, дойдите до нужного места и выберите «Профиль» → «Сохранить состояние как профиль…».', 'The player is not open. Open it, get to the place you need and choose “Profile” → “Save the state as a profile…”.'],
  'tp.tpl': ['Образцы', 'Templates'], 'tp.tpl.first': ['Первое прохождение', 'First playthrough'], 'tp.tpl.first.d': ['Ничего не открыто, всё как в проекте.', 'Nothing opened, everything as in the project.'],
  'tp.tpl.end': ['Все концовки открыты', 'All endings opened'], 'tp.tpl.end.d': ['Для проверки меню и экранов «после всех концовок». Лишние концовки снимите галочкой.', 'To check menus and screens “after all endings”. Untick the endings you do not need.'],
  'tp.tpl.ach': ['Все достижения получены', 'All achievements earned'],
  'tp.tpl.max': ['{0}: наибольшее', '{0}: the highest'], 'tp.tpl.min': ['{0}: наименьшее', '{0}: the lowest'],
  'tp.tpl.max.n': ['{0}: максимум', '{0}: maximum'], 'tp.tpl.min.n': ['{0}: минимум', '{0}: minimum'],
  'tp.tpl.max.d': ['Значение «{0}» = {1}: наибольшее, какое можно набрать по карте.', 'The value of “{0}” = {1}: the highest one the map allows.'],
  'tp.tpl.min.d': ['Значение «{0}» = {1}: наименьшее, какое можно получить по карте.', 'The value of “{0}” = {1}: the lowest one the map allows.'],
  'tp.tpl.on': ['{0}: включён', '{0}: on'], 'tp.tpl.off': ['{0}: выключен', '{0}: off'],
  'tp.tpl.nums': ['Числа', 'Numbers'], 'tp.tpl.flags': ['Флаги (например, «персонаж погиб»)', 'Flags (for example, “a character died”)'],
  'tp.tpl.made': ['Создан профиль «{0}»', 'Profile “{0}” created'],
  'tp.pl.btn': ['Профиль', 'Profile'], 'tp.pl.tip': ['Профиль тестирования: стартовые условия прохождения', 'Test profile: starting conditions of the run'],
  'tp.pl.on': ['Профиль: {0}', 'Profile: {0}'], 'tp.pl.save': ['Сохранить состояние как профиль…', 'Save the state as a profile…'],
  'tp.pl.reset': ['Сбросить к значениям профиля', 'Reset to the profile values'], 'tp.pl.none': ['Обычный запуск, без профиля', 'Normal run, no profile'],
  'tp.pl.open': ['Профили тестирования…', 'Test profiles…'], 'tp.pl.pick': ['Запустить с профилем', 'Run with a profile'],
  'tp.pl.reset.done': ['Профиль «{0}»: значения, концовки и достижения возвращены к исходным.', 'Profile “{0}”: values, endings and achievements are back to the original.'],
  'tp.pl.started': ['Профиль «{0}»: {1}', 'Profile “{0}”: {1}'], 'tp.pl.s.b': ['старт с блока «{0}»', 'starting at the block “{0}”'], 'tp.pl.s.g': ['старт с начала игры', 'starting from the beginning'],
  'tp.pl.warn': ['Профиль «{0}»: не заданы переменные, которые игра обычно меняет до этого блока: {1}.', 'Profile “{0}”: variables the game usually changes before this block are not set: {1}.'],
  'tp.pl.warn.s': ['Не заданы переменные, которые игра обычно меняет до этого блока: {0}.', 'Not set: variables the game usually changes before this block: {0}.'],
  'tp.pl.saved': ['Создан профиль «{0}»: старт с начала текущего блока, значения на входе в него.', 'Profile “{0}” created: it starts at the beginning of the current block with the values it was entered with.'],
  'tp.pl.skipped': ['Не вошло в профиль (не числа, не флаги и не строки): {0}.', 'Not included in the profile (not numbers, flags or strings): {0}.'],
  'tp.pl.noblock': ['Прохождение ещё не дошло до блока, поэтому профиль начнёт с начала игры.', 'The run has not reached a block yet, so the profile will start from the beginning.'],
  'tp.pl.name': ['Название профиля', 'Profile name'],
  'pl.tab.chg': ['Изменения', 'Changes'],
  'tp.chg.hint': ['Что изменилось с начала запуска: сначала итог, ниже по порядку.', 'What has changed since the start of the run: the result first, then in order.'],
  'tp.chg.sum': ['С начала запуска изменилось переменных: {0}', 'Variables changed since the start of the run: {0}'], 'tp.chg.none': ['С начала запуска ничего не менялось.', 'Nothing has changed since the start of the run.'],
  'tp.chg.log': ['По порядку', 'In order'], 'tp.chg.at': ['реплика {0}', 'line {0}'],
  'tp.chg.reset': ['Сбросить к значениям профиля', 'Reset to the profile values'],
  'tp.ar.f': ['Профиль тестирования', 'Test profile'], 'tp.ar.none': ['Без профиля (с начала игры)', 'No profile (from the start)'],
  'tp.ar.used': ['Расчёт с профилем «{0}»: {1}.', 'Calculated with the profile “{0}”: {1}.'], 'tp.ar.mid': ['Блоки до стартового в расчёт не входят.', 'Blocks before the starting one are not counted.'],
  'bld.opt.prof': ['Класть в исходник профили тестирования', 'Include test profiles in the source'], 'bld.opt.prof.h': ['По умолчанию профили в сборку не попадают: это ваши рабочие заметки о тестировании.', 'By default profiles stay out of the build: they are your working notes about testing.'],
  'pal.k.tprof': ['Профили тестирования', 'Test profiles'], 'rv.n.tprof': ['профиль тестирования', 'test profile'], 'rv.g.tprof': ['Профили тестирования', 'Test profiles'],
});

const TP_MAX = 60, TP_VMAX = 200, TP_KMAX = 300;
const TP_RUN = {};                                       // что помнит запуск профиля, пока открыта программа: { концовки, достижения, постоянные значения }
const tpList = () => P.tprofiles || (P.tprofiles = []);
const tpById = id => (id ? tpList().find(x => x.id === id) || null : null);
const tpIdent = n => /^[A-Za-z_]\w*$/.test(String(n));
const tpName = p => (p && String(p.name || '').trim()) || t('tp.untitled');
/** Значение профиля: только флаг, число, строка или None (всё остальное в профиль не кладём). */
const tpCleanVal = v => (v === null || typeof v === 'boolean' || (typeof v === 'number' && isFinite(v)) ? v : typeof v === 'string' ? v.slice(0, 200) : undefined);
const tpFmt = v => (v === true ? 'True' : v === false ? 'False' : v === null || v === undefined ? 'None' : typeof v === 'number' ? String(v) : JSON.stringify(String(v)));

function tpCleanMap(m) {
  const o = {};
  if (!m || typeof m !== 'object' || Array.isArray(m)) return o;
  for (const k of Object.keys(m)) {
    if (Object.keys(o).length >= TP_VMAX) break;
    if (!tpIdent(k)) continue;
    const v = tpCleanVal(m[k]); if (v !== undefined) o[k] = v;
  }
  return o;
}
const tpCleanKeys = a => [...new Set((Array.isArray(a) ? a : []).filter(x => typeof x === 'string' && x && x.length <= 120))].slice(0, TP_KMAX);
function tpClean(x, seen) {
  let id = typeof x.id === 'string' && x.id ? x.id : uid('t');
  while (seen.has(id)) id = uid('t');
  seen.add(id);
  const st = x.start && typeof x.start === 'object' ? x.start : {};
  return { id, name: String(x.name || '').slice(0, 80), desc: String(x.desc || '').slice(0, 600), start: { nid: typeof st.nid === 'string' ? st.nid : '' },
    vars: tpCleanMap(x.vars), pers: tpCleanMap(x.pers), endings: tpCleanKeys(x.endings), ach: tpCleanKeys(x.ach), at: Number.isFinite(+x.at) ? +x.at : Date.now() };
}
/** Приводит P.tprofiles к порядку (вызывается из normalize). */
function tpNormalize(p) {
  const seen = new Set();
  p.tprofiles = (Array.isArray(p.tprofiles) ? p.tprofiles : []).filter(x => x && typeof x === 'object' && !Array.isArray(x)).slice(0, TP_MAX).map(x => tpClean(x, seen));
}

/* ---------- сведения о проекте: блоки, концовки, достижения (по настоящей сборке, один расчёт на версию данных) ---------- */
let TP_INFO = null;
function tpInfo() {
  if (TP_INFO && TP_INFO.ver === DATA_VER) return TP_INFO;
  let R = null;
  try { R = compileProject({ mode: 'split', includeDocs: false, includeSource: false, includeUnreachable: true, skipChecks: true }); } catch (e) { R = null; }
  TP_INFO = { ver: DATA_VER, R, blocks: (R && R.blockLabels) || [], endings: (R && R.endingsData && R.endingsData.list) || [], ach: (R && R.achData && R.achData.list) || [] };
  return TP_INFO;
}
/** С какой метки начинать: { label, title, b } | { missing:true } (блока нет) | null (с начала игры). */
function tpStartOf(blocks, p) {
  if (!p || !p.start || !p.start.nid) return null;
  const b = (blocks || []).find(x => x.id === p.start.nid);
  return b ? { label: b.label, title: b.title, b } : { missing: true };
}

/* ---------- запуск профиля: что подставить в PlGame ---------- */
const tpSig = p => JSON.stringify([p.pers, p.endings, p.ach]);
/** Состояние запуска профиля. Новое, если профиль изменили или просили «сбросить». */
function tpStore(p, fresh) {
  const key = (P.uid || P.name || 'p') + '/' + p.id, sig = tpSig(p);
  let s = TP_RUN[key];
  if (!s || fresh || s.sig !== sig) s = TP_RUN[key] = { sig, endings: new Set(p.endings), ach: new Set(p.ach), pers: Object.assign({}, p.pers) };
  return s;
}
const tpGameOpts = (p, store) => ({ persist: store.endings, achPersist: store.ach, initVars: p.vars, persistVars: store.pers });
/** «Сбросить к значениям профиля»: концовки, достижения и постоянные значения (в самой игре и в запомненном состоянии). */
function tpResetRun(p, g, store) {
  store.endings.clear(); p.endings.forEach(k => store.endings.add(k));
  store.ach.clear(); p.ach.forEach(k => store.ach.add(k));
  store.pers = Object.assign({}, p.pers);
  if (!g) return;
  for (const k of Object.keys(g.persistent)) if (k !== 'endings' && k !== 'vn_ach') delete g.persistent[k];
  Object.assign(g.persistent, plClone(p.pers));
}
/** После запуска: постоянные значения игры запоминаются для следующего запуска этого профиля. */
function tpKeep(p, g, store) {
  if (!p || !g || !store) return;
  const o = {};
  for (const k of Object.keys(g.persistent)) { if (k === 'endings' || k === 'vn_ach') continue; const v = tpCleanVal(g.persistent[k]); if (v !== undefined) o[k] = v; }
  store.pers = o;
}

/* ---------- старт с середины: чего профилю не хватает ---------- */
/** Одно значение, если по карте оно всегда одно; иначе undefined. */
function tpSingle(d) {
  if (!d) return undefined;
  if (d.k === 'f') return d.t && d.f ? undefined : !!d.t;
  if (d.k === 'n') return d.lo === d.hi && isFinite(d.lo) ? d.lo : undefined;
  if (d.vals && d.vals.size === 1) { const x = [...d.vals][0]; return x === 'None' ? null : x; }
  return undefined;
}
/** { rows:[{v, d, single}], unreach:bool }: переменные, которые к блоку старта обычно уже другие, а профиль их не задаёт. */
function tpMissing(p) {
  const res = { rows: [], unreach: false };
  if (!p || !p.start || !p.start.nid || !nodeById(p.start.nid)) return res;
  let S; try { S = anStates(); } catch (e) { return res; }
  const en = S.entry.get(p.start.nid);
  if (!en) { res.unreach = true; return res; }
  for (const v of S.tracked) {
    if (Object.prototype.hasOwnProperty.call(p.vars, v.name)) continue;
    const d = en[v.name]; if (!d) continue;
    if (anEqD(d, anInit(v))) continue;
    res.rows.push({ v, d, single: tpSingle(d) });
  }
  return res;
}
const tpMissText = rows => rows.map(r => r.single !== undefined ? t('tp.miss.usual', r.v.name, tpFmt(r.single)) : t('tp.miss.amb', r.v.name, anFmtD(r.d))).join('; ');
/** Подставляет обычные значения (только те, что по карте однозначны). Возвращает число подставленных. */
function tpFillUsual(p) {
  let n = 0;
  for (const r of tpMissing(p).rows) if (r.single !== undefined && Object.keys(p.vars).length < TP_VMAX) { p.vars[r.v.name] = r.single; n++; }
  if (n) { p.at = Date.now(); commit(true); }
  return n;
}

/* ---------- создание, копия, удаление ---------- */
function tpAdd(o) {
  if (tpList().length >= TP_MAX) { toast(t('tp.limit', TP_MAX)); return null; }
  const p = tpClean(Object.assign({ name: '' }, o || {}), new Set(tpList().map(x => x.id)));
  if (!p.name) p.name = t('tp.new.name', tpList().length + 1);
  p.at = Date.now(); tpList().push(p); commit(true);
  return p;
}
function tpDup(p) {
  const c = tpAdd(Object.assign(JSON.parse(JSON.stringify(p)), { id: '', name: t('tp.copy.name', tpName(p)) }));
  return c;
}
function tpRemove(id) {
  const i = tpList().findIndex(x => x.id === id); if (i < 0) return;
  tpList().splice(i, 1); commit(true);
  if (typeof arCfg === 'function' && arCfg().prof === id) { arCfg().prof = ''; saveSettings(); }
}

/* ---------- образцы ---------- */
/** Диапазон числа по всей карте: { lo, hi } или null, если он не ограничен. */
function tpRange(v) {
  let S; try { S = anStates(); } catch (e) { return null; }
  let lo = Infinity, hi = -Infinity;
  for (const en of S.entry.values()) { const d = en[v.name]; if (d && d.k === 'n') { lo = Math.min(lo, d.lo); hi = Math.max(hi, d.hi); } }
  return lo === Infinity ? null : { lo, hi };
}
function tpTemplates() {
  const I = tpInfo(), out = [];
  out.push({ id: 'first', name: t('tp.tpl.first'), desc: t('tp.tpl.first.d'), make: () => ({}) });
  if (I.endings.length) out.push({ id: 'ends', name: t('tp.tpl.end'), desc: t('tp.tpl.end.d'), make: () => ({ endings: I.endings.map(e => e.key) }) });
  if (I.ach.length) out.push({ id: 'ach', name: t('tp.tpl.ach'), make: () => ({ ach: I.ach.map(a => a.key) }) });
  const nums = [], flags = [];
  for (const v of P.vars.filter(x => tpIdent(x.name) && ['number', 'flag'].includes(x.type))) {
    if (v.type === 'number') {
      const r = tpRange(v);
      if (r && isFinite(r.hi) && r.hi !== r.lo) nums.push({ id: 'max:' + v.id, name: t('tp.tpl.max.n', v.name), desc: t('tp.tpl.max.d', v.name, r.hi), make: () => ({ name: t('tp.tpl.max', v.name), vars: v.persist ? {} : { [v.name]: r.hi }, pers: v.persist ? { [v.name]: r.hi } : {} }) });
      if (r && isFinite(r.lo) && r.hi !== r.lo) nums.push({ id: 'min:' + v.id, name: t('tp.tpl.min.n', v.name), desc: t('tp.tpl.min.d', v.name, r.lo), make: () => ({ name: t('tp.tpl.min', v.name), vars: v.persist ? {} : { [v.name]: r.lo }, pers: v.persist ? { [v.name]: r.lo } : {} }) });
    } else {
      flags.push({ id: 'on:' + v.id, name: t('tp.tpl.on', v.name), make: () => ({ name: t('tp.tpl.on', v.name), vars: v.persist ? {} : { [v.name]: true }, pers: v.persist ? { [v.name]: true } : {} }) });
      flags.push({ id: 'off:' + v.id, name: t('tp.tpl.off', v.name), make: () => ({ name: t('tp.tpl.off', v.name), vars: v.persist ? {} : { [v.name]: false }, pers: v.persist ? { [v.name]: false } : {} }) });
    }
  }
  return { base: out, nums: nums.slice(0, 40), flags: flags.slice(0, 40) };
}

/* ---------- файл и команды ---------- */
function tpExportObj(list) { return { format: 'vnmap-tprofiles', v: 1, project: P.name || '', profiles: list.map(p => Object.assign(JSON.parse(JSON.stringify(p)), { startTitle: (nodeById(p.start.nid) || {}).title || '' })) }; }
async function tpExport(list, name) {
  if (!list.length) return false;
  const ok = await saveFile(((name || P.name || 'novel').replace(/[\\/:*?"<>|]+/g, '_')) + '.vnprofiles.json', JSON.stringify(tpExportObj(list), null, 1), 'application/json');
  if (ok !== false) toast(t('tp.exp.done'));
  return ok;
}
function tpParse(text) {
  let j; try { j = JSON.parse(text); } catch (e) { return null; }
  const arr = Array.isArray(j) ? j : j && j.format === 'vnmap-tprofiles' && Array.isArray(j.profiles) ? j.profiles : j && j.format === 'vnmap-tprofile' ? [j] : null;
  return arr ? arr.filter(x => x && typeof x === 'object' && !Array.isArray(x)) : null;
}
/** Добавляет профили из файлов (всегда новыми, чужие и свои с тем же номером не затираются). Возвращает число добавленных. */
async function tpImport(files) {
  let add = 0;
  for (const f of files) {
    const arr = tpParse(await f.text());
    if (!arr) { toast(t('tp.imp.bad', f.name), 4500); continue; }
    if (!arr.length) { toast(t('tp.imp.none', f.name), 4500); continue; }
    const blocks = tpInfo().blocks;
    for (const x of arr) {
      if (tpList().length >= TP_MAX) { toast(t('tp.limit', TP_MAX)); break; }
      const p = tpAdd(Object.assign({}, x, { id: '' }));
      if (!p) break;
      add++;
      if (p.start.nid && !blocks.some(b => b.id === p.start.nid)) {          // другой проект: ищем блок с тем же названием
        const same = x.startTitle ? blocks.filter(b => b.title === x.startTitle) : [];
        if (same.length === 1) p.start.nid = same[0].id; else { toast(t('tp.imp.lost', x.startTitle || '?', tpName(p)), 5200); p.start.nid = ''; }
        commit(true);
      }
    }
  }
  if (add) toast(t('tp.imp.done', add));
  return add;
}
/** Строки, которые повторяют профиль в настоящем Ren'Py. В игру не попадают, автор вставляет их сам. */
function tpCommands(p) {
  const L = ['# ' + t('tp.code.head', tpName(p))];
  for (const k of Object.keys(p.vars)) L.push('$ ' + k + ' = ' + tpFmt(p.vars[k]));
  for (const k of Object.keys(p.pers)) L.push('$ persistent.' + k + ' = ' + tpFmt(p.pers[k]));
  for (const k of p.endings) L.push('$ persistent.endings.add(' + JSON.stringify(k) + ')');
  for (const k of p.ach) L.push('$ persistent.vn_ach.add(' + JSON.stringify(k) + ')');
  const s = tpStartOf(tpInfo().blocks, p);
  if (s && s.label) L.push('jump ' + s.label);
  return L.join('\n') + '\n';
}

/* ---------- встроенный плеер ---------- */
const tpScalars = o => { const r = {}; for (const k of Object.keys(o || {})) { if (k[0] === '_') continue; const v = tpCleanVal(o[k]); if (v !== undefined) r[k] = v; } return r; };
/** Начало запуска: запоминаем исходные значения (для «Изменений»). */
function tpRunBegin(st) { st.vlog = []; st.startVars = tpScalars(st.g.vars); st.lastVars = Object.assign({}, st.startVars); }
/** После каждого события: что изменилось по сравнению с прошлым. При откате «Назад» журнал не пополняется. */
function tpTrack(st, silent) {
  if (!st.g || !st.lastVars) return;
  const now = tpScalars(st.g.vars), prev = st.lastVars;
  if (!silent) {
    const names = new Set([...Object.keys(prev), ...Object.keys(now)]);
    for (const k of names) {
      if (Object.prototype.hasOwnProperty.call(prev, k) && Object.prototype.hasOwnProperty.call(now, k) && prev[k] === now[k]) continue;
      if (!Object.prototype.hasOwnProperty.call(prev, k) && !Object.prototype.hasOwnProperty.call(now, k)) continue;
      if (st.vlog.length >= 400) st.vlog.shift();
      const hit = st.byLabel && st.g.curLabel ? st.byLabel.get(st.g.curLabel) : null;
      st.vlog.push({ k, a: prev[k], b: now[k], has: Object.prototype.hasOwnProperty.call(prev, k), where: hit ? hit.b.title : '', n: st.read });
    }
  }
  st.lastVars = now;
}
/** Профиль из текущего прохождения: старт с начала блока, где сейчас игрок, значения на входе в него. Только то, что отличается от значений проекта. */
function tpFromRun(st) {
  const g = st && st.g; if (!g) return null;
  const ent = st.entry || null;
  const base = new PlGame(st.prog, { endings: st.R.endingsData }).vars;
  const src = ent ? ent.vars : g.vars, vars = {}, skipped = [];
  for (const k of Object.keys(src)) {
    if (k[0] === '_') continue;
    const v = tpCleanVal(src[k]);
    if (v === undefined) { skipped.push(k); continue; }
    if (!Object.prototype.hasOwnProperty.call(base, k) || !plSame(base[k], v)) vars[k] = v;
  }
  const pers = {};
  for (const k of Object.keys(g.persistent)) { if (k === 'endings' || k === 'vn_ach') continue; const v = tpCleanVal(g.persistent[k]); if (v !== undefined) pers[k] = v; }
  return { start: { nid: ent ? ent.nid : '' }, vars, pers, endings: [...st.persist], ach: [...st.achSet], skipped };
}
