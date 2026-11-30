'use strict';
/* ====== Интерактивные сцены (1.7.30): области на картинке, по которым игрок щёлкает мышью ======
   P.hscenes = [{ id (j_…), name, desc, bg (id ассета-фона или ''), ar ('16:9'…), keep (помнить состояние между входами),
     end { mode: req (все обязательные пройдены) | cond (выполнено условие) | manual (только действием «Завершить»), cond },
     objs: [{ id, name, shape (rect|circle|poly), pts [[x,y]…] в долях 0…1 (rect: два угла; circle: центр и точка на окружности; poly: вершины),
       img (id ассета-картинки или ''), vis (none|hover|always), snd (id звука при наведении), cond (условие доступности, Python),
       start (shown|hidden), limit (0 = без предела), req (обязательный), acts [действия при первом нажатии], again [действия при повторных; пусто = те же], }], at }]
   Действие: { t: say|sound|set|bg|img|show|hide|jump|call|code|end, who, text, asset, name, op, val, obj, file, code }.
   Координаты в долях экрана: при смене разрешения игры области масштабируются сами. Сборка кладёт сцены в game/hotspots.rpy,
   только если они есть; глава вызывает сцену строкой `call hs_<имя>`. */

Object.assign(D, {
  'hs.btn': ['Интерактивные сцены…', 'Interactive scenes…'], 'hs.title': ['Интерактивные сцены', 'Interactive scenes'],
  'hs.new': ['Новая сцена', 'New scene'], 'hs.dup': ['Дублировать', 'Duplicate'], 'hs.del': ['Удалить', 'Delete'], 'hs.untitled': ['Сцена без названия', 'Untitled scene'],
  'hs.test': ['Проверить сцену', 'Test the scene'], 'hs.code': ['Код Ren\'Py', 'Ren\'Py code'], 'hs.call': ['Вызов для главы', 'Call for a chapter'],
  'hs.call.copied': ['Строка `{0}` скопирована: вставьте её в главу там, где сцена должна начаться.', 'The line `{0}` is copied: paste it into a chapter where the scene should start.'],
  'hs.count': ['Областей: {0}', 'Areas: {0}'], 'hs.empty': ['Сцен пока нет. Нажмите «Новая сцена»: выберите картинку и обведите на ней двери, зеркало, картину.', 'No scenes yet. Press “New scene”, choose a picture and outline the doors, the mirror, the painting.'],
  'hs.nosel': ['Выберите область на картинке или в списке, чтобы настроить её.', 'Select an area on the picture or in the list to set it up.'],
  'hs.tool.sel': ['Выбор и правка', 'Select and edit'], 'hs.tool.rect': ['Прямоугольник', 'Rectangle'], 'hs.tool.circle': ['Круг', 'Circle'], 'hs.tool.poly': ['Многоугольник', 'Polygon'],
  'hs.tool.h': ['Прямоугольник и круг рисуются протяжкой, многоугольник щелчками; закройте его двойным щелчком или Enter, Esc отменяет.', 'Draw a rectangle or circle by dragging, a polygon by clicking; close it with a double click or Enter, Esc cancels.'],
  'hs.bg': ['Фон', 'Background'], 'hs.bg.none': ['Фон не выбран', 'No background'], 'hs.bg.pick': ['Выбрать из реестра', 'Pick from the registry'], 'hs.bg.up': ['Загрузить картинку…', 'Upload a picture…'], 'hs.bg.clear': ['Убрать фон', 'Remove the background'],
  'hs.bg.h': ['Без фона сцена рисуется поверх картинки, которая уже показана в главе.', 'Without a background the scene is drawn over the picture already shown in the chapter.'],
  'hs.s.h': ['Сцена', 'Scene'], 'hs.s.name': ['Название', 'Name'], 'hs.s.desc': ['Заметка', 'Note'], 'hs.s.ar': ['Формат экрана игры', 'Game screen ratio'],
  'hs.s.ar.h': ['Нужен, чтобы круг оставался кругом. Область при любом разрешении занимает ту же долю экрана.', 'Keeps a circle round. An area takes the same share of the screen at any resolution.'],
  'hs.s.end': ['Когда сцена заканчивается', 'When the scene ends'], 'hs.end.req': ['Все обязательные пройдены', 'All required done'], 'hs.end.cond': ['Условие выполнено', 'Condition met'], 'hs.end.manual': ['Только действием', 'Only by an action'],
  'hs.end.req.h': ['Сцена закончится сама, когда игрок откроет все области, отмеченные «Обязательная».', 'The scene ends by itself once the player has used every area marked “Required”.'],
  'hs.end.cond.h': ['Условие проверяется после каждого нажатия.', 'The condition is checked after every click.'], 'hs.end.manual.h': ['Сцена ждёт действия «Завершить сцену» или перехода.', 'The scene waits for the “End the scene” action or a jump.'],
  'hs.s.keep': ['Помнить, что уже нажато, при повторном входе', 'Remember what was already used when the scene is entered again'],
  'hs.objs': ['Области', 'Areas'], 'hs.o.new': ['Область', 'Area'], 'hs.o.dup': ['Копия', 'Duplicate'], 'hs.o.del': ['Удалить область', 'Delete area'],
  'hs.o.name': ['Название', 'Name'], 'hs.o.shape': ['Форма', 'Shape'], 'hs.o.img': ['Картинка объекта', 'Object picture'], 'hs.o.img.none': ['Без картинки', 'No picture'],
  'hs.o.img.h': ['Отдельная картинка (дверь, предмет) рисуется в рамке области. Саму область можно оставить невидимой.', 'A separate picture (a door, an item) is drawn inside the area frame. The area itself can stay invisible.'],
  'hs.o.vis': ['Подсветка', 'Highlight'], 'hs.vis.none': ['Нет', 'None'], 'hs.vis.hover': ['При наведении', 'On hover'], 'hs.vis.always': ['Всегда', 'Always'],
  'hs.o.snd': ['Звук при наведении', 'Hover sound'], 'hs.o.snd.none': ['Без звука', 'No sound'],
  'hs.o.cond': ['Доступна, если', 'Available if'], 'hs.o.cond.ph': ['love >= 3 and not door_open', 'love >= 3 and not door_open'], 'hs.o.cond.h': ['Пусто: область доступна всегда. Условие можно собрать кнопкой.', 'Empty: always available. You can build the condition with the button.'],
  'hs.o.start': ['В начале сцены', 'At the start'], 'hs.start.shown': ['Показана', 'Shown'], 'hs.start.hidden': ['Скрыта', 'Hidden'],
  'hs.o.limit': ['Сколько раз можно нажать', 'How many clicks'], 'hs.o.limit.h': ['0 значит без предела. Когда предел исчерпан, область исчезает.', '0 means no limit. When the limit is used up the area disappears.'],
  'hs.o.req': ['Обязательная', 'Required'], 'hs.o.req.h': ['Нужно нажать хотя бы раз, чтобы сцена закончилась сама.', 'Must be clicked at least once for the scene to end by itself.'],
  'hs.o.again': ['При повторном нажатии результат другой', 'A repeated click gives a different result'],
  'hs.a.first': ['Что происходит при нажатии', 'What happens on click'], 'hs.a.again': ['Что происходит при повторном нажатии', 'What happens on a repeated click'],
  'hs.a.add': ['Добавить действие', 'Add an action'], 'hs.a.none': ['Действий нет: нажатие ничего не делает.', 'No actions: the click does nothing.'],
  'hs.a.up': ['Выше', 'Move up'], 'hs.a.del': ['Убрать действие', 'Remove the action'],
  'hs.a.say': ['Показать текст', 'Show text'], 'hs.a.sound': ['Проиграть звук', 'Play a sound'], 'hs.a.set': ['Изменить переменную', 'Change a variable'], 'hs.a.bg': ['Сменить фон', 'Change the background'],
  'hs.a.img': ['Сменить картинку области', 'Change an area picture'], 'hs.a.show': ['Показать область', 'Show an area'], 'hs.a.hide': ['Скрыть область', 'Hide an area'],
  'hs.a.jump': ['Перейти в главу', 'Jump to a chapter'], 'hs.a.call': ['Вызвать главу и вернуться', 'Call a chapter and return'], 'hs.a.code': ['Свой код Ren\'Py', 'Custom Ren\'Py code'], 'hs.a.end': ['Завершить сцену', 'End the scene'],
  'hs.a.who': ['Кто говорит', 'Speaker'], 'hs.a.who.n': ['Рассказчик', 'Narrator'], 'hs.a.text': ['Текст', 'Text'], 'hs.a.pickfile': ['Выбрать главу', 'Choose a chapter'], 'hs.a.picksnd': ['Выбрать звук', 'Choose a sound'],
  'hs.a.pickbg': ['Выбрать фон', 'Choose a background'], 'hs.a.pickimg': ['Выбрать картинку', 'Choose a picture'], 'hs.a.pickobj': ['Выбрать область', 'Choose an area'], 'hs.a.novar': ['Переменных ещё нет: заведите их в «Переменных».', 'There are no variables yet: create them in “Variables”.'],
  'hs.img.bg': ['Из фонов', 'From backgrounds'], 'hs.img.sp': ['Из спрайтов', 'From sprites'],
  'hs.p.add': ['Добавить точку', 'Add a point'], 'hs.p.del': ['Убрать точку', 'Remove a point'],
  'hs.del.q': ['Удалить сцену?', 'Delete the scene?'], 'hs.del.t': ['Сцена «{0}» и все её области будут удалены. Отменить можно кнопкой «Отменить».', 'The scene “{0}” and all its areas will be deleted. You can undo it.'],
  'hs.limit': ['Предел: не больше {0} сцен.', 'Limit: at most {0} scenes.'], 'hs.limit.o': ['Предел: не больше {0} областей в сцене.', 'Limit: at most {0} areas per scene.'],
  'hs.up.bad': ['Не удалось прочитать картинку.', 'Could not read the picture.'],
  'hs.code.h': ['Код Ren\'Py сцены', 'Ren\'Py code of the scene'], 'hs.code.copy': ['Копировать', 'Copy'], 'hs.code.copied': ['Код скопирован', 'Code copied'],
  'hs.code.note': ['Так сцена попадёт в `game/hotspots.rpy` при сборке. Файл появляется, только если сцены есть.', 'This is how the scene goes into `game/hotspots.rpy` on build. The file only appears when scenes exist.'],
  'hs.q': ['Интерактивная сцена', 'Interactive scene'], 'hs.q.none': ['Интерактивных сцен ещё нет. Создайте сцену в окне «Интерактивные сцены».', 'There are no interactive scenes yet. Create one in the “Interactive scenes” window.'], 'hs.q.open': ['Открыть окно сцен', 'Open the scenes window'],
  'hs.p.title': ['Проверка сцены', 'Scene test'], 'hs.p.reset': ['Сначала', 'Restart'], 'hs.p.close': ['Закрыть', 'Close'], 'hs.p.vars': ['Переменные в проверке', 'Variables in the test'],
  'hs.p.hint': ['Нажимайте на области как игрок. Звуки и переходы показываются подписью; настоящие главы не запускаются, а пользовательский код не выполняется.', 'Click the areas like a player. Sounds and jumps are shown as captions; real chapters do not run and custom code is not executed.'],
  'hs.p.log': ['Что произошло', 'What happened'], 'hs.p.click': ['Нажата «{0}» ({1}-й раз)', '“{0}” clicked (time {1})'], 'hs.p.sound': ['Звук: {0}', 'Sound: {0}'], 'hs.p.set': ['{0} = {1}', '{0} = {1}'],
  'hs.p.bg': ['Фон сменён: {0}', 'Background changed: {0}'], 'hs.p.img': ['Картинка области «{0}»: {1}', 'Picture of “{0}”: {1}'], 'hs.p.show': ['Показана область «{0}»', 'Area “{0}” shown'], 'hs.p.hide': ['Скрыта область «{0}»', 'Area “{0}” hidden'],
  'hs.p.jump': ['Переход в «{0}»: сцена закончена', 'Jump to “{0}”: the scene is over'], 'hs.p.callf': ['Вызов «{0}» и возврат', 'Call “{0}” and return'], 'hs.p.code': ['Свой код (в проверке не выполняется): {0}', 'Custom code (not run in the test): {0}'],
  'hs.p.end': ['Сцена завершена действием', 'The scene ended by an action'], 'hs.p.auto.req': ['Сцена завершена: все обязательные области пройдены', 'Scene over: all required areas done'], 'hs.p.auto.cond': ['Сцена завершена: условие выполнено', 'Scene over: the condition is met'],
  'hs.p.done': ['Сцена закончена', 'The scene is over'], 'hs.p.cond.bad': ['Условие «{0}» не удалось вычислить: {1}', 'The condition “{0}” could not be evaluated: {1}'], 'hs.p.none': ['—', '—'],
  'cmp.f.hotspots': ['Интерактивные сцены', 'Interactive scenes'], 'cmp.hs.hint': ['Сцены собраны в окне «Интерактивные сцены». В главе их вызывает строка call hs_<имя>.', 'The scenes are built in the “Interactive scenes” window. A chapter starts one with the line call hs_<name>.'],
  'cmp.hs.nobg': ['Сцена «{0}»: фон не выбран, она будет нарисована поверх текущей картинки.', 'Scene “{0}”: no background, it will be drawn over the current picture.'],
  'cmp.hs.nobgfile': ['Сцена «{0}»: у фона «{1}» нет загруженного файла.', 'Scene “{0}”: the background “{1}” has no uploaded file.'],
  'cmp.hs.noobj': ['Сцена «{0}»: нет ни одной области.', 'Scene “{0}”: there are no areas.'], 'cmp.hs.noact': ['Сцена «{0}», область «{1}»: нажатие ничего не делает.', 'Scene “{0}”, area “{1}”: a click does nothing.'],
  'cmp.hs.nofile': ['Сцена «{0}», область «{1}»: не выбрана глава для перехода.', 'Scene “{0}”, area “{1}”: no chapter chosen for the jump.'], 'cmp.hs.nosnd': ['Сцена «{0}»: у звука «{1}» нет загруженного файла.', 'Scene “{0}”: the sound “{1}” has no uploaded file.'],
  'cmp.hs.noreq': ['Сцена «{0}»: окончание по обязательным областям, но обязательных нет, сцена не закончится сама.', 'Scene “{0}”: it ends on required areas, but there are none, so it will not end by itself.'],
  'cmp.hs.nocond': ['Сцена «{0}»: окончание по условию, но условие пустое.', 'Scene “{0}”: it ends on a condition, but the condition is empty.'],
  'cmp.hs.badcond': ['Сцена «{0}», область «{1}»: в условии не закрыта скобка или кавычка.', 'Scene “{0}”, area “{1}”: a bracket or quote is not closed in the condition.'],
  'cmp.hs.noset': ['Сцена «{0}», область «{1}»: не выбрана переменная для изменения.', 'Scene “{0}”, area “{1}”: no variable chosen to change.'],
  'cmp.hs.noimg': ['Сцена «{0}», область «{1}»: у картинки «{2}» нет загруженного файла.', 'Scene “{0}”, area “{1}”: the picture “{2}” has no uploaded file.'],
  'cmp.hs.lbl': ['Метка «{0}» из интерактивной сцены уже есть в вашем коде: переименуйте сцену.', 'The label “{0}” of an interactive scene is already in your code: rename the scene.'],
  'pal.k.hscene': ['Интерактивные сцены', 'Interactive scenes'], 'rv.n.hscene': ['интерактивная сцена', 'interactive scene'], 'rv.g.hscene': ['Интерактивные сцены', 'Interactive scenes'],
  'hs.pl.skip': ['Интерактивная сцена «{0}» в плеере пропущена: проверьте её в окне «Интерактивные сцены».', 'The interactive scene “{0}” is skipped in the player: test it in the “Interactive scenes” window.'],
});

