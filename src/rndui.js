'use strict';
/* ====== Проверка случайных событий (1.7.34): окно ====== */

Object.assign(D, {
  'rnt.btn': ['Проверка случайных событий', 'Random event check'],
  'rnt.title': ['Проверка случайных событий', 'Random event check'],
  'rnt.intro': ['Программа сама проходит новеллу и подставляет разные исходы случайных операций (renpy.random.randint, choice, shuffle, random() и других). Выборы игрока она перебирает так же, как броски. Показывает, куда это может привести: где игра зацикливается или заходит в тупик, какие концовки и блоки достижимы, как часто что выпадает.', 'The app plays the novel by itself and substitutes different outcomes of random operations (renpy.random.randint, choice, shuffle, random() and others). Player choices are tried the same way as rolls. It shows where this can lead: where the game loops or hits a dead end, which endings and blocks can be reached, and how often outcomes occur.'],
  'rnt.m.full': ['Полный перебор', 'Full search'], 'rnt.m.stat': ['Статистика', 'Statistics'], 'rnt.m.manual': ['Вручную', 'Manual'],
  'rnt.m.full.d': ['Проходит все варианты выбора и все исходы бросков, одинаковые ситуации склеивает. Находит ловушки и недостижимые концовки. Если вариантов слишком много, честно скажет, что проверено не всё.', 'Tries every choice and every roll outcome and merges identical situations. Finds traps and unreachable endings. If there are too many possibilities it says plainly that not everything was checked.'],
  'rnt.m.stat.d': ['Много прохождений подряд с выбором наугад. Показывает, как часто выпадают исходы и к каким концовкам приходят. Находит редкие ошибки, но не доказывает, что других нет.', 'Many playthroughs in a row with random choices. Shows how often outcomes occur and which endings are reached. Finds rare errors but does not prove there are no others.'],
  'rnt.m.manual.d': ['Одно прохождение: вы задаёте, что должно выпасть в нужных местах, остальное решает seed. Так проверяется конкретный случай, а найденная ошибка повторяется один в один.', 'One playthrough: you set what must come up at chosen places, the seed decides the rest. This checks a specific case and repeats a found error exactly.'],
  'rnt.s.choices': ['Выборы игрока', 'Player choices'], 'rnt.ch.all': ['перебирать все', 'try all'], 'rnt.ch.first': ['всегда первый вариант', 'always the first option'], 'rnt.ch.last': ['всегда последний вариант', 'always the last option'], 'rnt.ch.rnd': ['наугад', 'at random'],
  'rnt.s.seed': ['Seed', 'Seed'], 'rnt.s.seed.t': ['Число, от которого зависят «случайные» исходы. С тем же seed результат повторится точно так же.', 'The number the “random” outcomes depend on. With the same seed the result repeats exactly.'], 'rnt.s.new': ['Новый seed', 'New seed'],
  'rnt.s.more': ['Дополнительно', 'More'], 'rnt.s.states': ['Предел ситуаций', 'Situation limit'], 'rnt.s.states.t': ['Сколько различных ситуаций перебирать. Больше значит полнее, но дольше.', 'How many distinct situations to explore. More is fuller but slower.'],
  'rnt.s.runs': ['Прогонов', 'Runs'], 'rnt.s.depth': ['Решений в прохождении, не больше', 'Decisions per playthrough, at most'], 'rnt.s.depth.t': ['Цепочки длиннее считаются слишком долгими и дальше не проверяются.', 'Longer chains count as overlong and are not followed further.'],
  'rnt.s.arity': ['Исходов одного броска', 'Outcomes per roll'], 'rnt.s.arity.t': ['Если у броска исходов больше (например randint(1, 100)), проверяются равномерно выбранные значения, и результат помечается как неполный.', 'If a roll has more outcomes (for example randint(1, 100)), evenly chosen values are checked and the result is marked partial.'],
  'rnt.s.samples': ['Значений для random()', 'Values for random()'], 'rnt.s.samples.t': ['Дробные числа нельзя перебрать целиком: проверяется столько равномерно выбранных значений.', 'Fractional numbers cannot be tried in full: this many evenly chosen values are checked.'],
  'rnt.s.ignore': ['Не различать переменные', 'Ignore variables'], 'rnt.s.ignore.ph': ['счётчик, ходы', 'counter, turns'], 'rnt.s.ignore.t': ['Счётчики, которые только растут, делают каждую ситуацию «новой», и перебор не заканчивается. Перечислите их через запятую: ситуации, отличающиеся только ими, будут считаться одинаковыми. Проверка станет неполной, и это будет указано.', 'Counters that only grow make every situation “new”, so the search never ends. List them separated by commas: situations that differ only in them count as the same. The check becomes partial and says so.'],
  'rnt.s.stoperr': ['Остановиться на первой находке', 'Stop at the first finding'], 'rnt.s.stopends': ['Остановиться, когда найдены все концовки', 'Stop when all endings are found'],
  'rnt.go': ['Проверить', 'Check'], 'rnt.again': ['Проверить заново', 'Check again'], 'rnt.stop': ['Остановить', 'Stop'],
  'rnt.prog.full': ['Ситуаций: {0}, в очереди: {1}', 'Situations: {0}, queued: {1}'], 'rnt.prog.stat': ['Прогонов: {0} из {1}', 'Runs: {0} of {1}'],
  'rnt.cert.complete': ['Полный перебор', 'Full search'], 'rnt.cert.limited': ['Перебор неполный', 'Partial search'], 'rnt.cert.stat': ['Статистика', 'Statistics'],
  'rnt.cert.complete.t': ['Проверены все {0} достижимых ситуаций: каждый выбор игрока и каждый исход случайных операций. Результат относится ко всем возможным прохождениям, в пределах того, что понимает проверка.', 'All {0} reachable situations were checked: every player choice and every outcome of the random operations. The result covers every possible playthrough, within what the check understands.'],
  'rnt.cert.limited.t': ['Проверена только часть вариантов. Найденное найдено по-настоящему, но то, что ошибок не видно, здесь ничего не доказывает.', 'Only part of the possibilities was checked. What was found is real, but not seeing errors proves nothing here.'],
  'rnt.cert.stat.t': ['Прогонов: {0}, seed {1}. Это выборка: она показывает частоты и находит ошибки, но не доказывает, что других нет.', 'Runs: {0}, seed {1}. This is a sample: it shows frequencies and finds errors but does not prove there are no others.'],
  'rnt.why.states': ['Достигнут предел ситуаций: часть ситуаций не проверена. Увеличьте предел или укажите счётчики в «Не различать переменные».', 'The situation limit was reached: some situations were not checked. Raise the limit or list counters under “Ignore variables”.'],
  'rnt.why.depth': ['Часть прохождений длиннее заданного числа решений: их продолжение не проверялось.', 'Some playthroughs are longer than the set number of decisions: their continuation was not checked.'],
  'rnt.why.range': ['У некоторых бросков слишком много исходов (например randint(1, 100)): проверены не все значения, а равномерно выбранные.', 'Some rolls have too many outcomes (for example randint(1, 100)): not every value was tried, only evenly chosen ones.'],
  'rnt.why.cont': ['Дробные числа (random(), uniform()) и перетасовка длинных списков проверены на нескольких значениях, не на всех.', 'Fractional numbers (random(), uniform()) and shuffling of long lists were tried on several values, not all of them.'],
  'rnt.why.outside': ['Случайность вне обычных операторов (например в default) не перебиралась: взято одно значение.', 'Randomness outside ordinary statements (for example in default) was not enumerated: one value was taken.'],
  'rnt.why.choices': ['Выборы игрока не перебирались: {0}.', 'Player choices were not enumerated: {0}.'],
  'rnt.why.ignored': ['Переменные не различались: {0}. Ситуации, отличающиеся только ими, считались одной.', 'Variables were ignored: {0}. Situations that differ only in them counted as one.'],
  'rnt.why.cancel': ['Вы остановили проверку.', 'You stopped the check.'], 'rnt.why.early': ['Проверка остановлена раньше, как вы просили.', 'The check was stopped early, as you asked.'],
  'rnt.why.unsupported': ['В сценарии есть случайные операции, которые проверка не умеет подставлять (список ниже): их результат не учтён.', 'The script has random operations the check cannot substitute (list below): their results are not accounted for.'],
  'rnt.why.growth': ['Больше всего различных значений у переменных: {0}. Похоже, они только растут и не дают ситуациям совпасть.', 'The variables with the most distinct values: {0}. They seem to only grow, so situations never coincide.'],
  'rnt.why.stack': ['Стек вызовов растёт: цикл заходит в метки через call и не возвращается (глубина {0}). Из-за этого ситуации не совпадают. Для возврата в начало блока лучше jump.', 'The call stack keeps growing: a loop enters labels with call and does not return (depth {0}). Because of this situations never coincide. To go back to the start of a block, jump is better.'],
  'rnt.c.states': ['Ситуаций', 'Situations'], 'rnt.c.edges': ['Проверено переходов', 'Transitions checked'], 'rnt.c.merged': ['Склеено одинаковых', 'Identical merged'],
  'rnt.c.depth': ['Самая длинная цепочка', 'Longest chain'], 'rnt.c.depth.v': ['{0} решений', '{0} decisions'], 'rnt.c.ends': ['Концовок достигнуто', 'Endings reached'], 'rnt.c.blocks': ['Блоков достигнуто', 'Blocks reached'], 'rnt.c.of': ['{0} из {1}', '{0} of {1}'], 'rnt.c.ends.x': ['и ещё {0}, не внесённых в список концовок', 'and {0} more not in the endings list'],
  'rnt.c.runs': ['Прогонов', 'Runs'], 'rnt.c.len': ['Решений за прохождение', 'Decisions per run'], 'rnt.c.len.v': ['в среднем {0}', 'average {0}'], 'rnt.c.len.s': ['меньше всего {0}, больше всего {1}, у 95% не больше {2}', 'fewest {0}, most {1}, 95% have at most {2}'],
  'rnt.c.time': ['Время работы', 'Run time'], 'rnt.c.ms': ['{0} с', '{0} s'], 'rnt.c.ms.lt': ['меньше секунды', 'under a second'], 'rnt.c.term': ['Чем закончились прогоны', 'How the runs ended'], 'rnt.c.term.v': ['дошли до конца: {0}', 'reached the end: {0}'], 'rnt.c.term.s': ['ошибка: {0}, зацикливание: {1}, слишком долго: {2}', 'error: {0}, loop: {1}, overlong: {2}'],
  'rnt.h.found': ['Что найдено', 'What was found'],
  'rnt.none.complete': ['Ловушек, зацикливаний и ошибок не найдено. Перебор полный: во всех возможных прохождениях, в пределах того, что понимает проверка.', 'No traps, loops or errors found. The search is full: in every possible playthrough, within what the check understands.'],
  'rnt.none.limited': ['В проверенной части ловушек, зацикливаний и ошибок не найдено. Остальное не проверялось, и это не значит, что там всё хорошо.', 'No traps, loops or errors in the checked part. The rest was not checked, which does not mean all is well there.'],
  'rnt.none.stat': ['В {0} прогонах ничего плохого не найдено. Это не значит, что этого нет вообще: редкие сочетания могли не выпасть.', 'Nothing bad found in {0} runs. That does not mean there is nothing: rare combinations may not have come up.'],
  'rnt.k.error': ['Ошибка', 'Error'], 'rnt.k.loop': ['Зацикливание', 'Loop'], 'rnt.k.long': ['Слишком долго', 'Overlong'], 'rnt.k.warn': ['Замечание движка', 'Engine note'], 'rnt.k.deadmenu': ['Меню без вариантов', 'Menu without options'], 'rnt.k.noend': ['Конец без концовки', 'End without an ending'], 'rnt.k.trap': ['Ловушка', 'Trap'],
  'rnt.k.long.t': ['Цепочка реплик и решений не заканчивается: прохождение длиннее допустимого.', 'The chain of lines and decisions does not end: the playthrough is longer than allowed.'],
  'rnt.k.noend.t': ['Прохождение дошло до конца, не открыв ни одной концовки.', 'A playthrough reached the end without unlocking any ending.'],
  'rnt.k.trap.t': ['С этого места игра не может закончиться ни при каких выборах и исходах. Ситуаций в ловушке: {0}.', 'From this point the game cannot end under any choices or outcomes. Situations in the trap: {0}.'],
  'rnt.k.trap.dead': ['Все пути отсюда кончаются ошибкой.', 'Every path from here ends in an error.'], 'rnt.k.trap.blocks': ['Блоки в ловушке: {0}.', 'Blocks in the trap: {0}.'],
  'rnt.n.times': ['встретилось: {0}', 'seen: {0}'], 'rnt.p.run': ['прогон №{0}', 'run #{0}'],
  'rnt.h.ends': ['Концовки', 'Endings'], 'rnt.ends.dec': ['решений: {0}', 'decisions: {0}'], 'rnt.ends.share': ['{0}% ({1})', '{0}% ({1})'],
  'rnt.ends.miss.full': ['Не достигаются при этих настройках: {0}.', 'Not reachable with these settings: {0}.'], 'rnt.ends.miss.part': ['Не встретились в проверенной части: {0}.', 'Not met in the checked part: {0}.'], 'rnt.ends.miss.stat': ['Ни разу не выпали: {0}.', 'Never came up: {0}.'],
  'rnt.h.blocks': ['Блоки, до которых проверка не дошла', 'Blocks the check did not reach'], 'rnt.blocks.full': ['Недостижимы при этих настройках.', 'Not reachable with these settings.'], 'rnt.blocks.part': ['Не встретились в проверенной части.', 'Not met in the checked part.'], 'rnt.blocks.stat': ['Ни разу не встретились в прогонах.', 'Never met in the runs.'], 'rnt.blocks.map': ['Выделить на карте', 'Select on the map'],
  'rnt.h.sites': ['Случайные места', 'Random places'], 'rnt.site.line': ['строка {0}', 'line {0}'], 'rnt.site.out': ['исходов: {0}', 'outcomes: {0}'], 'rnt.site.forks': ['в ситуациях: {0}', 'in situations: {0}'], 'rnt.site.calls': ['бросков: {0}', 'rolls: {0}'], 'rnt.site.exp': ['ждём по {0}%', 'expect {0}% each'],
  'rnt.scan.lazy': ['На большой карте сценарий не читается при открытии окна, чтобы оно открылось сразу. Список появится после проверки или по кнопке.', 'On a large map the script is not read when the window opens, so that it opens at once. The list appears after a check or on the button.'], 'rnt.scan.load': ['Прочитать сценарий', 'Read the script'],
  'rnt.h.scan': ['Случайные операции в сценарии', 'Random operations in the script'], 'rnt.scan.n': ['Найдено операций: {0}', 'Operations found: {0}'], 'rnt.scan.bad': ['не подставляются: {0}', 'not substituted: {0}'], 'rnt.scan.show': ['Показать список', 'Show the list'], 'rnt.scan.hide': ['Скрыть список', 'Hide the list'],
  'rnt.scan.none': ['В сценарии нет случайных операций. Перебор всё равно пройдёт новеллу по выборам игрока.', 'The script has no random operations. The search still plays the novel through the player choices.'],
  'rnt.scan.unsup': ['не поддерживается', 'unsupported'], 'rnt.scan.seed': ['seed игнорируется', 'seed is ignored'], 'rnt.scan.n.v': ['исходов: {0}', 'outcomes: {0}'],
  'rnt.h.unsup': ['Не поддерживается проверкой', 'Not supported by the check'], 'rnt.unsup.note': ['Эти операции движок пропускает: результат без них может отличаться от настоящей игры.', 'The engine skips these operations: the result without them may differ from the real game.'],
  'rnt.h.warns': ['Замечания движка', 'Engine notes'],
  'rnt.man.h': ['Какие исходы подставить', 'Which outcomes to substitute'], 'rnt.man.hint': ['Впишите число, которое должно выпасть (для choice — номер элемента списка, для random() — число от 0 до 1). Можно несколько через запятую: они пойдут по порядку, остальные броски выпадут по seed. Пусто — как выпадет по seed.', 'Type the number that must come up (for choice the position in the list, for random() a number from 0 to 1). Several values separated by commas are used in order, the other rolls follow the seed. Empty means as the seed decides.'],
  'rnt.man.ph': ['как выпадет', 'as it falls'], 'rnt.man.run': ['Пройти один раз', 'Play once'], 'rnt.man.none': ['Случайных операций, которые можно подставить, в сценарии нет.', 'There are no random operations to substitute in the script.'],
  'rnt.man.res': ['Прохождение с seed {0}', 'Playthrough with seed {0}'], 'rnt.man.end': ['Концовка: {0}', 'Ending: {0}'], 'rnt.man.noend': ['Дошли до конца без концовки', 'Reached the end without an ending'], 'rnt.man.err': ['Закончилось так: {0}', 'It ended like this: {0}'],
  'rnt.copy': ['Скопировать путь', 'Copy the route'], 'rnt.copied': ['Путь скопирован. Его можно вставить в режиме «Вручную», чтобы повторить прохождение.', 'The route is copied. Paste it in Manual mode to repeat the playthrough.'],
  'rnt.man.paste': ['Повторить найденный путь', 'Repeat a found route'], 'rnt.man.paste.h': ['Вставьте скопированный путь: проверка пройдёт точно так же. Если поле пустое, используются исходы выше.', 'Paste a copied route: the check plays exactly the same way. If the field is empty, the outcomes above are used.'], 'rnt.man.paste.bad': ['Не удалось разобрать путь. Скопируйте его кнопкой «Скопировать путь».', 'Could not read the route. Copy it with the Copy the route button.'],
  'rnt.t.label': ['Блок «{0}»', 'Block “{0}”'], 'rnt.t.pick': ['Выбор: «{0}»', 'Choice: “{0}”'], 'rnt.t.pick.a': ['Выбор по правилу: «{0}»', 'Choice by the rule: “{0}”'], 'rnt.t.roll': ['Бросок {0}: выпало {1}', 'Roll {0}: got {1}'],
  'rnt.t.end': ['Конец: {0}', 'End: {0}'], 'rnt.t.end.none': ['Конец без концовки', 'End without an ending'], 'rnt.t.err': ['{0}: {1}', '{0}: {1}'], 'rnt.t.cut': ['Запись обрезана: прохождение слишком длинное.', 'The record is cut: the playthrough is too long.'], 'rnt.t.say': ['Показать реплики', 'Show lines'],
  'rnt.v.mix': ['случайный порядок', 'random order'], 'rnt.v.choice': ['№{0} из {1}', '#{0} of {1}'], 'rnt.v.var': ['вариант {0} из {1}', 'option {0} of {1}'],
  'rnt.prof.note': ['Проверка с профилем «{0}»: {1}.', 'Checked with the profile “{0}”: {1}.'],
  'rnt.foot': ['Проверка идёт на встроенном движке плеера, как автопрогон: он понимает не весь Python и Ren\'Py, непонятое пропускает (это видно в замечаниях). Одинаковыми считаются ситуации с тем же местом в сценарии, теми же значениями переменных и теми же открытыми концовками. Реальное время и озвучка здесь не нужны, считаются решения.', 'The check runs on the built-in player engine, like the auto-run: it does not understand all of Python and Ren\'Py and skips what it does not understand (see the notes). Situations count as identical when they have the same place in the script, the same variable values and the same unlocked endings. Real time and voice-over do not matter here, decisions are counted.'],
});