const HS_MAX = 40, HS_MAX_OBJ = 60, HS_MAX_ACT = 12, HS_MAX_PTS = 64;
const HS_RATIOS = { '16:9': 16 / 9, '16:10': 1.6, '4:3': 4 / 3, '21:9': 21 / 9, '1:1': 1 };
const HS_ACT_TYPES = ['say', 'sound', 'set', 'bg', 'img', 'show', 'hide', 'jump', 'call', 'code', 'end'];
const HS_SHAPES = ['rect', 'circle', 'poly'];
const HS_HOVER_COLOR = [255, 211, 77];

const hsList = () => P.hscenes || (P.hscenes = []);
const hsById = id => hsList().find(s => s.id === id) || null;
const hsObj = (s, id) => ((s && s.objs) || []).find(o => o.id === id) || null;
const hsAr = s => HS_RATIOS[s && s.ar] || HS_RATIOS['16:9'];
const hsNum = n => { const x = Math.round(Number(n) * 10000) / 10000; return String(x); };
const hsFloat = n => { const s = hsNum(n); return /[.e]/.test(s) ? s : s + '.0'; };

/* ---------- нормализация (вызывается из model.js) ---------- */
const hsClamp = v => { const n = Number(v); return isFinite(n) ? Math.round(Math.min(1, Math.max(0, n)) * 10000) / 10000 : 0; };
function hsFixPts(shape, pts) {
  let a = (Array.isArray(pts) ? pts : []).filter(p => Array.isArray(p) && p.length >= 2).map(p => [hsClamp(p[0]), hsClamp(p[1])]).slice(0, 64);
  if (shape === 'poly') return a.length >= 3 ? a : [[0.4, 0.4], [0.6, 0.4], [0.5, 0.6]];
  if (a.length < 2) a = [[0.4, 0.4], [0.6, 0.6]];
  a = a.slice(0, 2);
  if (shape === 'rect') a = [[Math.min(a[0][0], a[1][0]), Math.min(a[0][1], a[1][1])], [Math.max(a[0][0], a[1][0]), Math.max(a[0][1], a[1][1])]];
  return a;
}
function hsCleanAct(a, okObj, okAsset) {
  if (!a || typeof a !== 'object') return null;
  const tp = ['say', 'sound', 'set', 'bg', 'img', 'show', 'hide', 'jump', 'call', 'code', 'end'].includes(a.t) ? a.t : '';
  if (!tp) return null;
  const s = (v, n) => String(v == null ? '' : v).slice(0, n);
  return { t: tp, who: s(a.who, 80), text: s(a.text, 2000), asset: typeof a.asset === 'string' && okAsset.has(a.asset) ? a.asset : '', name: s(a.name, 80), op: ['set', 'add', 'sub'].includes(a.op) ? a.op : 'set', val: s(a.val, 200),
    obj: typeof a.obj === 'string' && okObj.has(a.obj) ? a.obj : '', file: s(a.file, 80), code: s(a.code, 4000) };
}
function hsNormalize(p) {
  const seen = new Set(), seenO = new Set(), ratios = ['16:9', '16:10', '4:3', '21:9', '1:1'], okAsset = new Set((p.assets || []).map(a => a.id));
  p.hscenes = (Array.isArray(p.hscenes) ? p.hscenes : []).filter(s => s && typeof s === 'object').slice(0, 40);
  for (const s of p.hscenes) {
    s.id = typeof s.id === 'string' && s.id && !seen.has(s.id) ? s.id : uid('j'); seen.add(s.id);
    s.name = String(s.name == null ? '' : s.name).slice(0, 80); s.desc = String(s.desc || '').slice(0, 2000);
    s.bg = typeof s.bg === 'string' && okAsset.has(s.bg) ? s.bg : ''; s.ar = ratios.includes(s.ar) ? s.ar : '16:9'; s.keep = s.keep !== false;
    const e = s.end && typeof s.end === 'object' ? s.end : {};
    s.end = { mode: ['req', 'cond', 'manual'].includes(e.mode) ? e.mode : 'manual', cond: String(e.cond || '').slice(0, 1000) };
    s.objs = (Array.isArray(s.objs) ? s.objs : []).filter(o => o && typeof o === 'object').slice(0, 60);
    s.at = Number(s.at) || 0;
    for (const o of s.objs) { o.id = typeof o.id === 'string' && o.id && !seenO.has(o.id) ? o.id : uid('jo'); seenO.add(o.id); }
    const okObj = new Set(s.objs.map(o => o.id));
    for (const o of s.objs) {
      o.name = String(o.name == null ? '' : o.name).slice(0, 80);
      o.shape = HS_SHAPES.includes(o.shape) ? o.shape : 'rect'; o.pts = hsFixPts(o.shape, o.pts);
      o.img = typeof o.img === 'string' && okAsset.has(o.img) ? o.img : ''; o.snd = typeof o.snd === 'string' && okAsset.has(o.snd) ? o.snd : '';
      o.vis = ['none', 'hover', 'always'].includes(o.vis) ? o.vis : 'hover'; o.cond = String(o.cond || '').slice(0, 1000);
      o.start = o.start === 'hidden' ? 'hidden' : 'shown'; o.limit = Math.min(Math.max(Math.trunc(Number(o.limit)) || 0, 0), 999); o.req = o.req === true;
      for (const k of ['acts', 'again']) o[k] = (Array.isArray(o[k]) ? o[k] : []).map(a => hsCleanAct(a, okObj, okAsset)).filter(Boolean).slice(0, 12);
    }
  }
  return p;
}

/* ---------- создание и правка ---------- */
const hsNewAct = type => ({ t: type, who: '', text: '', asset: '', name: '', op: 'set', val: '', obj: '', file: '', code: '' });
function hsNewScene(name) {
  if (hsList().length >= HS_MAX) { toast(t('hs.limit', HS_MAX)); return null; }
  const s = { id: uid('j'), name: name || '', desc: '', bg: '', ar: '16:9', keep: true, end: { mode: 'manual', cond: '' }, objs: [], at: Date.now() };
  hsList().push(s); commit(true);
  return s;
}
function hsNewObj(s, shape, pts) {
  if (s.objs.length >= HS_MAX_OBJ) { toast(t('hs.limit.o', HS_MAX_OBJ)); return null; }
  const o = { id: uid('jo'), name: t('hs.o.new') + ' ' + (s.objs.length + 1), shape, pts: hsFixPts(shape, pts), img: '', snd: '', vis: 'hover', cond: '', start: 'shown', limit: 0, req: false, acts: [], again: [] };
  s.objs.push(o); commit(true);
  return o;
}
function hsRemoveScene(s) { P.hscenes = hsList().filter(x => x !== s); commit(true); }
function hsRemoveObj(s, o) {
  s.objs = s.objs.filter(x => x !== o);
  const drop = a => !((a.t === 'show' || a.t === 'hide' || a.t === 'img') && a.obj === o.id);
  for (const x of s.objs) { x.acts = x.acts.filter(drop); x.again = x.again.filter(drop); }
  commit(true);
}
function hsDupScene(s) {
  if (hsList().length >= HS_MAX) { toast(t('hs.limit', HS_MAX)); return null; }
  const c = JSON.parse(JSON.stringify(s)); c.id = uid('j'); c.name = (s.name || t('hs.untitled')) + ' ' + t('hs.o.dup').toLowerCase(); c.at = Date.now();
  const map = new Map(); for (const o of c.objs) { const n = uid('jo'); map.set(o.id, n); o.id = n; }
  for (const o of c.objs) for (const k of ['acts', 'again']) for (const a of o[k]) if (a.obj && map.has(a.obj)) a.obj = map.get(a.obj);
  hsList().push(c); commit(true);
  return c;
}
function hsDupObj(s, o) {
  if (s.objs.length >= HS_MAX_OBJ) { toast(t('hs.limit.o', HS_MAX_OBJ)); return null; }
  const c = JSON.parse(JSON.stringify(o)); c.id = uid('jo'); c.name = (o.name || t('hs.o.new')) + ' ' + t('hs.o.dup').toLowerCase();
  c.pts = c.pts.map(p => [Math.min(1, p[0] + 0.02), Math.min(1, p[1] + 0.02)]);
  s.objs.push(c); commit(true);
  return c;
}