TOOL_ITEMS.push({ id: 'rndtest', group: 'play', ic: 'flask', key: 'rnt.btn', kw: 'random event test check dice roll randint choice shuffle seed probability frequency loop trap dead end endings enumeration simulation exhaustive случайность случайные события бросок кубик проверка перебор статистика зацикливание тупик ловушка концовки сид вероятность частота', run: () => openRandomTest() });

const RNT_LAZY_NODES = 150;                // с этого числа блоков сценарий читается не при открытии окна, а по кнопке или при проверке (на 536 блоках чтение занимает больше полусекунды, окно не отвечало)
let RNT_LAST = null;                       // последний результат: { ver, res }
let RNT_ENV = null;                        // разобранный сценарий: { ver, env }
const RNT_MAN = { forced: {}, paste: '' };            // исходы, которые задал автор: ключ места → строка значений

async function rntEnvNow(cfg, ui) {
  const ver = String(DATA_VER) + '|' + (cfg.prof || '');
  if (RNT_ENV && RNT_ENV.ver === ver) return RNT_ENV.env;
  const env = await rntSetup(cfg, ui);
  RNT_ENV = { ver, env };
  return env;
}
const rntBlockName = (env, label) => { const b = rntBlockOf(env, label); return b ? env.blockTitle(b) : label; };