/* ---------- геометрия (доли экрана 0…1, W и H — размеры экрана для круга) ---------- */
function hsRadius(o, W, H) { const c = o.pts[0], e = o.pts[1]; return Math.hypot((e[0] - c[0]) * W, (e[1] - c[1]) * H); }
function hsBox(o, W, H) {
  if (o.shape === 'circle') { const r = hsRadius(o, W, H), c = o.pts[0], rx = r / W, ry = r / H; return { x0: Math.max(0, c[0] - rx), y0: Math.max(0, c[1] - ry), x1: Math.min(1, c[0] + rx), y1: Math.min(1, c[1] + ry) }; }
  const xs = o.pts.map(p => p[0]), ys = o.pts.map(p => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}
function hsHit(o, x, y, W, H) {
  const P = o.pts;
  if (o.shape === 'rect') return x >= P[0][0] && x <= P[1][0] && y >= P[0][1] && y <= P[1][1];
  if (o.shape === 'circle') { const dx = (x - P[0][0]) * W, dy = (y - P[0][1]) * H; return dx * dx + dy * dy <= Math.pow(hsRadius(o, W, H), 2); }
  let res = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const xi = P[i][0], yi = P[i][1], xj = P[j][0], yj = P[j][1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) res = !res;
  }
  return res;
}
/** Уникальные имена объектов для кода Ren'Py. */
function hsKeys(s) {
  const used = new Set(), m = new Map();
  for (const o of s.objs) {
    const base = cmpIdent(slug(o.name), 'obj'); let k = base, i = 2;
    while (used.has(k)) k = base + '_' + i++;
    used.add(k); m.set(o.id, k);
  }
  return m;
}
/** Метки сцен: hs_<имя>, повторы получают _2, _3. Занятые вашим кодом метки обходятся (taken — множество). */
function hsLabels(taken) {
  const used = new Set(taken || []), m = new Map();
  for (const s of hsList()) {
    const base = 'hs_' + cmpIdent(slug(s.name), 'scene'); let k = base, i = 2;
    while (used.has(k)) k = base + '_' + i++;
    used.add(k); m.set(s.id, k);
  }
  return m;
}
const hsLabel = s => hsLabels().get(s.id) || 'hs_scene';
const hsSceneByLabel = name => hsList().find(s => hsLabel(s) === name) || null;