/** Запись прохождения: блоки, выборы, броски, конец. */
function rntTraceBox(env, trace, say) {
  const box = h('div', { class: 'ar-route rnt-trace' });
  let lastLabel = '';
  const hasBlocks = trace.some(x => x.t === 'label' && x.title);                  // метки без блока (start и свои) показываем, только если блоков в записи нет
  for (const x of trace) {
    if (x.t === 'label') { const nm = x.title || x.name; if (nm === lastLabel || (hasBlocks && !x.title)) continue; lastLabel = nm; box.append(h('div', { class: 'ar-rs rnt-tl' }, icon('chevR', 12), t('rnt.t.label', nm))); }
    else if (x.t === 'pick') box.append(h('div', { class: 'ar-rs' }, icon('signpost', 12), t(x.auto ? 'rnt.t.pick.a' : 'rnt.t.pick', x.text)));
    else if (x.t === 'roll') box.append(h('div', { class: 'ar-rs' }, icon('flask', 12), h('span', {}, t('rnt.t.roll', x.kind, x.text), x.src ? h('span', { class: 'rnt-src' }, ' · ' + x.src) : null)));
    else if (x.t === 'say') { if (say) box.append(h('div', { class: 'ar-rs rnt-say' }, icon('chat', 12), (x.who ? x.who + ': ' : '') + (x.text.length > 160 ? x.text.slice(0, 160) + '…' : x.text))); }
    else if (x.t === 'end') box.append(h('div', { class: 'ar-rs ar-rend' }, icon('flag', 12), x.keys.length ? t('rnt.t.end', x.keys.join(', ')) : t('rnt.t.end.none')));
    else if (x.t === 'err') box.append(h('div', { class: 'ar-rs ar-rend rnt-err' }, icon('alert', 12), t('rnt.t.err', t('rnt.k.' + x.kind), x.text)));
    else if (x.t === 'warn') box.append(h('div', { class: 'ar-rs rnt-err' }, icon('info', 12), x.text));
    else if (x.t === 'cut') box.append(h('div', { class: 'ar-rs' }, icon('info', 12), t('rnt.t.cut')));
  }
  return box;
}