/* ---------- условия и переменные в проверке сцены ---------- */
function hsEvalExpr(src, vars) {
  const warns = [], G = { vars, names: {}, warn: m => warns.push(m) };
  const ast = plParseExpr(String(src)), v = plEval(ast, G);
  if (warns.length) throw new Error(warns[0]);                    // неизвестное имя: в игре это была бы ошибка, а не «ложь»
  return v;
}
function hsInitVars() {
  const v = Object.create(null);
  for (const x of P.vars || []) {
    if (!x.name) continue;
    let val = null;
    try { val = hsEvalExpr(String(x.value || '').trim() || defaultFor(x.type || 'flag'), v); } catch (e) { val = x.type === 'number' ? 0 : x.type === 'flag' ? false : null; }
    v[x.name] = val;
  }
  return v;
}
/** { v: истина ли, err: сообщение или '' }. Пустое условие — истина. */
function hsCond(expr, vars) {
  const src = String(expr || '').replace(/\s*\n\s*/g, ' ').trim();
  if (!src) return { v: true, err: '' };
  try { return { v: plTruthy(hsEvalExpr(src, vars)), err: '' }; } catch (e) { return { v: false, err: String((e && e.message) || e) }; }
}

/* ---------- проверка сцены: движок без экрана (его же рисует окно проверки) ---------- */
function hsSimNew(s, vars) {
  return { scene: s, n: {}, hide: new Set(s.objs.filter(o => o.start === 'hidden').map(o => o.id)), img: {}, bg: s.bg || '', vars: vars || hsInitVars(), done: false, doneWhy: '', log: [] };
}
function hsSimActive(sim, o) {
  if (sim.done || sim.hide.has(o.id)) return false;
  if (o.limit > 0 && (sim.n[o.id] || 0) >= o.limit) return false;
  return hsCond(o.cond, sim.vars).v;
}
function hsApplySet(vars, a) {
  const v = varByName(a.name); if (!v) return false;
  const val = String(a.val == null ? '' : a.val).trim();
  if (v.type === 'flag') vars[a.name] = !/^(false|0|no|нет)$/i.test(val);
  else if (v.type === 'choice') vars[a.name] = val;
  else if (v.type === 'number') { const n = /^-?\d+(\.\d+)?$/.test(val) ? Number(val) : 1, cur = Number(vars[a.name]) || 0; vars[a.name] = a.op === 'add' ? cur + n : a.op === 'sub' ? cur - n : n; }
  else { try { vars[a.name] = hsEvalExpr(val || 'True', vars); } catch (e) { vars[a.name] = val; } }
  return true;
}
function hsSimAct(sim, a, ev) {
  switch (a.t) {
    case 'say': ev.push({ k: 'say', who: a.who, text: a.text }); break;
    case 'sound': ev.push({ k: 'sound', asset: a.asset }); break;
    case 'set': if (hsApplySet(sim.vars, a)) ev.push({ k: 'set', name: a.name, value: sim.vars[a.name] }); break;
    case 'bg': sim.bg = a.asset; ev.push({ k: 'bg', asset: a.asset }); break;
    case 'img': sim.img[a.obj] = a.asset; ev.push({ k: 'img', obj: a.obj, asset: a.asset }); break;
    case 'show': sim.hide.delete(a.obj); ev.push({ k: 'show', obj: a.obj }); break;
    case 'hide': sim.hide.add(a.obj); ev.push({ k: 'hide', obj: a.obj }); break;
    case 'jump': ev.push({ k: 'jump', file: a.file }); sim.done = true; sim.doneWhy = 'jump'; break;
    case 'call': ev.push({ k: 'call', file: a.file }); break;
    case 'code': ev.push({ k: 'code', code: a.code }); break;
    case 'end': ev.push({ k: 'end' }); sim.done = true; sim.doneWhy = 'end'; break;
  }
}
function hsSimCheckEnd(sim, ev) {
  const e = sim.scene.end || {};
  if (e.mode === 'req') {
    const need = sim.scene.objs.filter(o => o.req);
    if (need.length && need.every(o => (sim.n[o.id] || 0) >= 1)) { ev.push({ k: 'auto', why: 'req' }); sim.done = true; sim.doneWhy = 'req'; }
  } else if (e.mode === 'cond' && String(e.cond || '').trim()) {
    if (hsCond(e.cond, sim.vars).v) { ev.push({ k: 'auto', why: 'cond' }); sim.done = true; sim.doneWhy = 'cond'; }
  }
}
/** Нажатие на область: меняет состояние и возвращает список событий для показа. */
function hsSimClick(sim, o) {
  const ev = [{ k: 'click', obj: o.id, n: 0 }];
  if (!hsSimActive(sim, o)) return [];
  const n = sim.n[o.id] = (sim.n[o.id] || 0) + 1; ev[0].n = n;
  const list = n > 1 && o.again && o.again.length ? o.again : o.acts;
  for (const a of list) { if (sim.done) break; hsSimAct(sim, a, ev); }
  if (!sim.done) hsSimCheckEnd(sim, ev);
  return ev;
}

/* ---------- код Ren'Py ---------- */
const HS_CLASS = [
  'init python:', '    import pygame_sdl2 as pygame', '',
  '    class HSArea(renpy.Displayable):', '        """Область на картинке: форма, подсветка, звук при наведении, нажатие возвращает ключ."""',
  '        def __init__(self, key, shape, pts, vis="hover", snd=None, color=(255, 211, 77), **kwargs):',
  '            super(HSArea, self).__init__(**kwargs)', '            self.key = key', '            self.shape = shape', '            self.pts = pts', '            self.vis = vis', '            self.snd = snd', '            self.color = color', '            self.hov = False',
  '            self.w = config.screen_width', '            self.h = config.screen_height', '',
  '        def _px(self):', '            return [(p[0] * self.w, p[1] * self.h) for p in self.pts]', '',
  '        def _inside(self, x, y):', '            pp = self._px()', '            if self.shape == "rect":', '                x0, y0 = pp[0]', '                x1, y1 = pp[1]', '                return min(x0, x1) <= x <= max(x0, x1) and min(y0, y1) <= y <= max(y0, y1)',
  '            if self.shape == "circle":', '                cx, cy = pp[0]', '                ex, ey = pp[1]', '                return (x - cx) ** 2 + (y - cy) ** 2 <= (ex - cx) ** 2 + (ey - cy) ** 2',
  '            res = False', '            j = len(pp) - 1', '            for i in range(len(pp)):', '                xi, yi = pp[i]', '                xj, yj = pp[j]', '                if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:', '                    res = not res', '                j = i', '            return res', '',
  '        def render(self, width, height, st, at):', '            self.w = width', '            self.h = height', '            r = renpy.Render(width, height)', '            if self.vis == "always" or (self.vis == "hover" and self.hov):',
  '                c = r.canvas()', '                fill = tuple(self.color) + (70,)', '                line = tuple(self.color) + (230,)', '                pp = [(int(x), int(y)) for x, y in self._px()]',
  '                if self.shape == "rect":', '                    x0 = min(pp[0][0], pp[1][0])', '                    y0 = min(pp[0][1], pp[1][1])', '                    rc = (x0, y0, max(1, abs(pp[1][0] - pp[0][0])), max(1, abs(pp[1][1] - pp[0][1])))', '                    c.rect(fill, rc)', '                    c.rect(line, rc, 3)',
  '                elif self.shape == "circle":', '                    rad = max(1, int(((pp[1][0] - pp[0][0]) ** 2 + (pp[1][1] - pp[0][1]) ** 2) ** 0.5))', '                    c.circle(fill, pp[0], rad)', '                    c.circle(line, pp[0], rad, 3)',
  '                else:', '                    c.polygon(fill, pp)', '                    c.polygon(line, pp, 3)', '            return r', '',
  '        def event(self, ev, x, y, st):', '            if ev.type == pygame.MOUSEMOTION:', '                inside = self._inside(x, y)', '                if inside != self.hov:', '                    self.hov = inside', '                    if inside and self.snd:', '                        renpy.play(self.snd, channel="sound")', '                    renpy.redraw(self, 0)',
  '            elif ev.type == pygame.MOUSEBUTTONUP and ev.button == 1:', '                if self._inside(x, y):', '                    return self.key', '            return None', ''];