function openRandomTest() {
  closePopover();
  const cfg = rntCfg();
  let running = false, cancel = false, shown = RNT_LAST, scanOpen = false, scanEnv = null, moreOpen = false;
  let lazyScan = P.nodes.length >= RNT_LAZY_NODES && !(RNT_ENV && RNT_ENV.ver === String(DATA_VER) + '|' + (cfg.prof || ''));
  openModal({
    cls: 'bs-m rnt-m', onClose: () => { cancel = true; }, build: m => {
      const top = h('div', { class: 'bs-top rnt-top' }), body = h('div', { class: 'bs-body scroll', id: 'rnt-body' });
      const status = h('div', { class: 'ar-status', id: 'rnt-status' });
      const num = (key, aria) => {
        const [lo, hi] = RNT_LIM[key];
        const i = h('input', { class: 'inp num', type: 'number', min: lo, max: hi, step: 1, value: cfg[key], id: 'rnt-s-' + key, 'aria-label': aria });
        i.addEventListener('change', () => { cfg[key] = clamp(Math.round(+i.value) || RNT_DEF[key], lo, hi); i.value = cfg[key]; saveSettings(); });
        return i;
      };
      const fld = (lab, inp, tip) => h('label', { class: 'ar-f', 'data-tip': tip || null }, h('span', { class: 'lab' }, lab), inp);
      const goBtn = h('button', { class: 'btn primary', id: 'rnt-go', onclick: () => go() }, icon('zap', 15), t('rnt.go'));
      const seedIn = () => {
        const i = h('input', { class: 'inp num rnt-seed', type: 'number', min: 1, max: 999999999, step: 1, value: cfg.seed, id: 'rnt-seed', 'aria-label': t('rnt.s.seed') });
        i.addEventListener('change', () => { cfg.seed = clamp(Math.round(+i.value) || cfg.seed, 1, 999999999); i.value = cfg.seed; saveSettings(); });
        const nb = h('button', { class: 'btn sm', id: 'rnt-seed-new', onclick: () => { cfg.seed = 1 + Math.floor(Math.random() * 999999); i.value = cfg.seed; saveSettings(); } }, icon('refresh', 13), t('rnt.s.new'));
        return h('span', { class: 'rnt-seedbox' }, i, nb);
      };
      const paintTop = () => {
        const mode = cfg.mode;
        const chOpts = mode === 'full' ? [['all', t('rnt.ch.all')], ['first', t('rnt.ch.first')], ['last', t('rnt.ch.last')]] : [['rnd', t('rnt.ch.rnd')], ['first', t('rnt.ch.first')], ['last', t('rnt.ch.last')]];
        const chVal = chOpts.some(o => o[0] === cfg.choices) ? cfg.choices : chOpts[0][0];
        const set = h('div', { class: 'ar-set rnt-set' }), set2 = h('div', { class: 'ar-set rnt-set', id: 'rnt-more' });
        set.append(fld(t('rnt.s.choices'), cbSelect(chOpts, chVal, v => { cfg.choices = v; saveSettings(); }, 'rnt-choices')));
        if (mode === 'full') set.append(fld(t('rnt.s.states'), num('maxStates', t('rnt.s.states')), t('rnt.s.states.t')));
        if (mode === 'stat') set.append(fld(t('rnt.s.runs'), num('runs', t('rnt.s.runs'))));
        if (mode !== 'full') set.append(fld(t('rnt.s.seed'), seedIn(), t('rnt.s.seed.t')));
        const tg = h('button', { class: 'btn sm rnt-more', id: 'rnt-more-tg', onclick: () => { moreOpen = !moreOpen; paintTop(); } }, icon(moreOpen ? 'chevU' : 'chevD', 13), t('rnt.s.more'));
        set.append(tg);
        if (mode === 'full') set2.append(fld(t('rnt.s.arity'), num('arity', t('rnt.s.arity')), t('rnt.s.arity.t')), fld(t('rnt.s.samples'), num('samples', t('rnt.s.samples')), t('rnt.s.samples.t')));
        set2.append(fld(t('rnt.s.depth'), num('maxDepth', t('rnt.s.depth')), t('rnt.s.depth.t')));
        if (mode === 'full') {
          const ig = h('input', { class: 'inp rnt-ign', type: 'text', value: cfg.ignore, placeholder: t('rnt.s.ignore.ph'), id: 'rnt-ignore', spellcheck: 'false', 'aria-label': t('rnt.s.ignore') });
          ig.addEventListener('change', () => { cfg.ignore = ig.value.slice(0, 300); saveSettings(); });
          set2.append(fld(t('rnt.s.ignore'), ig, t('rnt.s.ignore.t')));
        }
        if (mode !== 'manual') set2.append(switchEl(cfg.stopErr, v => { cfg.stopErr = v; saveSettings(); }, t('rnt.s.stoperr')), switchEl(cfg.stopEnds, v => { cfg.stopEnds = v; saveSettings(); }, t('rnt.s.stopends')));
        const seg = segmented([{ value: 'full', label: t('rnt.m.full') }, { value: 'stat', label: t('rnt.m.stat') }, { value: 'manual', label: t('rnt.m.manual') }], mode, v => { cfg.mode = v; saveSettings(); paintTop(); paintBody(); }, 'rnt-seg');
        seg.id = 'rnt-seg';
        top.replaceChildren(
          h('div', { class: 'bs-sph' }, t('rnt.intro')), seg, h('div', { class: 'rnt-md', id: 'rnt-md' }, t('rnt.m.' + mode + '.d')), set, moreOpen ? set2 : null,
          tpList().length || cfg.prof ? fld(t('tp.ar.f'), cbSelect([['', t('tp.ar.none')], ...tpList().map(p => [p.id, tpName(p)])], tpById(cfg.prof) ? cfg.prof : '', v => { cfg.prof = v; saveSettings(); scanEnv = null; loadScan(); }, 'rnt-prof')) : null,
          h('div', { class: 'row-actions left' }, mode === 'manual' ? h('button', { class: 'btn primary', id: 'rnt-man-run', onclick: () => go() }, icon('play', 15), t('rnt.man.run')) : goBtn, status));
        if (mode === 'manual') goBtn.replaceChildren(icon('zap', 15), t('rnt.go'));
      };

      const nodeIdsOf = res => (res.blocks instanceof Set ? [...res.blocks] : [...res.blocks.keys()]);
      const showMap = ids => {
        const nodesL = ids.map(nodeById).filter(Boolean); if (!nodesL.length) return;
        m.close(); setSel(ids);
        const bb = nodesBBox(nodesL), r = stage.getBoundingClientRect();
        const k = clamp(Math.min((r.width - 160) / Math.max(1, bb.x1 - bb.x0), (r.height - 260) / Math.max(1, bb.y1 - bb.y0), 1), 0.1, 1);
        centerOn((bb.x0 + bb.x1) / 2, (bb.y0 + bb.y1) / 2, k);
      };
      const card = (cls, k, v, s, id) => h('div', { class: 'bs-card' + (cls ? ' ' + cls : ''), id: id || null }, h('div', { class: 'k' }, k), h('div', { class: 'v' }, v), s ? h('div', { class: 's' }, s) : null);

      /* сворачиваемая запись пути к находке */
      const routeRow = (cls, title, right, spec, res) => {
        const wrap = h('div', { class: 'ar-row rnt-row' + (cls ? ' ' + cls : '') });
        let open = false, say = false, rep = null;
        const paint = () => {
          const head = h('div', { class: 'ar-rh rnt-rh' }, h('div', { class: 'ar-rt' }, title), h('div', { class: 'ar-rtime rnt-rr' }, right || ''),
            h('div', { class: 'ar-ra' }, spec ? h('button', { class: 'btn sm', onclick: () => { open = !open; paint(); } }, open ? t('ar.hide') : t('ar.route')) : null));
          if (!open) { wrap.replaceChildren(head); return; }
          if (!rep) rep = rntReplay(res.env, res.cfg, spec());
          const sw = switchEl(say, v => { say = v; paint(); }, t('rnt.t.say'));
          const cp = h('button', { class: 'btn sm rnt-cp', onclick: () => { const sp = spec(); copyText(rntPathCode(sp.dec, sp.seed)).then(() => toast(t('rnt.copied'))); } }, icon('copy', 13), t('rnt.copy'));
          wrap.replaceChildren(head, h('div', { class: 'rnt-trwrap' }, h('div', { class: 'rnt-trbar' }, sw, cp), rntTraceBox(res.env, rep.trace, say)));
        };
        paint(); return wrap;
      };

      const certBox = res => {
        const cls = res.cert;
        const text = cls === 'complete' ? t('rnt.cert.complete.t', fmtNum(res.nodes)) : cls === 'stat' ? t('rnt.cert.stat.t', fmtNum(res.runs), res.seed) : t('rnt.cert.limited.t');
        const why = res.reasons.map(r => {
          let tx;
          if (r.code === 'choices') tx = t('rnt.why.choices', t('rnt.ch.' + (r.sites[0] || 'first')));
          else if (r.code === 'ignored') tx = t('rnt.why.ignored', r.sites.join('; '));
          else tx = t('rnt.why.' + r.code);
          return h('li', {}, tx);
        });
        if (res.growth && res.growth.length && res.reasons.some(r => r.code === 'states' || r.code === 'depth')) why.push(h('li', {}, t('rnt.why.growth', res.growth.map(g => g.name + ' (' + fmtNum(g.n) + ')').join(', '))));
        if (res.stackDepth && res.reasons.some(r => r.code === 'states' || r.code === 'depth')) why.push(h('li', {}, t('rnt.why.stack', res.stackDepth)));
        return h('div', { class: 'rnt-cert ' + cls, id: 'rnt-cert' }, icon(cls === 'complete' ? 'check' : cls === 'stat' ? 'chart' : 'alert', 20),
          h('div', { class: 'rnt-ct' }, h('div', { class: 'tt' }, t('rnt.cert.' + cls)), h('div', { class: 'tx' }, text), why.length ? h('ul', { class: 'rnt-why' }, ...why) : null));
      };

      const kindText = p => (p.kind === 'long' ? t('rnt.k.long.t') : p.kind === 'noend' ? t('rnt.k.noend.t') : p.text || '');
      const secSites = res => {
        const box = h('div', { id: 'rnt-sites' });
        if (!res.sites.length) return null;
        box.append(h('div', { class: 'bs-h' }, t('rnt.h.sites')));
        const lst = h('div', { class: 'bs-list' });
        for (const s of res.sites) {
          const block = rntBlockName(res.env, s.label);
          const head = h('div', { class: 'rnt-sh' }, h('div', { class: 'ar-rt' }, block + ' · ' + t('rnt.site.line', s.line)), h('div', { class: 'rnt-ssub' }, s.kind + (s.text ? ' · ' + s.text : '')));
          const row = h('div', { class: 'rnt-site' }, head);
          if (res.mode === 'full') row.append(h('div', { class: 'rnt-srr' }, t('rnt.site.out', s.cont ? res.cfg.samples : Math.min(s.n, res.cfg.arity)) + ' · ' + t('rnt.site.forks', fmtNum(s.forks))));
          else {
            const tot = s.counts.reduce((a, c) => a + c[1], 0), max = Math.max(1, ...s.counts.map(c => c[1]));
            const exp = !s.cont && s.n ? 100 / s.n : null;
            row.append(h('div', { class: 'rnt-srr' }, t('rnt.site.calls', fmtNum(tot)) + (exp ? ' · ' + t('rnt.site.exp', +exp.toFixed(1)) : '')));
            const bars = h('div', { class: 'rnt-bars' });
            const rows = s.counts.slice().sort((a, b) => (s.cont || s.n <= 30 ? a[0] - b[0] : b[1] - a[1])).slice(0, 30);
            for (const [b, c] of rows) {
              const lab = s.cont ? (b / 10).toFixed(1) + '–' + ((b + 1) / 10).toFixed(1) : rntValText(s, b);
              bars.append(h('div', { class: 'rnt-bar' }, h('span', { class: 'bl' }, lab), h('span', { class: 'bt' }, h('i', { style: { width: (c / max * 100).toFixed(1) + '%' } })), h('span', { class: 'bv' }, (c / tot * 100).toFixed(1) + '%')));
            }
            row.append(bars);
          }
          lst.append(row);
        }
        box.append(lst); return box;
      };

      const paintScan = (res0) => {
        const env = res0 || scanEnv;
        if (!env) {
          if (!lazyScan) return null;
          return h('div', { id: 'rnt-scan', class: 'rnt-scan' }, h('div', { class: 'bs-h' }, t('rnt.h.scan')), h('div', { class: 'rnt-hint' }, t('rnt.scan.lazy')),
            h('button', { class: 'btn sm', id: 'rnt-scan-load', type: 'button', onclick: ev => { lazyScan = false; ev.currentTarget.disabled = true; status.textContent = t('ar.prep'); requestAnimationFrame(() => setTimeout(loadScan, 0)); } }, t('rnt.scan.load')));
        }
        const rows = env.scan, bad = rows.filter(r => !r.supported && !r.ignored);
        const box = h('div', { id: 'rnt-scan', class: 'rnt-scan' });
        box.append(h('div', { class: 'bs-h' }, t('rnt.h.scan')));
        if (!rows.length) { box.append(h('div', { class: 'rnt-hint' }, t('rnt.scan.none'))); return box; }
        const tg = h('button', { class: 'btn sm', id: 'rnt-scan-tg', onclick: () => { scanOpen = !scanOpen; paintBody(); } }, scanOpen || cfg.mode === 'manual' ? t('rnt.scan.hide') : t('rnt.scan.show'));
        box.append(h('div', { class: 'rnt-scanh' }, h('span', {}, t('rnt.scan.n', rows.length) + (bad.length ? ' · ' + t('rnt.scan.bad', bad.length) : '')), cfg.mode === 'manual' ? null : tg));
        if (scanOpen || cfg.mode === 'manual') {
          if (cfg.mode === 'manual') { box.append(h('div', { class: 'rnt-hint' }, t('rnt.man.hint'))); }
          const lst = h('div', { class: 'bs-list' });
          rows.forEach((r, i) => {
            const key = r.file + ':' + r.line + ':' + r.call;
            const head = h('div', { class: 'rnt-sh' }, h('div', { class: 'ar-rt' }, rntBlockName(env, r.label) + ' · ' + t('rnt.site.line', r.line)),
              h('div', { class: 'rnt-ssub' }, r.text), r.supported ? (r.n ? h('div', { class: 'rnt-srr' }, t('rnt.scan.n.v', r.n)) : null) : h('div', { class: 'rnt-srr rnt-bad' }, r.ignored ? t('rnt.scan.seed') : t('rnt.scan.unsup')));
            const row = h('div', { class: 'rnt-site' }, head);
            if (cfg.mode === 'manual' && r.supported) {
              const inp = h('input', { class: 'inp rnt-mi', type: 'text', value: RNT_MAN.forced[key] || '', placeholder: t('rnt.man.ph'), id: 'rnt-mi-' + i, spellcheck: 'false', 'data-key': key, 'aria-label': r.text });
              inp.addEventListener('input', () => { RNT_MAN.forced[key] = inp.value; });
              row.append(inp);
            }
            lst.append(row);
          });
          box.append(lst);
        }
        return box;
      };

      const paintBody = () => {
        body.replaceChildren();
        const sc = paintScan(shown && shown.res ? shown.res.env : null);
        if (cfg.mode === 'manual') {
          if (sc) body.append(sc);
          const ta = h('textarea', { class: 'ta rnt-paste', id: 'rnt-paste', rows: 2, spellcheck: 'false', placeholder: '{"seed":123,"m":[0,1],"r":[2,4]}', 'aria-label': t('rnt.man.paste') });
          ta.value = RNT_MAN.paste || ''; ta.addEventListener('input', () => { RNT_MAN.paste = ta.value; });
          body.append(h('div', { class: 'bs-h' }, t('rnt.man.paste')), h('div', { class: 'rnt-hint' }, t('rnt.man.paste.h')), ta);
          if (manualOut) body.append(manualOut); return;
        }
        if (!shown) { if (sc) body.append(sc); return; }
        const res = shown.res;
        if (res.mode !== cfg.mode) { if (sc) body.append(sc); return; }
        if (shown.ver !== String(DATA_VER)) body.append(h('div', { class: 'bs-hint warn' }, icon('alert', 15), t('ar.stale')));
        body.append(certBox(res));
        const full = res.mode === 'full', env = res.env;
        const cards = h('div', { class: 'bs-cards', id: 'rnt-cards' });
        if (full) {
          cards.append(card('', t('rnt.c.states'), fmtNum(res.nodes), null, 'rnt-c-states'), card('', t('rnt.c.edges'), fmtNum(res.edges)), card('', t('rnt.c.merged'), fmtNum(res.merged)), card('', t('rnt.c.depth'), t('rnt.c.depth.v', res.depth)));
        } else {
          const tm = res.terms;
          cards.append(card('', t('rnt.c.runs'), fmtNum(res.runs), null, 'rnt-c-runs'), card('', t('rnt.c.len'), t('rnt.c.len.v', +res.lenAvg.toFixed(1)), t('rnt.c.len.s', res.lenMin, res.lenMax, res.lenP95)),
            card(tm.error + tm.loop + tm.long ? 'warn' : '', t('rnt.c.term'), t('rnt.c.term.v', fmtNum(tm.end)), t('rnt.c.term.s', tm.error, tm.loop, tm.long)));
        }
        const inList = new Set(env.endingsData.list.map(x => x.key)), nEnd = res.ends.filter(e => inList.has(e.key)).length;
        cards.append(card(res.ends.length ? '' : (res.endsTotal ? 'warn' : ''), t('rnt.c.ends'), t('rnt.c.of', nEnd, res.endsTotal), res.ends.length > nEnd ? t('rnt.c.ends.x', res.ends.length - nEnd) : null), card('', t('rnt.c.blocks'), t('rnt.c.of', nodeIdsOf(res).length, res.nBlocks)),
          card('', t('rnt.c.time'), (res.ms < 1000 ? t('rnt.c.ms.lt') : t('rnt.c.ms', +(res.ms / 1000).toFixed(1)))));
        body.append(cards);
        if (env.prof) { const ps = env.startMid; body.append(h('div', { class: 'bs-hint', id: 'rnt-prof-note' }, icon('info', 15), t('rnt.prof.note', tpName(env.prof), ps ? t('tp.pl.s.b', env.startTitle) : t('tp.pl.s.g')))); }

        // найденное
        body.append(h('div', { class: 'bs-h' }, t('rnt.h.found')));
        const found = h('div', { class: 'bs-list', id: 'rnt-found' });
        const counts = res.problems.length + (res.trap ? 1 : 0);
        if (res.trap) {
          const tr = res.trap, names = tr.blocks.map(b => env.blockTitle(b)).slice(0, 6);
          const tx = h('div', {}, h('span', { class: 'rnt-k rnt-k-trap' }, t('rnt.k.trap')), ' ', t('rnt.k.trap.t', fmtNum(tr.count)) + (tr.dead ? ' ' + t('rnt.k.trap.dead') : '') + (names.length ? ' ' + t('rnt.k.trap.blocks', names.join(', ')) : ''));
          found.append(routeRow('rnt-trap', tx, '', () => ({ dec: rntDecOf(tr.path), seed: res.cfg.seed }), res));
        }
        const order = { error: 0, loop: 1, long: 2, warn: 3, deadmenu: 4, noend: 5 };
        for (const p of res.problems.slice().sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9))) {
          const tx = h('div', {}, h('span', { class: 'rnt-k rnt-k-' + p.kind }, t('rnt.k.' + p.kind)), ' ', kindText(p));
          const right = (p.count > 1 ? t('rnt.n.times', fmtNum(p.count)) : '') + (p.run != null ? (p.count > 1 ? ' · ' : '') + t('rnt.p.run', p.run + 1) : '');
          found.append(routeRow('rnt-p-' + p.kind, tx, right, () => (full ? { dec: rntDecOf(p.path), seed: res.cfg.seed } : { dec: p.dec, seed: rntMix(res.cfg.seed, p.run) }), res));
        }
        if (!counts) found.append(h('div', { class: 'rnt-ok', id: 'rnt-none' }, icon('check', 15), t('rnt.none.' + res.cert, fmtNum(res.runs || 0))));
        body.append(found);

        // концовки
        if (res.endsTotal || res.ends.length) {
          body.append(h('div', { class: 'bs-h' }, t('rnt.h.ends')));
          const lst = h('div', { class: 'bs-list', id: 'rnt-ends' });
          for (const e of res.ends) {
            const right = full ? t('rnt.ends.dec', e.len) : t('rnt.ends.share', +(e.share * 100).toFixed(1), fmtNum(e.count));
            lst.append(routeRow('', e.title, right, () => (full ? { dec: rntDecOf(e.path), seed: res.cfg.seed } : { dec: e.ex.dec, seed: rntMix(res.cfg.seed, e.ex.run) }), res));
          }
          body.append(lst);
          if (res.endsMissing.length) body.append(h('div', { class: 'bs-hint warn', id: 'rnt-ends-miss' }, icon('alert', 15), t(full ? (res.cert === 'complete' ? 'rnt.ends.miss.full' : 'rnt.ends.miss.part') : 'rnt.ends.miss.stat', res.endsMissing.map(x => x.title).join(', '))));
        }
        // недостижимые блоки
        const seen = new Set(nodeIdsOf(res)), lost = env.blockIds.filter(id => !seen.has(id));
        if (lost.length && !env.startMid) body.append(h('div', { class: 'bs-hint warn', id: 'rnt-lost' }, icon('alert', 15), h('span', {}, t('rnt.h.blocks') + ': ' + lost.map(id => env.blockTitle(id)).slice(0, 12).join(', ') + (lost.length > 12 ? '…' : '') + '. ' + t(full ? (res.cert === 'complete' ? 'rnt.blocks.full' : 'rnt.blocks.part') : 'rnt.blocks.stat'), ' ', h('button', { class: 'btn sm', onclick: () => showMap(lost) }, t('rnt.blocks.map')))));
        const ss = secSites(res); if (ss) body.append(ss);
        if (res.unsup.length) {
          body.append(h('div', { class: 'bs-h' }, t('rnt.h.unsup')), h('div', { class: 'rnt-hint' }, t('rnt.unsup.note')));
          const lst = h('div', { class: 'bs-list', id: 'rnt-unsup' });
          for (const r of res.unsup.slice(0, 30)) lst.append(h('div', { class: 'rnt-site' }, h('div', { class: 'rnt-sh' }, h('div', { class: 'ar-rt' }, rntBlockName(env, r.label) + ' · ' + t('rnt.site.line', r.line)), h('div', { class: 'rnt-ssub' }, r.text))));
          body.append(lst);
        }
        if (res.warns.length) body.append(h('div', { class: 'bs-hint' }, icon('info', 15), t('rnt.h.warns') + ': ' + res.warns.slice(0, 6).join('; ')));
        if (sc) body.append(sc);
        body.append(h('div', { class: 'bs-foot' }, t('rnt.foot')));
      };

      let manualOut = null;
      const loadScan = () => { rntEnvNow(cfg, null).then(env => { if (m.closed) return; scanEnv = env; if (!running) status.textContent = ''; paintBody(); }).catch(() => { if (!m.closed && !running) status.textContent = ''; }); };

      const go = async () => {
        if (running) { cancel = true; return; }
        running = true; cancel = false; status.textContent = '';
        const stopBtn = cfg.mode === 'manual' ? null : goBtn; if (stopBtn) stopBtn.replaceChildren(icon('x', 15), t('rnt.stop'));
        try {
          flushHistory();
          const ui = { status: s => { status.textContent = s; }, cancelled: () => cancel || m.closed };
          const env = await rntEnvNow(cfg, ui); scanEnv = env;
          const c = Object.assign({}, cfg);
          if (c.mode === 'full' && c.choices === 'rnd') c.choices = 'all';
          if (c.mode !== 'full' && c.choices === 'all') c.choices = 'rnd';
          if (c.mode === 'full') { shown = { ver: String(DATA_VER), res: await rntExplore(env, c, ui) }; RNT_LAST = shown; }
          else if (c.mode === 'stat') { shown = { ver: String(DATA_VER), res: await rntSimulate(env, c, ui) }; RNT_LAST = shown; }
          else {
            const forced = {};
            for (const k in RNT_MAN.forced) { const v = String(RNT_MAN.forced[k] || '').split(/[\s,;]+/).filter(Boolean); if (v.length) forced[k] = v; }
            let spec = { forced, seed: c.seed };
            const pc = String(RNT_MAN.paste || '').trim();
            if (pc) { const d = rntPathParse(pc); if (!d) throw new Error(t('rnt.man.paste.bad')); spec = { dec: d.dec, seed: d.seed != null ? d.seed : c.seed }; }
            const rep = rntReplay(env, c, spec);
            const sum = rep.term === 'end' ? (rep.ends.length ? t('rnt.man.end', rep.ends.map(k => { const i = env.endingsData.list.find(x => x.key === k); return i ? i.title : k; }).join(', ')) : t('rnt.man.noend')) : t('rnt.man.err', t('rnt.k.' + rep.term));
            manualOut = h('div', { id: 'rnt-man-out', class: 'rnt-manout' }, h('div', { class: 'bs-h' }, t('rnt.man.res', c.seed)), h('div', { class: 'rnt-ok' }, icon(rep.term === 'end' ? 'check' : 'alert', 15), sum), rntTraceBox(env, rep.trace, true));
          }
          status.textContent = '';
          if (!m.closed) paintBody();
        } catch (e) { status.textContent = ''; if (!m.closed) body.replaceChildren(h('div', { class: 'bs-hint warn' }, icon('alert', 15), String((e && e.message) || e))); }
        running = false; if (!m.closed) goBtn.replaceChildren(icon('zap', 15), t(shown && cfg.mode !== 'manual' ? 'rnt.again' : 'rnt.go'));
      };
      paintTop(); paintBody(); if (!lazyScan) loadScan();
      if (shown && cfg.mode !== 'manual') goBtn.replaceChildren(icon('zap', 15), t('rnt.again'));
      return h('div', { class: 'm-wrap bs-wrap' }, modalHead(t('rnt.title'), m), top, body);
    }
  });
}