const hsQ = s => '"' + String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\s*\n+\s*/g, ' ') + '"';
const hsPts = pts => '[' + pts.map(p => '(' + hsNum(p[0]) + ', ' + hsNum(p[1]) + ')').join(', ') + ']';

/** Собирает файл по сценам. cx: { img(id) → путь|null, aud(id) → {path, kind}|null, fileLabel(id) → метка|'', tag(id) → тег|'', ph (картинки-заглушки), add(level, msg), labels (Map сцена → метка) }.
    Возвращает строки; пусто, если сцен нет. */
function hsEmit(cx) {
  const scenes = hsList(); if (!scenes.length) return [];
  const L = [...HS_CLASS], labels = cx.labels || hsLabels();
  const add = (lv, k, ...a) => cx.add && cx.add(lv, t(k, ...a));
  for (const s of scenes) {
    const sn = s.name || t('hs.untitled'), lb = labels.get(s.id), keys = hsKeys(s), nm = lb.replace(/^hs_/, ''), V = 'hs_' + nm;
    const ar = hsAr(s), W = 1000, H = Math.round(1000 / ar);
    if (!s.objs.length) add('warn', 'cmp.hs.noobj', sn);
    const bgA = s.bg ? P.assets.find(a => a.id === s.bg) : null, bgPath = bgA ? cx.img(bgA.id) : null;
    if (!bgA) add('info', 'cmp.hs.nobg', sn); else if (!bgPath && !cx.ph) add('warn', 'cmp.hs.nobgfile', sn, bgA.name);
    const hid = s.objs.filter(o => o.start === 'hidden').map(o => hsQ(keys.get(o.id)));
    L.push('', '# ' + '─'.repeat(60), '# ' + sn + '  ·  call ' + lb, '# ' + '─'.repeat(60), `default ${V}_n = {}`, `default ${V}_hide = set([${hid.join(', ')}])`, `default ${V}_img = {}`, '');
    /* экран */
    const imgExpr = (key, path, w, h) => `im.Scale(${V}_img.get(${hsQ(key)}, ${hsQ(path)}), ${w}, ${h})`;
    L.push(`screen ${lb}():`, '    modal True', '    zorder 100');
    if (bgA) {
      if (bgPath) L.push(`    add ${imgExpr('@bg', bgPath, 'config.screen_width', 'config.screen_height')}`);
      else if (cx.ph) L.push(`    add Solid("${PH_COLORS[hashStr(bgA.name) % PH_COLORS.length]}")`);
    }
    for (const o of s.objs) {
      const key = keys.get(o.id), conds = [`${hsQ(key)} not in ${V}_hide`];
      if (o.limit > 0) conds.push(`${V}_n.get(${hsQ(key)}, 0) < ${o.limit}`);
      const cn = cmpCond(o.cond);
      if (cn) { if (cmpBalanced(cn)) conds.push('(' + cn + ')'); else add('warn', 'cmp.hs.badcond', sn, o.name || key); }
      L.push(`    if ${conds.join(' and ')}:`);
      const ia = o.img ? P.assets.find(a => a.id === o.img) : null, bx = hsBox(o, W, H);
      if (ia) {
        const ip = cx.img(ia.id);
        const w = `int(config.screen_width * ${hsNum(bx.x1 - bx.x0)})`, hh = `int(config.screen_height * ${hsNum(bx.y1 - bx.y0)})`;
        if (ip) L.push(`        add ${imgExpr(key, ip, w, hh)} xpos ${hsFloat(bx.x0)} ypos ${hsFloat(bx.y0)}`);
        else { add('warn', 'cmp.hs.noimg', sn, o.name || key, ia.name); if (cx.ph) L.push(`        add Solid("${PH_COLORS[hashStr(ia.name) % PH_COLORS.length]}", xsize=${w}, ysize=${hh}) xpos ${hsFloat(bx.x0)} ypos ${hsFloat(bx.y0)}`); }
      }
      let snd = 'None';
      const sa = o.snd ? cx.aud(o.snd) : null;
      if (o.snd && sa && sa.path) snd = hsQ(sa.path); else if (o.snd) { const an = (P.assets.find(a => a.id === o.snd) || {}).name || '?'; add('warn', 'cmp.hs.nosnd', sn, an); }
      L.push(`        add HSArea(${hsQ(key)}, ${hsQ(o.shape)}, ${hsPts(o.pts)}, ${hsQ(o.vis)}, ${snd}, (${HS_HOVER_COLOR.join(', ')}))`);
    }
    if (!s.objs.length) L.push('    null');
    /* метка */
    L.push('', `label ${lb}:`);
    if (!s.keep) L.push(`    $ ${V}_n = {}`, `    $ ${V}_hide = set([${hid.join(', ')}])`, `    $ ${V}_img = {}`);
    L.push('    while True:', `        call screen ${lb}`, '        $ _hs = _return');
    const ind = (arr, n) => arr.map(x => ' '.repeat(n) + x);
    const objName = id => { const o = hsObj(s, id); return o ? keys.get(o.id) : null; };
    const actLines = (a, o) => {
      switch (a.t) {
        case 'say': { const tag = a.who ? cx.tag(a.who) : ''; return [(tag ? tag + ' ' : '') + hsQ(a.text)]; }
        case 'sound': {
          const au = a.asset ? cx.aud(a.asset) : null;
          if (au && au.path) return [`play ${au.kind === 'music' ? 'music' : 'sound'} ${hsQ(au.path)}`];
          add('warn', 'cmp.hs.nosnd', sn, ((P.assets.find(x => x.id === a.asset) || {}).name) || '?'); return ['pass  # ' + t('hs.a.sound')];
        }
        case 'set': { const r = cbActLines({ t: 'set', name: a.name, op: a.op, val: a.val }); if (r.miss) add('warn', 'cmp.hs.noset', sn, o.name); return r.lines; }
        case 'bg': {
          const pa = a.asset ? cx.img(a.asset) : null;
          if (pa) return [`$ ${V}_img["@bg"] = ${hsQ(pa)}`]; add('warn', 'cmp.hs.noimg', sn, o.name, ((P.assets.find(x => x.id === a.asset) || {}).name) || '?'); return ['pass'];
        }
        case 'img': {
          const k = objName(a.obj), pa = a.asset ? cx.img(a.asset) : null;
          if (k && pa) return [`$ ${V}_img[${hsQ(k)}] = ${hsQ(pa)}`]; if (k && a.asset) add('warn', 'cmp.hs.noimg', sn, o.name, ((P.assets.find(x => x.id === a.asset) || {}).name) || '?'); return ['pass'];
        }
        case 'show': { const k = objName(a.obj); return k ? [`$ ${V}_hide.discard(${hsQ(k)})`] : ['pass']; }
        case 'hide': { const k = objName(a.obj); return k ? [`$ ${V}_hide.add(${hsQ(k)})`] : ['pass']; }
        case 'jump': case 'call': {
          const lab = a.file ? cx.fileLabel(a.file) : '';
          if (!lab) { add('warn', 'cmp.hs.nofile', sn, o.name); return ['pass']; }
          return a.t === 'jump' ? ['if renpy.call_stack_depth():', '    $ renpy.pop_call()', `jump ${lab}`] : [`call ${lab}`];
        }
        case 'code': return cmpEdgeCode(a.code);
        case 'end': return ['return'];
      }
      return ['pass'];
    };
    const body = (acts, o) => { const out = []; for (const a of acts) out.push(...actLines(a, o)); return out.length ? out : ['pass']; };
    let first = true;
    for (const o of s.objs) {
      const key = keys.get(o.id), nm2 = o.name || key;
      if (!o.acts.length && !o.again.length) add('info', 'cmp.hs.noact', sn, nm2);
      L.push(`        ${first ? 'if' : 'elif'} _hs == ${hsQ(key)}:`, `            $ ${V}_n[${hsQ(key)}] = ${V}_n.get(${hsQ(key)}, 0) + 1`);
      first = false;
      if (o.again.length) {
        L.push(`            if ${V}_n[${hsQ(key)}] == 1:`, ...ind(body(o.acts, o), 16), '            else:', ...ind(body(o.again, o), 16));
      } else L.push(...ind(body(o.acts, o), 12));
    }
    if (s.end.mode === 'req') {
      const need = s.objs.filter(o => o.req).map(o => `${V}_n.get(${hsQ(keys.get(o.id))}, 0)`);
      if (need.length) L.push(`        if ${need.join(' and ')}:`, '            return'); else add('warn', 'cmp.hs.noreq', sn);
    } else if (s.end.mode === 'cond') {
      const cn = cmpCond(s.end.cond);
      if (cn && cmpBalanced(cn)) L.push(`        if ${cn}:`, '            return'); else add('warn', 'cmp.hs.nocond', sn);
    }
    if (first) L.push('        pass');
  }
  return L;
}
