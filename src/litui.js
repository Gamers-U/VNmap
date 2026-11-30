'use strict';
/* ====== Окно «Литературный анализ» (1.7.33) ======
   Девять вкладок: слова, словосочетания, повторы рядом, одинаковые и похожие предложения, длина, диалоги и повествование, герои, знаки препинания,
   конструкции и свои правила. Сверху область анализа: весь проект, одна ветка или выбранные блоки; все говорящие или один герой; всё, повествование
   или реплики; оригинал или язык перевода. Слева список, справа места в тексте (нажатие открывает строку в скрипте). Любое слово, фразу, предложение
   или правило можно исключить из анализа (список исключений общий для проекта, вернуть можно в любой момент). Программа ничего не считает ошибкой.
   Подсчёт и хранение: litcore.js. */

Object.assign(D, {
  'la.btn': ['Литературный анализ…', 'Text analysis…'],
  'la.title': ['Литературный анализ текста', 'Text analysis'],
  'la.intro': ['Подсчёт без нейросети: слова, повторы, предложения, длина, речь героев. Это данные, а не оценка: повтор бывает приёмом, поэтому ничего не помечается ошибкой, решение за вами.', 'Counting without a neural network: words, repeats, sentences, length, how characters speak. This is data, not a verdict: a repeat can be a device, so nothing is marked as an error. The decision is yours.'],
  'la.sc.all': ['Весь проект', 'Whole project'], 'la.sc.branch': ['Одна ветка', 'One branch'], 'la.sc.nodes': ['Выбранные блоки', 'Chosen blocks'],
  'la.sc.pick': ['Блоки: {0}…', 'Blocks: {0}…'],
  'la.f.who': ['Все говорящие', 'All speakers'],
  'la.f.kind.all': ['Всё', 'All'], 'la.f.kind.nar': ['Повествование', 'Narration'], 'la.f.kind.say': ['Реплики', 'Dialogue'],
  'la.f.orig': ['Оригинал', 'Original'],
  'la.excl': ['Исключено: {0}', 'Excluded: {0}'], 'la.excl.tip': ['Слова, фразы, предложения и правила, которые вы убрали из анализа. Отсюда их можно вернуть.', 'Words, phrases, sentences and rules you removed from the analysis. You can bring them back here.'],
  'la.set': ['Настройки', 'Settings'], 'la.export': ['Выгрузить', 'Export'],
  'la.tab.words': ['Слова', 'Words'], 'la.tab.phr': ['Фразы', 'Phrases'], 'la.tab.close': ['Рядом', 'Close repeats'], 'la.tab.sent': ['Предложения', 'Sentences'],
  'la.tab.len': ['Длина', 'Length'], 'la.tab.bal': ['Диалоги', 'Dialogue'], 'la.tab.chars': ['Герои', 'Characters'], 'la.tab.punct': ['Знаки', 'Punctuation'], 'la.tab.rules': ['Конструкции', 'Constructions'],
  'la.tab.words.t': ['Какие слова встречаются чаще всего. Формы слова («тень, тени, тенью») считаются вместе.', 'Which words occur most often. Forms of a word are counted together.'],
  'la.tab.phr.t': ['Цепочки из 2–6 слов, которые повторяются в разных местах.', 'Chains of 2–6 words that repeat in different places.'],
  'la.tab.close.t': ['Одно и то же слово два раза почти подряд.', 'The same word twice within a short stretch.'],
  'la.tab.sent.t': ['Одинаковые предложения и очень похожие друг на друга.', 'Identical sentences and sentences very much alike.'],
  'la.tab.len.t': ['Длина предложений и реплик, длинные места и цепочки коротких предложений.', 'Length of sentences and lines, long spots and runs of short sentences.'],
  'la.tab.bal.t': ['Сколько текста приходится на повествование, на реплики и на выборы.', 'How much text is narration, dialogue and choices.'],
  'la.tab.chars.t': ['Словарь и манера речи каждого героя, сравнение героев.', 'Each character\'s vocabulary and manner of speech, comparing characters.'],
  'la.tab.punct.t': ['Как часто встречаются знаки препинания.', 'How often punctuation marks occur.'],
  'la.tab.rules.t': ['Готовые конструкции и ваши правила поиска со своим порогом.', 'Ready-made constructions and your own search rules with your own threshold.'],
  'la.q': ['Найти в списке', 'Search the list'], 'la.busy': ['Считаю…', 'Counting…'],
  'la.none': ['Ничего не найдено. Измените область, настройки или поиск.', 'Nothing found. Change the scope, settings or search.'],
  'la.empty': ['В выбранной области нет текста. Проверьте область и язык.', 'There is no text in the chosen scope. Check the scope and the language.'],
  'la.more': ['Показать ещё', 'Show more'],
  'la.pick': ['Выберите строку слева, чтобы увидеть места в тексте.', 'Choose a row on the left to see the places in the text.'],
  'la.open': ['Открыть эту строку в скрипте', 'Open this line in the script'], 'la.line': ['строка {0}', 'line {0}'],
  'la.places': ['Показано мест: {0} из {1}', 'Places shown: {0} of {1}'],
  'la.dist': ['через {0}', 'after {0}'],
  'la.dist.w': [['{0} слово', '{0} слова', '{0} слов'], ['{0} word', '{0} words']],
  'la.col.word': ['Слово', 'Word'], 'la.col.phrase': ['Фраза', 'Phrase'], 'la.col.n': ['Раз', 'Times'], 'la.col.per': ['На 1000', 'Per 1000'], 'la.col.blocks': ['Блоков', 'Blocks'],
  'la.col.len': ['Слов', 'Words'], 'la.col.pairs': ['Пар', 'Pairs'], 'la.col.min': ['Ближе всего', 'Closest'], 'la.col.sent': ['Предложение', 'Sentence'], 'la.col.cnt': ['Мест', 'Spots'],
  'la.col.who': ['Герой', 'Character'], 'la.col.lines': ['Реплик', 'Lines'], 'la.col.avg': ['Предл.', 'Sent.'], 'la.col.div': ['Разнообр.', 'Variety'],
  'la.col.sign': ['Знак', 'Mark'], 'la.col.rule': ['Конструкция', 'Construction'], 'la.col.state': ['Порог', 'Limit'],
  'la.forms': ['Формы: {0}', 'Forms: {0}'],
  'la.sum.words': ['{0} слов в тексте · разных: {1} · в списке: {2} · исключённые формы скрыты: {3}', '{0} words in the text · distinct: {1} · listed: {2} · excluded forms hidden: {3}'],
  'la.sum.phr': ['{0} слов в тексте · цепочек в списке: {1}', '{0} words in the text · chains listed: {1}'],
  'la.sum.close': ['Слово повторяется не дальше чем через {0} слов, имена и служебные слова не считаются. Слов: {1}.', 'The word repeats within {0} words; names and function words are not counted. Words: {1}.'],
  'la.sum.sent': ['Предложений: {0} · одинаковых групп: {1} · похожих групп: {2}', 'Sentences: {0} · identical groups: {1} · similar groups: {2}'],
  'la.sum.punct': ['{0} слов в тексте · реплик: {1}', '{0} words in the text · lines: {1}'],
  'la.sum.rules': ['{0} слов в тексте · правил: {1}', '{0} words in the text · rules: {1}'],
  'la.sub.same': ['Одинаковые', 'Identical'], 'la.sub.like': ['Похожие', 'Similar'],
  'la.sub.note': ['Похожими считаются предложения, у которых совпадает не меньше {0}% значимых слов.', 'Sentences count as similar when at least {0}% of their meaningful words match.'],
  'la.a.excl.w': ['Исключить слово', 'Exclude the word'], 'la.a.excl.p': ['Исключить фразу', 'Exclude the phrase'], 'la.a.excl.s': ['Исключить предложение', 'Exclude the sentence'],
  'la.a.excl.c': ['Скрыть конструкцию', 'Hide the construction'],
  'la.a.excl.w.t': ['Слово со всеми формами уйдёт из слов, фраз, повторов рядом и вкладки «Герои». Вернуть можно в списке исключений.', 'The word with all its forms leaves words, phrases, close repeats and the Characters tab. You can bring it back from the exclusion list.'],
  'la.excl.done': ['Исключено: {0}', 'Excluded: {0}'], 'la.excl.back': ['Вернуть', 'Undo'],
  'la.excl.full': ['В списке исключений уже {0} пунктов, больше нельзя.', 'The exclusion list already has {0} items, no more can be added.'],
  'la.ex.title': ['Исключено из анализа', 'Excluded from the analysis'], 'la.ex.none': ['Пока ничего не исключено.', 'Nothing is excluded yet.'],
  'la.ex.k.w': ['слово', 'word'], 'la.ex.k.p': ['фраза', 'phrase'], 'la.ex.k.s': ['предложение', 'sentence'], 'la.ex.k.c': ['конструкция', 'construction'],
  'la.ex.back': ['Вернуть', 'Restore'], 'la.ex.all': ['Вернуть всё', 'Restore all'],
  'la.ex.all.q': ['Вернуть всё исключённое в анализ?', 'Bring everything excluded back into the analysis?'],
  'la.ai': ['Спросить ИИ', 'Ask AI'], 'la.ai.t': ['Откроет окно кода с чатом ИИ и спросит, как этот повтор выглядит в контексте. Уйдут только несколько выдержек из текста; что именно, будет видно в чате.', 'Opens the code window with the AI chat and asks how this repeat looks in context. Only a few excerpts are sent; the chat shows exactly what.'],
  'la.ai.q': ['Вот места в тексте новеллы, где повторяется «{0}». Оцени, как это читается: это выглядит как осознанный приём или как случайный повтор, где он режет слух и где уместен. Текст не переписывай, ответь коротко по пунктам.', 'These are places in a visual novel where "{0}" repeats. Say how it reads: does it look like a deliberate device or an accidental repeat, where it grates and where it fits. Do not rewrite the text; answer briefly in points.'],
  'la.ai.item': ['Места: {0}', 'Places: {0}'],
  /* настройки */
  'la.s.title': ['Настройки анализа', 'Analysis settings'],
  'la.s.stop': ['Не считать служебные слова и имена героев (и, в, на, не, он…)', 'Skip function words and character names (the, a, of, he…)'],
  'la.s.merge': ['Считать формы слова вместе (тень, тени, тенью)', 'Count forms of a word together'],
  'la.s.min': ['Показывать, если повторов не меньше', 'Show when repeated at least'], 'la.s.minLen': ['Не считать слова короче (букв)', 'Ignore words shorter than (letters)'],
  'la.s.win': ['«Рядом»: повтор не дальше чем через (слов)', '"Close": repeat within (words)'],
  'la.s.sl': ['Длинное предложение от (слов)', 'Long sentence from (words)'], 'la.s.pl': ['Длинная реплика от (слов)', 'Long line from (words)'],
  'la.s.sentMin': ['Предложения короче (слов) не сравнивать', 'Do not compare sentences shorter than (words)'],
  'la.s.sim': ['Похожие предложения: совпадение не меньше (%)', 'Similar sentences: match at least (%)'],
  'la.s.reset': ['Вернуть обычные значения', 'Reset to defaults'], 'la.s.close': ['Готово', 'Done'],
  'la.s.note': ['Настройки хранятся на этом устройстве. Исключения и свои правила хранятся в проекте и видны всей команде.', 'Settings are kept on this device. Exclusions and your own rules are stored in the project and shared with the team.'],
  /* блоки */
  'la.b.title': ['Выбрать блоки для анализа', 'Choose blocks to analyse'], 'la.b.all': ['Все', 'All'], 'la.b.none': ['Никакие', 'None'], 'la.b.ok': ['Готово', 'Done'], 'la.b.q': ['Найти блок', 'Find a block'],
  /* длина */
  'la.len.sents': ['Предложений', 'Sentences'], 'la.len.avg': ['В среднем слов', 'Average words'], 'la.len.med': ['Медиана', 'Median'], 'la.len.p90': ['90% короче', '90% are shorter'], 'la.len.max': ['Самое длинное', 'Longest'],
  'la.len.lines': ['Реплик и абзацев', 'Lines and paragraphs'], 'la.len.lavg': ['В среднем слов в реплике', 'Average words per line'], 'la.len.lmed': ['Медиана реплики', 'Median line'],
  'la.len.hist': ['Предложения по длине (слов)', 'Sentences by length (words)'],
  'la.len.long.s': ['Длинные предложения (от {0} слов): {1}', 'Long sentences ({0}+ words): {1}'], 'la.len.long.l': ['Длинные реплики (от {0} слов): {1}', 'Long lines ({0}+ words): {1}'],
  'la.len.runs': ['Цепочки коротких предложений подряд (от 4, по 3 слова и меньше): {0}', 'Runs of short sentences in a row (4 or more, up to 3 words each): {0}'],
  'la.len.run': ['{0} коротких подряд', '{0} short ones in a row'], 'la.len.w': ['{0} сл.', '{0} w.'],
  'la.len.none': ['Таких мест нет.', 'None found.'],
  /* баланс */
  'la.bal.nar': ['Повествование', 'Narration'], 'la.bal.say': ['Реплики', 'Dialogue'], 'la.bal.cho': ['Выборы', 'Choices'],
  'la.bal.tot': ['Всего слов: {0}', 'Words in total: {0}'], 'la.bal.br': ['По веткам', 'By branch'], 'la.bal.bl': ['По блокам (в порядке чтения)', 'By block (in reading order)'], 'la.bal.who': ['Кто сколько говорит', 'Who says how much'],
  'la.bal.share': ['реплик: {0}%', 'dialogue: {0}%'],
  /* герои */
  'la.ch.narr': ['Рассказчик', 'Narrator'],
  'la.ch.words': ['Слов', 'Words'], 'la.ch.uniq': ['Разных слов', 'Distinct words'], 'la.ch.div': ['Разнообразие', 'Variety'], 'la.ch.avgS': ['Слов в предложении', 'Words per sentence'], 'la.ch.avgL': ['Слов в реплике', 'Words per line'],
  'la.ch.q': ['«?» на 1000 слов', '"?" per 1000 words'], 'la.ch.ex': ['«!» на 1000 слов', '"!" per 1000 words'], 'la.ch.ell': ['«…» на 1000 слов', '"…" per 1000 words'], 'la.ch.dash': ['Тире на 1000 слов', 'Dashes per 1000 words'],
  'la.ch.top': ['Чаще всего говорит', 'Says most often'], 'la.ch.dist': ['Больше, чем остальные', 'More than the others'], 'la.ch.only': ['Слов (от 3 раз), которые больше никто не говорит: {0}', 'Words (3+ times) nobody else says: {0}'],
  'la.ch.cmp': ['Сравнить с…', 'Compare with…'], 'la.ch.cmp.none': ['не сравнивать', 'do not compare'],
  'la.ch.sim': ['Схожесть словаря: {0}%', 'Vocabulary similarity: {0}%'],
  'la.ch.both': ['Общие частые слова', 'Common frequent words'], 'la.ch.only1': ['Только у «{0}»', 'Only for "{0}"'],
  'la.ch.hint': ['Нажмите на слово, чтобы увидеть, где оно встречается.', 'Click a word to see where it occurs.'],
  'la.ch.few': ['Слов у героя мало, цифры ориентировочные.', 'The character has few words, so the figures are rough.'],
  'la.ch.vocab': ['Словарь без служебных слов', 'Vocabulary without function words'],
  /* знаки */
  'la.p.comma': ['запятая', 'comma'], 'la.p.dot': ['точка', 'full stop'], 'la.p.excl': ['восклицательный знак', 'exclamation mark'], 'la.p.quest': ['вопросительный знак', 'question mark'],
  'la.p.ell1': ['многоточие «…» (один символ)', 'ellipsis "…" (one character)'], 'la.p.ell3': ['многоточие из трёх точек', 'ellipsis of three dots'], 'la.p.qe': ['«?!» и «!?»', '"?!" and "!?"'],
  'la.p.dashm': ['длинное тире «—»', 'em dash'], 'la.p.dashn': ['среднее тире «–»', 'en dash'], 'la.p.dashh': ['дефис с пробелами', 'hyphen with spaces'], 'la.p.colon': ['двоеточие', 'colon'],
  'la.p.semi': ['точка с запятой', 'semicolon'], 'la.p.paren': ['скобки', 'brackets'], 'la.p.guil': ['кавычки-ёлочки', 'guillemets'], 'la.p.quot': ['прямые кавычки', 'straight quotes'],
  'la.p.low': ['кавычки-лапки', 'curly quotes'], 'la.p.apos': ['апостроф', 'apostrophe'],
  'la.p.note.ell': ['Многоточие встречается в двух видах: «…» ({0}) и «...» ({1}). Это не ошибка, но в одной книге обычно выбирают один.', 'The ellipsis occurs in two forms: "…" ({0}) and "..." ({1}). Not an error, but a book usually keeps to one.'],
  'la.p.note.end': ['Реплик без знака в конце: {0}.', 'Lines without a closing mark: {0}.'],
  /* конструкции */
  'la.r.new': ['Новое правило', 'New rule'], 'la.r.edit': ['Изменить', 'Edit'], 'la.r.del': ['Удалить правило', 'Delete the rule'], 'la.r.del.q': ['Удалить правило «{0}»?', 'Delete the rule "{0}"?'],
  'la.r.mine': ['Ваши правила', 'Your rules'], 'la.r.ready': ['Готовые конструкции', 'Ready-made constructions'],
  'la.r.over': ['выше вашего порога', 'above your limit'], 'la.r.limit': ['до {0}', 'up to {0}'], 'la.r.nolimit': ['без порога', 'no limit'],
  'la.r.bad': ['Выражение неверное', 'The expression is invalid'], 'la.r.off': ['выключено', 'off'],
  'la.r.top': ['Больше всего в блоках: {0}', 'Most in blocks: {0}'],
  'la.r.dlg': ['Правило поиска', 'Search rule'], 'la.r.name': ['Название', 'Name'], 'la.r.name.ph': ['например: «слишком часто тень»', 'e.g. "shadow too often"'],
  'la.r.kind': ['Как искать', 'How to search'],
  'la.r.k.word': ['Слова (с любыми окончаниями)', 'Words (any endings)'], 'la.r.k.phrase': ['Фраза (слова подряд)', 'Phrase (words in a row)'], 'la.r.k.pattern': ['Шаблон со звёздочкой', 'Pattern with a star'], 'la.r.k.regex': ['Регулярное выражение', 'Regular expression'],
  'la.r.pat': ['Что искать', 'What to find'],
  'la.r.h.word': ['Слова через запятую: тень, будто. У слова подбираются окончания; «=тень» ищет точно эту форму.', 'Words separated by commas: shadow, as if. Endings are matched; "=shadow" finds exactly that form.'],
  'la.r.h.phrase': ['Слова подряд: как будто', 'Words in a row: as if'],
  'la.r.h.pattern': ['«*» заменяет от 1 до 6 любых слов: не * а *. Запятые не учитываются.', '"*" stands for 1 to 6 words: not * but *. Commas are ignored.'],
  'la.r.h.regex': ['Для тех, кто знает регулярные выражения; регистр не важен.', 'For those who know regular expressions; case does not matter.'],
  'la.r.max': ['Порог: не больше раз на 1000 слов (пусто — без порога)', 'Limit: no more than times per 1000 words (empty = no limit)'],
  'la.r.test': ['В выбранной области найдено мест: {0}', 'Spots found in the chosen scope: {0}'], 'la.r.save': ['Сохранить', 'Save'],
  'la.r.full': ['Правил уже {0}, больше нельзя.', 'There are already {0} rules, no more can be added.'],
  'la.r.empty': ['Укажите, что искать.', 'Enter what to look for.'],
  'la.foot': ['Данные считаются по тексту реплик проекта, без нейросети. Исключения и свои правила общие для проекта, остальное хранится на этом устройстве.', 'Figures are counted from the project\'s lines, without a neural network. Exclusions and your own rules are shared in the project; everything else stays on this device.'],
  'la.exp.done': ['Выгружено строк: {0}', 'Rows exported: {0}'], 'la.exp.none': ['На этой вкладке нечего выгружать.', 'Nothing to export on this tab.'],
  'la.title.exp': ['Литературный анализ', 'Text analysis'],
  'la.exp.csv': ['Таблица CSV', 'CSV table'], 'la.exp.xlsx': ['Таблица Excel (.xlsx)', 'Excel table (.xlsx)'],
});

const LAS = { tab: 'words', mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '', q: '', sub: 'same', sel: {}, cmp: '', word: '' };       // последние настройки окна (на время сеанса)
const LA_TABS = ['words', 'phr', 'close', 'sent', 'len', 'bal', 'chars', 'punct', 'rules'];
const LA_PAGE = 200;
let LA_RES = new Map();

const laPer = x => String(x).replace('.', S.lang === 'ru' ? ',' : '.');
const laShort = (s, n) => { s = String(s == null ? '' : s).replace(/\s+/g, ' '); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
/** Область анализа из выбора в окне; неверные ссылки (удалённая ветка, язык) сбрасываются. */
function laScope() {
  if (LAS.mode === 'branch' && !brBranches().some(b => b.id === LAS.branch)) { LAS.mode = 'all'; LAS.branch = ''; }
  LAS.nodes = LAS.nodes.filter(id => P.nodes.some(n => n.id === id));
  if (LAS.mode === 'nodes' && !LAS.nodes.length) LAS.mode = 'all';
  if (LAS.lang && !((P.tl && P.tl.langs) || []).some(l => l.id === LAS.lang)) LAS.lang = '';
  return { mode: LAS.mode, branch: LAS.branch, nodes: LAS.nodes.slice(), who: LAS.who, kind: LAS.kind, lang: LAS.lang };
}
/** Результат вкладки; считается один раз, пока не изменились область, настройки, исключения и проект. */
function laGet(tab, sc, cfg) {
  const key = tab + '|' + litScopeKey(sc) + '|' + DATA_VER + '|' + JSON.stringify(cfg) + '|' + JSON.stringify(P.lit || null);
  if (LA_RES.has(key)) return LA_RES.get(key);
  if (LA_RES.size > 24) LA_RES.clear();
  let r;
  if (tab === 'words') r = litWords(sc, cfg); else if (tab === 'phr') r = litPhrases(sc, cfg); else if (tab === 'close') r = litClose(sc, cfg);
  else if (tab === 'sent') r = litSentences(sc, cfg); else if (tab === 'len') r = litLength(sc, cfg); else if (tab === 'bal') r = litBalance(sc);
  else if (tab === 'chars') r = litChars(sc, cfg); else if (tab === 'punct') r = litPunct(sc); else r = litRules(sc);
  LA_RES.set(key, r); return r;
}

/* ---------- общие части ---------- */
const laBar = (parts, cls) => h('div', { class: 'la-bar ' + (cls || '') }, ...parts.filter(p => p.v > 0).map(p => h('i', { class: p.c, style: { flexGrow: String(p.v) }, 'data-tip': p.tip || null })));
function laOccEl(o, m, noWho) {
  const c = o.who ? rtChar(o.who) : null;
  return h('div', { class: 'la-o', 'data-nid': o.nid },
    h('button', { class: 'rt-blk la-o-at', 'data-tip': t('la.open'), onclick: () => { m.close(); palOpenLine(o.nid, o.fid, o.li, o.lead); } }, h('span', { class: 'b1' }, o.block), h('span', { class: 'b2' }, t('la.line', o.line))),
    h('div', { class: 'la-o-t' },
      !noWho && o.who ? h('b', { class: 'la-o-w' }, h('i', { class: 'rt-dot', style: { background: c ? 'var(--c-' + c.color + ')' : 'var(--text3)' } }), rtWhoName(o.who) + ': ') : null,
      o.snip.pre, h('mark', { class: 'la-mk' }, o.snip.hit), o.snip.post));
}
function laOccList(occ, n, m, noWho) {
  const box = h('div', { class: 'la-occ' });
  for (const o of occ) box.append(laOccEl(o, m, noWho));
  if (n > occ.length) box.append(h('div', { class: 'hint la-more' }, t('la.places', occ.length, n)));
  return box;
}
const laOccText = o => '[' + o.block + ', ' + t('la.line', o.line) + '] ' + (o.who ? rtWhoName(o.who) + ': ' : '') + o.snip.pre + o.snip.hit + o.snip.post;
function laDetHead(c, title, sub, actions) {
  return h('div', { class: 'la-dh' }, h('div', { class: 'la-dt' }, h('b', title), sub ? h('span', { class: 'hint' }, sub) : null), h('div', { class: 'la-da' }, ...actions.filter(Boolean)));
}
/** Кнопка «Исключить …»: пишет исключение в проект и даёт его отменить. */
function laExclBtn(c, kind, value, label) {
  return h('button', { class: 'btn sm la-excl', 'data-tip': kind === 'w' ? t('la.a.excl.w.t') : null, onclick: () => {
    if (!litExclude(kind, value, label)) { toast(t('la.excl.full', LIT_MAX_EXCL), 4200); return; }
    toastAct(t('la.excl.done', laShort(label, 40)), t('la.excl.back'), () => { litRestore(kind, value); c.refresh(); });
    c.refresh();
  } }, icon('x', 13), h('span', t('la.a.excl.' + kind)));
}
function laAiBtn(c, label, occ, n) {
  if (typeof aiReady !== 'function' || !aiReady() || typeof aiAskError !== 'function' || !occ.length) return null;
  return h('button', { class: 'btn sm la-ai', id: 'la-ai', 'data-tip': t('la.ai.t'), onclick: () => {
    const pick = occ.slice(0, 10);
    aiAskError({ q: t('la.ai.q', laShort(label, 80)), items: [{ id: 'ctx', label: t('la.ai.item', pick.length + (n > pick.length ? '/' + n : '')), title: 'Места в тексте, где повторяется «' + label + '»', lang: '', text: pick.map(laOccText).join('\n'), on: true }], on: { proj: false }, noFile: true });
  } }, icon('wand', 13), h('span', t('la.ai')));
}

/** Список слева и места справа. cols: [{ t, w }], items → mk(item) = { key, cells, hay }; detail(item, box) заполняет правую часть. */
function laMaster(c, cols, items, mk, detail, o) {
  o = o || {};
  const toks = palToks(LAS.q), rows = items.map(it => Object.assign(mk(it), { it })).filter(r => !toks.length || toks.every(k => (r.hay || '').includes(k)));
  const tpl = cols.map(x => x.w || 'auto').join(' ');
  c.list.replaceChildren(h('div', { class: 'la-r la-hd', style: { gridTemplateColumns: tpl } }, ...cols.map(x => h('div', { class: x.num ? 'num' : '' }, x.t))));
  if (!rows.length) { c.list.append(h('div', { class: 'rt-empty la-empty' }, o.empty || t('la.none'))); c.det.replaceChildren(); return rows; }
  let sel = LAS.sel[LAS.tab + (o.sub || '')]; if (!rows.some(r => r.key === sel)) sel = null;
  const els = new Map();
  const pickRow = r => {
    LAS.sel[LAS.tab + (o.sub || '')] = r.key; sel = r.key;
    els.forEach((e, k) => e.classList.toggle('on', k === r.key));
    c.det.replaceChildren(); c.det.scrollTop = 0; detail(r.it, c.det, r);
  };
  const add = from => {
    for (const r of rows.slice(from, from + LA_PAGE)) {
      const e = h('div', { class: 'la-r la-row' + (r.cls ? ' ' + r.cls : '') + (r.key === sel ? ' on' : ''), 'data-key': r.key, style: { gridTemplateColumns: tpl }, onclick: () => pickRow(r) },
        ...r.cells.map((x, i) => h('div', { class: cols[i].num ? 'num' : '' }, x)));
      els.set(r.key, e); c.list.append(e);
    }
    const more = c.list.querySelector('.la-moreb'); if (more) more.remove();
    if (rows.length > from + LA_PAGE) c.list.append(h('div', { class: 'rt-empty la-moreb' }, h('button', { class: 'btn sm', id: 'la-more', onclick: () => add(from + LA_PAGE) }, t('la.more') + ' (' + (rows.length - from - LA_PAGE) + ')')));
  };
  add(0);
  pickRow(rows.find(r => r.key === sel) || rows[0]);
  return rows;
}
const laNum = n => fmtNum(n);

/* ---------- вкладки ---------- */
const LA_TAB = {
  words(c) {
    const res = laGet('words', c.sc, c.cfg);
    if (!res.words) { c.empty(); return; }
    c.sum.textContent = t('la.sum.words', laNum(res.words), laNum(res.uniq), laNum(res.rows.length), laNum(res.hidden));
    laMaster(c, [{ t: t('la.col.word'), w: 'minmax(0,1fr)' }, { t: t('la.col.n'), w: '56px', num: 1 }, { t: t('la.col.per'), w: '66px', num: 1 }, { t: t('la.col.blocks'), w: '62px', num: 1 }], res.rows,
      w => ({ key: w.key, hay: w.forms.map(f => f[0]).join(' '), cells: [h('span', { class: 'la-w' }, w.label, w.forms.length > 1 ? h('span', { class: 'hint' }, ' ' + laShort(w.forms.slice(0, 4).map(f => f[0]).join(', '), 40)) : null), laNum(w.n), laPer(w.per), laNum(w.blocks)] }),
      (w, box) => {
        const r = litWordOcc(c.sc, c.cfg, w.key);
        box.append(laDetHead(c, w.label, t('la.forms', w.forms.slice(0, 8).map(f => f[0] + ' ' + f[1]).join(', ')), [laExclBtn(c, 'w', w.stem, w.label), laAiBtn(c, w.label, r.occ, r.n)]), laOccList(r.occ, r.n, c.m));
      });
  },
  phr(c) {
    const res = laGet('phr', c.sc, c.cfg);
    if (!res.words) { c.empty(); return; }
    c.sum.textContent = t('la.sum.phr', laNum(res.words), laNum(res.total));
    laMaster(c, [{ t: t('la.col.phrase'), w: 'minmax(0,1fr)' }, { t: t('la.col.n'), w: '56px', num: 1 }, { t: t('la.col.len'), w: '56px', num: 1 }, { t: t('la.col.per'), w: '66px', num: 1 }], res.rows,
      p => ({ key: p.key, hay: p.label, cells: [h('span', { class: 'la-w' }, p.label), laNum(p.n), String(p.len), laPer(p.per)] }),
      (p, box) => {
        const r = litPhraseOcc(c.sc, c.cfg, p.key);
        box.append(laDetHead(c, p.label, t('la.places', r.occ.length, r.n), [laExclBtn(c, 'p', p.key, p.label), laAiBtn(c, p.label, r.occ, r.n)]), laOccList(r.occ, r.n, c.m));
      });
  },
  close(c) {
    const res = laGet('close', c.sc, c.cfg);
    if (!res.words) { c.empty(); return; }
    c.sum.textContent = t('la.sum.close', c.cfg.win, laNum(res.words));
    laMaster(c, [{ t: t('la.col.word'), w: 'minmax(0,1fr)' }, { t: t('la.col.pairs'), w: '56px', num: 1 }, { t: t('la.col.min'), w: '104px', num: 1 }], res.rows,
      g => ({ key: g.key, hay: g.label, cells: [h('span', { class: 'la-w' }, g.label), laNum(g.n), t('la.dist.w', g.min)] }),
      (g, box) => {
        const pairs = h('div', { class: 'la-occ' });
        for (const p of g.pairs) pairs.append(h('div', { class: 'la-pair' }, laOccEl(p.a, c.m), h('div', { class: 'la-dist' }, t('la.dist', t('la.dist.w', p.d))), laOccEl(p.b, c.m)));
        if (g.n > g.pairs.length) pairs.append(h('div', { class: 'hint la-more' }, t('la.places', g.pairs.length, g.n)));
        box.append(laDetHead(c, g.label, t('la.places', g.pairs.length, g.n), [laExclBtn(c, 'w', g.key, g.label), laAiBtn(c, g.label, g.pairs.map(p => p.a).concat(g.pairs.map(p => p.b)), g.n * 2)]), pairs);
      });
  },
  sent(c) {
    const res = laGet('sent', c.sc, c.cfg);
    if (!res.sentences) { c.empty(); return; }
    c.sum.textContent = t('la.sum.sent', laNum(res.sentences), laNum(res.same.length), laNum(res.like.length));
    const sub = LAS.sub === 'like' ? 'like' : 'same';
    const seg = segmented([{ value: 'same', label: t('la.sub.same') + ' · ' + res.same.length }, { value: 'like', label: t('la.sub.like') + ' · ' + res.like.length }], sub, v => { LAS.sub = v; c.paint(); }, 'la-subseg');
    seg.id = 'la-sub';
    laMaster(c, [{ t: t('la.col.sent'), w: 'minmax(0,1fr)' }, { t: t('la.col.cnt'), w: '56px', num: 1 }], res[sub],
      g => ({ key: g.key, hay: g.label, cells: [h('span', { class: 'la-w' }, laShort(g.label, 110)), laNum(g.n)] }),
      (g, box) => {
        box.append(laDetHead(c, laShort(g.label, 90), t('la.places', g.items.length, g.n), [laExclBtn(c, 's', g.key, laShort(g.label, 80)), laAiBtn(c, laShort(g.label, 80), g.items, g.n)]), laOccList(g.items, g.n, c.m));
      }, { sub, empty: t('la.none') });
    c.list.prepend(h('div', { class: 'la-subbar' }, seg, sub === 'like' ? h('div', { class: 'hint' }, t('la.sub.note', c.cfg.sim)) : null));
  },
  len(c) {
    const r = laGet('len', c.sc, c.cfg);
    if (!r.sents) { c.empty(); return; }
    c.sum.textContent = t('la.len.sents') + ': ' + laNum(r.sents);
    const card = (k, v) => h('div', { class: 'la-card' }, h('div', { class: 'v' }, String(v)), h('div', { class: 'k' }, k));
    const maxH = Math.max(1, ...r.hist.map(x => x.n));
    const hist = h('div', { class: 'la-hist' }, ...r.hist.map(x => h('div', { class: 'la-hc', 'data-tip': x.n + '' }, h('i', { style: { height: Math.max(2, Math.round(x.n / maxH * 100)) + '%' } }), h('span', x.hi >= 9999 ? x.lo + '+' : x.lo + '–' + x.hi), h('b', String(x.n)))));
    const sec = (title, arr, n, mk) => h('div', { class: 'la-sec' }, h('h4', title), arr.length ? h('div', { class: 'la-occ' }, ...arr.map(mk)) : h('div', { class: 'hint' }, t('la.len.none')));
    const mkOcc = o => h('div', { class: 'la-lw' }, laOccEl(o, c.m), h('span', { class: 'la-n' }, t('la.len.w', o.words)));
    c.det.replaceChildren(); c.det.style.display = 'none';
    c.list.replaceChildren(h('div', { class: 'la-single' },
      h('div', { class: 'la-cards' }, card(t('la.len.sents'), laNum(r.sents)), card(t('la.len.avg'), laPer(r.avg)), card(t('la.len.med'), r.med), card(t('la.len.p90'), r.p90), card(t('la.len.max'), r.max),
        card(t('la.len.lines'), laNum(r.lines)), card(t('la.len.lavg'), laPer(r.lavg)), card(t('la.len.lmed'), r.lmed)),
      h('div', { class: 'la-sec' }, h('h4', t('la.len.hist')), hist),
      sec(t('la.len.long.s', c.cfg.sl, laNum(r.longSn)), r.longS, r.longSn, mkOcc),
      sec(t('la.len.long.l', c.cfg.pl, laNum(r.longLn)), r.longL, r.longLn, mkOcc),
      h('div', { class: 'la-sec' }, h('h4', t('la.len.runs', laNum(r.runsN))), r.runs.length ? h('div', { class: 'la-occ' }, ...r.runs.map(x => h('div', { class: 'la-lw' }, laOccEl(Object.assign({}, x.first, { snip: { pre: '', hit: laShort(x.text, 220), post: '' } }), c.m), h('span', { class: 'la-n' }, t('la.len.run', x.n))))) : h('div', { class: 'hint' }, t('la.len.none')))));
  },
  bal(c) {
    const r = laGet('bal', c.sc, c.cfg), tot = r.tot.nar + r.tot.say + r.tot.cho;
    if (!tot) { c.empty(); return; }
    c.sum.textContent = t('la.bal.tot', laNum(tot));
    const pct = (a, b) => (b ? Math.round(a * 1000 / b) / 10 : 0);
    const legend = x => h('div', { class: 'la-leg' }, h('span', { class: 'k nar' }, t('la.bal.nar') + ' ' + laPer(pct(x.nar, x.nar + x.say + x.cho)) + '%'), h('span', { class: 'k say' }, t('la.bal.say') + ' ' + laPer(pct(x.say, x.nar + x.say + x.cho)) + '%'), x.cho ? h('span', { class: 'k cho' }, t('la.bal.cho') + ' ' + laPer(pct(x.cho, x.nar + x.say + x.cho)) + '%') : null);
    const bar = x => laBar([{ v: x.nar, c: 'nar' }, { v: x.say, c: 'say' }, { v: x.cho, c: 'cho' }]);
    const line = (name, x, cls) => h('div', { class: 'la-bl ' + (cls || '') }, h('div', { class: 'n' }, name, h('span', { class: 'hint' }, ' · ' + t('la.bal.share', laPer(pct(x.say, x.nar + x.say + x.cho))))), bar(x));
    const maxW = Math.max(1, ...r.who.map(x => x.words));
    c.det.replaceChildren(); c.det.style.display = 'none';
    c.list.replaceChildren(h('div', { class: 'la-single' },
      h('div', { class: 'la-sec' }, legend(r.tot), bar(r.tot)),
      r.brs.length > 1 ? h('div', { class: 'la-sec' }, h('h4', t('la.bal.br')), ...r.brs.map(b => line(b.title, b))) : null,
      h('div', { class: 'la-sec' }, h('h4', t('la.bal.bl')), ...r.rows.slice(0, 150).map(b => line(b.n.title, b))),
      r.who.length ? h('div', { class: 'la-sec' }, h('h4', t('la.bal.who')), ...r.who.map(w => h('div', { class: 'la-bl' }, h('div', { class: 'n' }, rtWhoName(w.who), h('span', { class: 'hint' }, ' · ' + laNum(w.words) + ' · ' + laNum(w.lines))), laBar([{ v: w.words / maxW, c: 'say' }])))) : null));
  },
  chars(c) {
    const res = laGet('chars', c.sc, c.cfg);
    if (!res.rows.length) { c.empty(); return; }
    c.sum.textContent = t('la.bal.tot', laNum(res.rows.reduce((a, x) => a + x.words, 0)));
    laMaster(c, [{ t: t('la.col.who'), w: 'minmax(0,1fr)' }, { t: t('la.ch.words'), w: '60px', num: 1 }, { t: t('la.col.lines'), w: '58px', num: 1 }, { t: t('la.col.avg'), w: '52px', num: 1 }, { t: t('la.col.div'), w: '76px', num: 1 }], res.rows,
      x => ({ key: x.who, hay: x.name + ' ' + x.who, cells: [h('span', { class: 'la-w' }, x.who === '*narr' ? t('la.ch.narr') : x.name), laNum(x.words), laNum(x.lines), laPer(x.avgS), laPer(x.div) + '%'] }),
      (x, box) => {
        const nameOf = r => r.who === '*narr' ? t('la.ch.narr') : r.name;
        const stat = (k, v) => h('div', { class: 'la-card' }, h('div', { class: 'v' }, String(v)), h('div', { class: 'k' }, k));
        const occBox = h('div', { class: 'la-wocc' });
        const chips = (arr, cls) => h('div', { class: 'la-chips' }, ...arr.map(z => h('button', { class: 'chip la-chip ' + (cls || ''), 'data-w': z.key, onclick: () => {
          const r = litWhoOcc(c.sc, c.cfg, x.who, z.key); LAS.word = z.key;
          occBox.replaceChildren(h('div', { class: 'la-dt' }, h('b', z.label), h('span', { class: 'hint' }, t('la.places', r.occ.length, r.n))), laOccList(r.occ, r.n, c.m, true));
        } }, z.label, h('span', { class: 'vc-n' }, String(z.n)))));
        const others = res.rows.filter(z => z.who !== x.who);
        const cmpBox = h('div', { class: 'la-cmp' });
        const paintCmp = () => {
          const o = others.find(z => z.who === LAS.cmp); cmpBox.replaceChildren(); if (!o) return;
          const top = r => new Set(r.top.map(z => z.key));
          const ta = top(x), tb = top(o), both = x.top.filter(z => tb.has(z.key));
          cmpBox.append(h('div', { class: 'la-sim' }, t('la.ch.sim', litSimilar(x, o))),
            both.length ? h('div', null, h('h4', t('la.ch.both')), chips(both)) : null,
            h('div', null, h('h4', t('la.ch.only1', nameOf(x))), chips(x.dist.filter(z => !tb.has(z.key)).slice(0, 8))),
            h('div', null, h('h4', t('la.ch.only1', nameOf(o))), h('div', { class: 'la-chips' }, ...o.dist.filter(z => !ta.has(z.key)).slice(0, 8).map(z => h('span', { class: 'chip la-chip off' }, z.label, h('span', { class: 'vc-n' }, String(z.n)))))));
        };
        const cmpSel = cbSelect([['', t('la.ch.cmp')], ...others.map(z => [z.who, nameOf(z)])], others.some(z => z.who === LAS.cmp) ? LAS.cmp : '', v => { LAS.cmp = v; paintCmp(); }, 'la-cmpsel'); cmpSel.id = 'la-cmp';
        if (!others.some(z => z.who === LAS.cmp)) LAS.cmp = '';
        box.append(laDetHead(c, nameOf(x), t('la.ch.vocab'), [cmpSel]),
          h('div', { class: 'la-cards' }, stat(t('la.ch.words'), laNum(x.words)), stat(t('la.ch.uniq'), laNum(x.uniq)), stat(t('la.ch.div'), laPer(x.div) + '%'), stat(t('la.ch.avgS'), laPer(x.avgS)), stat(t('la.ch.avgL'), laPer(x.avgL)),
            stat(t('la.ch.q'), laPer(x.q)), stat(t('la.ch.ex'), laPer(x.ex)), stat(t('la.ch.ell'), laPer(x.ell)), stat(t('la.ch.dash'), laPer(x.dash))),
          x.words < 150 ? h('div', { class: 'hint' }, t('la.ch.few')) : null,
          x.top.length ? h('div', { class: 'la-sec' }, h('h4', t('la.ch.top')), chips(x.top)) : null,
          x.dist.length ? h('div', { class: 'la-sec' }, h('h4', t('la.ch.dist')), chips(x.dist), h('div', { class: 'hint' }, t('la.ch.only', x.only))) : null,
          h('div', { class: 'hint' }, t('la.ch.hint')), cmpBox, occBox);
        paintCmp();
      });
  },
  punct(c) {
    const res = laGet('punct', c.sc, c.cfg);
    if (!res.words) { c.empty(); return; }
    c.sum.textContent = t('la.sum.punct', laNum(res.words), laNum(res.lines));
    const notes = [res.mixEll[0] && res.mixEll[1] ? t('la.p.note.ell', res.mixEll[0], res.mixEll[1]) : '', res.noEnd ? t('la.p.note.end', res.noEnd) : ''].filter(Boolean);
    laMaster(c, [{ t: t('la.col.sign'), w: 'minmax(0,1fr)' }, { t: t('la.col.n'), w: '60px', num: 1 }, { t: t('la.col.per'), w: '66px', num: 1 }, { t: t('la.col.lines'), w: '58px', num: 1 }], res.rows,
      r => ({ key: r.id, hay: r.label + ' ' + t('la.p.' + r.id), cells: [h('span', { class: 'la-w' }, h('b', { class: 'la-pm' }, r.label), ' ' + t('la.p.' + r.id)), laNum(r.n), laPer(r.per), laNum(r.lines)] }),
      (r, box) => {
        const o = litPunctOcc(c.sc, r.id); box.append(laDetHead(c, r.label + ' ' + t('la.p.' + r.id), t('la.places', o.occ.length, o.n), []), ...notes.map(n => h('div', { class: 'hint la-note' }, n)), laOccList(o.occ, o.n, c.m));
      });
  },
  rules(c) {
    const res = laGet('rules', c.sc, c.cfg);
    const mine = res.rows.filter(r => !r.builtin), ready = res.rows.filter(r => r.builtin);
    c.sum.textContent = t('la.sum.rules', laNum(res.words), laNum(res.rows.length));
    const mkRow = r => ({ key: r.id, hay: r.name + ' ' + r.note, cls: r.over ? 'over' : '', cells: [h('span', { class: 'la-w' }, r.name, r.bad ? h('span', { class: 'hint la-bad' }, ' · ' + t('la.r.bad')) : r.over ? h('span', { class: 'la-flag' }, ' · ' + t('la.r.over')) : null), laNum(r.n), laPer(r.per), r.max ? t('la.r.limit', laPer(r.max)) : '—'] });
    const detail = (r, box) => {
      const o = litRuleOcc(c.sc, r.id);
      const acts = [r.builtin ? laExclBtn(c, 'c', r.id, r.name) : null,
        r.builtin ? null : h('button', { class: 'btn sm la-redit', onclick: () => laRuleDlg(c, r.rule) }, icon('pen', 13), h('span', t('la.r.edit'))),
        r.builtin ? null : h('button', { class: 'btn sm danger la-rdel', onclick: async () => { if (!await confirmDlg({ title: t('la.r.del.q', r.name), ok: t('la.r.del'), danger: true })) return; const cur = litNormalize(P.lit) || { excl: [], rules: [] }; cur.rules = cur.rules.filter(z => z.id !== r.id); P.lit = litNormalize(cur); commit(true); c.refresh(); } }, icon('trash', 13), h('span', t('la.r.del'))),
        laAiBtn(c, r.name, o.occ, o.n)];
      box.append(laDetHead(c, r.name, r.note, acts), r.top.length ? h('div', { class: 'hint la-note' }, t('la.r.top', r.top.map(z => z.title + ' (' + z.n + ')').join(', '))) : null, laOccList(o.occ, o.n, c.m));
    };
    const add = h('button', { class: 'btn sm', id: 'la-rnew', onclick: () => laRuleDlg(c, null) }, icon('plus', 14), h('span', t('la.r.new')));
    const rows = laMaster(c, [{ t: t('la.col.rule'), w: 'minmax(0,1fr)' }, { t: t('la.col.n'), w: '56px', num: 1 }, { t: t('la.col.per'), w: '66px', num: 1 }, { t: t('la.col.state'), w: '72px', num: 1 }], mine.concat(ready), mkRow, detail);
    c.list.prepend(h('div', { class: 'la-subbar' }, add, h('span', { class: 'hint' }, mine.length ? t('la.r.mine') + ': ' + mine.length : '')));
  },
};

/* ---------- правило поиска ---------- */
function laRuleDlg(c, rule) {
  const st = rule ? Object.assign({}, rule) : { id: '', name: '', kind: 'word', pat: '', max: 0, on: true };
  openModal({ cls: 'dlg la-rd', build: m => {
    const name = h('input', { class: 'inp', id: 'la-rn', type: 'text', value: st.name, placeholder: t('la.r.name.ph'), spellcheck: 'false' });
    const pat = h('input', { class: 'inp', id: 'la-rp', type: 'text', value: st.pat, spellcheck: 'false' });
    const max = h('input', { class: 'inp', id: 'la-rm', type: 'number', min: '0', step: 'any', value: st.max ? String(st.max) : '' });
    const hint = h('div', { class: 'hint' }), test = h('div', { class: 'hint la-test', id: 'la-rt' });
    const kind = cbSelect(LIT_RULE_KINDS.map(k => [k, t('la.r.k.' + k)]), st.kind, v => { st.kind = v; upd(); }, 'la-rk'); kind.id = 'la-rkind';
    const save = h('button', { class: 'btn primary', id: 'la-rsave', onclick: () => {
      st.name = name.value.trim(); st.pat = pat.value; st.max = +max.value > 0 ? +max.value : 0;
      if (!st.pat.trim()) { toast(t('la.r.empty'), 3200); return; }
      const cur = litNormalize(P.lit) || { excl: [], rules: [] };
      if (!st.id) { if (cur.rules.length >= LIT_MAX_RULES) { toast(t('la.r.full', LIT_MAX_RULES), 4200); return; } st.id = uid('lr'); cur.rules.push(st); }
      else cur.rules = cur.rules.map(z => z.id === st.id ? st : z);
      P.lit = litNormalize(cur); commit(true); LAS.sel.rules = st.id; m.close(); c.refresh();
    } }, icon('check', 15), h('span', t('la.r.save')));
    let timer = 0;
    const upd = () => {
      hint.textContent = t('la.r.h.' + st.kind);
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (m.closed) return; const probe = { kind: st.kind, pat: pat.value };
        if (!pat.value.trim()) { test.textContent = ''; return; }
        const re = litRuleRe(probe); if (!re) { test.textContent = t('la.r.bad'); test.classList.add('bad'); return; } test.classList.remove('bad');
        let n = 0; const V = litView(litPrep(c.sc), c.sc);
        for (const L of V.lines) { re.lastIndex = 0; let mm, k = 0; while ((mm = re.exec(L.text)) && k < 50) { n++; k++; if (!mm[0].length) re.lastIndex++; } }
        test.textContent = t('la.r.test', laNum(n));
      }, 150);
    };
    pat.addEventListener('input', upd); upd();
    setTimeout(() => name.focus(), 30);
    return h('div', { class: 'dlg-body' }, h('h3', t('la.r.dlg')), field(t('la.r.name'), name), field(t('la.r.kind'), kind), field(t('la.r.pat'), pat, ''), hint, field(t('la.r.max'), max), test,
      h('div', { class: 'dlg-actions' }, h('button', { class: 'btn', onclick: () => m.close() }, t('c.cancel')), save));
  } });
}

/* ---------- исключения, настройки, блоки ---------- */
function laExclDlg(c) {
  openModal({ cls: 'rt-m la-xm', build: m => {
    const box = h('div', { class: 'la-xl scroll' });
    const paint = () => {
      const ex = (P.lit && P.lit.excl) || [];
      box.replaceChildren();
      if (!ex.length) box.append(h('div', { class: 'rt-empty' }, t('la.ex.none')));
      for (const x of ex) box.append(h('div', { class: 'la-x', 'data-k': x.k }, h('span', { class: 'chip' }, t('la.ex.k.' + x.k)), h('span', { class: 'la-xt' }, laShort(x.l, 120)),
        h('button', { class: 'btn sm la-xb', onclick: () => { litRestore(x.k, x.v); paint(); c.refresh(); } }, icon('undo', 13), h('span', t('la.ex.back')))));
      all.disabled = !ex.length;
    };
    const all = h('button', { class: 'btn sm', id: 'la-xall', onclick: async () => { if (!await confirmDlg({ title: t('la.ex.all.q'), ok: t('la.ex.all') })) return; const cur = litNormalize(P.lit); P.lit = cur && cur.rules.length ? { excl: [], rules: cur.rules } : null; P.lit = litNormalize(P.lit); commit(true); paint(); c.refresh(); } }, icon('undo', 14), h('span', t('la.ex.all')));
    paint();
    return h('div', { class: 'm-wrap' }, modalHead(t('la.ex.title'), m), h('div', { class: 'm-pad hint' }, t('la.excl.tip')), box, h('div', { class: 'rt-foot' }, h('span'), all));
  } });
}
function laSetDlg(c) {
  openModal({ cls: 'dlg la-sd', build: m => {
    const cfg = litCfg(), box = h('div', { class: 'la-sf' });
    const num = (key, lo, hi) => { const i = h('input', { class: 'inp sm', type: 'number', id: 'la-s-' + key, min: String(lo), max: String(hi), value: String(cfg[key]) }); i.addEventListener('change', () => { litSetCfg({ [key]: +i.value }); c.refresh(); i.value = String(litCfg()[key]); }); return field(t('la.s.' + key), i); };
    box.append(switchEl(cfg.stop, v => { litSetCfg({ stop: v }); c.refresh(); }, t('la.s.stop')), switchEl(cfg.merge, v => { litSetCfg({ merge: v }); c.refresh(); }, t('la.s.merge')),
      num('min', 2, 100), num('minLen', 2, 12), num('win', 3, 200), num('sl', 8, 200), num('pl', 20, 600), num('sentMin', 2, 30), num('sim', 40, 100));
    return h('div', { class: 'dlg-body' }, h('h3', t('la.s.title')), box, h('div', { class: 'hint' }, t('la.s.note')),
      h('div', { class: 'dlg-actions' }, h('button', { class: 'btn', id: 'la-sreset', onclick: () => { S.lit = null; saveSettings(); m.close(); c.refresh(); laSetDlg(c); } }, t('la.s.reset')), h('button', { class: 'btn primary', onclick: () => m.close() }, t('la.s.close'))));
  } });
}
function laBlocksDlg(c) {
  openModal({ cls: 'dlg la-bd', build: m => {
    const chosen = new Set(LAS.nodes), box = h('div', { class: 'la-bl2 scroll' }), q = h('input', { class: 'inp', type: 'text', placeholder: t('la.b.q'), spellcheck: 'false' });
    const nodes = P.nodes.filter(n => n.type !== 'note');
    const paint = () => {
      const toks = palToks(q.value);
      box.replaceChildren(...nodes.filter(n => !toks.length || toks.every(k => n.title.toLowerCase().includes(k))).map(n => {
        const cb = h('input', { type: 'checkbox', checked: chosen.has(n.id), 'data-id': n.id }); cb.addEventListener('change', () => { cb.checked ? chosen.add(n.id) : chosen.delete(n.id); });
        return h('label', { class: 'la-bi' }, cb, h('span', n.title));
      }));
    };
    q.addEventListener('input', paint); paint();
    return h('div', { class: 'dlg-body' }, h('h3', t('la.b.title')), q, h('div', { class: 'la-bq' }, h('button', { class: 'btn sm', onclick: () => { nodes.forEach(n => chosen.add(n.id)); paint(); } }, t('la.b.all')), h('button', { class: 'btn sm', onclick: () => { chosen.clear(); paint(); } }, t('la.b.none'))), box,
      h('div', { class: 'dlg-actions' }, h('button', { class: 'btn', onclick: () => m.close() }, t('c.cancel')), h('button', { class: 'btn primary', id: 'la-bok', onclick: () => { LAS.nodes = P.nodes.filter(n => chosen.has(n.id)).map(n => n.id); LAS.mode = LAS.nodes.length ? 'nodes' : 'all'; m.close(); c.paint(); c.scope(); } }, t('la.b.ok'))));
  } });
}

/* ---------- выгрузка текущей вкладки ---------- */
function laTable(tab, sc, cfg) {
  const r = laGet(tab, sc, cfg);
  if (tab === 'words') return [[t('la.col.word'), t('la.col.n'), t('la.col.per'), t('la.col.blocks'), t('la.forms', '')], ...r.rows.map(x => [x.label, x.n, x.per, x.blocks, x.forms.map(f => f[0] + ' ' + f[1]).join(', ')])];
  if (tab === 'phr') return [[t('la.col.phrase'), t('la.col.n'), t('la.col.len'), t('la.col.per'), t('la.col.blocks')], ...r.rows.map(x => [x.label, x.n, x.len, x.per, x.blocks])];
  if (tab === 'close') return [[t('la.col.word'), t('la.col.pairs'), t('la.col.min')], ...r.rows.map(x => [x.label, x.n, x.min])];
  if (tab === 'sent') return [[t('la.col.sent'), t('la.col.cnt'), t('la.tab.sent')], ...r.same.map(x => [x.label, x.n, t('la.sub.same')]), ...r.like.map(x => [x.label, x.n, t('la.sub.like')])];
  if (tab === 'chars') return [[t('la.col.who'), t('la.ch.words'), t('la.col.lines'), t('la.ch.uniq'), t('la.ch.div'), t('la.ch.avgS'), t('la.ch.avgL'), t('la.ch.q'), t('la.ch.ex'), t('la.ch.ell'), t('la.ch.dash')],
    ...r.rows.map(x => [x.who === '*narr' ? t('la.ch.narr') : x.name, x.words, x.lines, x.uniq, x.div, x.avgS, x.avgL, x.q, x.ex, x.ell, x.dash])];
  if (tab === 'punct') return [[t('la.col.sign'), '', t('la.col.n'), t('la.col.per'), t('la.col.lines')], ...r.rows.map(x => [x.label, t('la.p.' + x.id), x.n, x.per, x.lines])];
  if (tab === 'rules') return [[t('la.col.rule'), t('la.col.n'), t('la.col.per'), t('la.col.state')], ...r.rows.map(x => [x.name, x.n, x.per, x.max || ''])];
  if (tab === 'bal') return [[t('la.col.blocks'), t('la.bal.nar'), t('la.bal.say'), t('la.bal.cho')], ...r.rows.map(x => [x.n.title, x.nar, x.say, x.cho])];
  return [];
}

/* ---------- окно ---------- */
function openLiterary(o) {
  closePopover();
  if (o && LA_TABS.includes(o.tab)) LAS.tab = o.tab;
  let ver = DATA_VER, poll = 0, token = 0;
  openModal({
    cls: 'la-m', onClose: () => { clearInterval(poll); token++; }, build: m => {
      const scopeBar = h('div', { class: 'la-scope', id: 'la-scope' }), tabs = h('div', { class: 'la-tabs', id: 'la-tabs' });
      const q = h('input', { class: 'inp', id: 'la-q', type: 'text', placeholder: t('la.q'), value: LAS.q, spellcheck: 'false' });
      const list = h('div', { class: 'la-list scroll', id: 'la-list' }), det = h('div', { class: 'la-det scroll', id: 'la-det' }), sum = h('div', { class: 'rt-sum', id: 'la-sum' });
      const body = h('div', { class: 'la-body' }, list, det);
      const c = { m, list, det, sum, sc: null, cfg: null };
      c.empty = () => { det.replaceChildren(); list.replaceChildren(h('div', { class: 'rt-empty la-empty' }, t('la.empty'))); sum.textContent = ''; };
      const paintTabs = () => tabs.replaceChildren(...LA_TABS.map(k => h('button', { class: 'chip la-tab' + (LAS.tab === k ? ' on' : ''), id: 'la-tab-' + k, 'data-tab': k, 'data-tip': t('la.tab.' + k + '.t'), onclick: () => { LAS.tab = k; paintTabs(); paint(); } }, t('la.tab.' + k))));
      const paintScope = () => {
        const brs = brBranches(), langs = (P.tl && P.tl.langs) || [];
        const sc0 = laScope();
        const area = cbSelect([['all', t('la.sc.all')], ['branch', t('la.sc.branch')], ['nodes', t('la.sc.nodes')]], LAS.mode, v => {
          LAS.mode = v; if (v === 'branch' && !LAS.branch && brs[0]) LAS.branch = brs[0].id;
          if (v === 'nodes' && !LAS.nodes.length) { LAS.mode = 'all'; paintScope(); laBlocksDlg(c); return; }
          paintScope(); paint();
        }, 'la-sel'); area.id = 'la-area';
        const el = [area];
        if (sc0.mode === 'branch') { const b = cbSelect(brs.map(x => [x.id, laShort(x.title, 40)]), LAS.branch, v => { LAS.branch = v; paint(); }, 'la-sel'); b.id = 'la-branch'; el.push(b); }
        if (sc0.mode === 'nodes') el.push(h('button', { class: 'btn sm', id: 'la-blocks', onclick: () => laBlocksDlg(c) }, icon('list', 13), h('span', t('la.sc.pick', LAS.nodes.length))));
        const who = new Map();
        for (const L of litPrep(sc0).lines) if (L.who && !who.has(L.who)) who.set(L.who, rtWhoName(L.who));
        if (LAS.who && !who.has(LAS.who)) LAS.who = '';
        const ws = cbSelect([['', t('la.f.who')], ...[...who].sort((a, b) => a[1].localeCompare(b[1])).map(([k, v]) => [k, v])], LAS.who, v => { LAS.who = v; paintScope(); paint(); }, 'la-sel'); ws.id = 'la-who'; el.push(ws);
        if (!LAS.who) { const ks = segmented([{ value: 'all', label: t('la.f.kind.all') }, { value: 'nar', label: t('la.f.kind.nar') }, { value: 'say', label: t('la.f.kind.say') }], LAS.kind, v => { LAS.kind = v; paint(); }, 'la-kind'); ks.id = 'la-kind'; el.push(ks); }
        if (langs.length) { const ls = cbSelect([['', t('la.f.orig')], ...langs.map(l => [l.id, l.name || l.code])], LAS.lang, v => { LAS.lang = v; paintScope(); paint(); }, 'la-sel'); ls.id = 'la-lang'; el.push(ls); }
        const nx = ((P.lit && P.lit.excl) || []).length;
        el.push(h('span', { class: 'grow' }),
          h('button', { class: 'btn sm', id: 'la-excl', 'data-tip': t('la.excl.tip'), onclick: () => laExclDlg(c) }, icon('x', 13), h('span', t('la.excl', nx))),
          h('button', { class: 'btn sm', id: 'la-set', onclick: () => laSetDlg(c) }, icon('sliders', 14), h('span', t('la.set'))),
          h('button', { class: 'btn sm', id: 'la-export', onclick: ev => {
            const rows = laTable(LAS.tab, laScope(), litCfg()); if (rows.length < 2) { toast(t('la.exp.none'), 3600); return; }
            menuAt(ev.currentTarget, [
              { label: t('la.exp.xlsx'), icon: 'download', onClick: () => saveFile((slug(P.name) || 'project') + '_analysis_' + LAS.tab + '.xlsx', makeXlsx([{ name: t('la.title.exp'), rows, widths: [40, 12, 12, 12, 40] }]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').then(ok => ok && toast(t('la.exp.done', rows.length - 1))) },
              { label: t('la.exp.csv'), icon: 'download', onClick: () => { const sep = S.lang === 'ru' ? ';' : ','; const text = '﻿' + rows.map(r => r.map(x => { x = String(x == null ? '' : x); return /["\r\n;,]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }).join(sep)).join('\r\n') + '\r\n'; saveFile((slug(P.name) || 'project') + '_analysis_' + LAS.tab + '.csv', text, 'text/csv').then(ok => ok && toast(t('la.exp.done', rows.length - 1))); } },
            ]);
          } }, icon('download', 14), h('span', t('la.export'))));
        scopeBar.replaceChildren(...el);
      };
      const paint = () => {
        const my = ++token, tab = LAS.tab;
        det.style.display = ''; body.className = 'la-body t-' + tab;
        list.replaceChildren(h('div', { class: 'rt-empty la-busy' }, t('la.busy'))); det.replaceChildren(); sum.textContent = '';
        setTimeout(() => {
          if (my !== token || m.closed) return;
          c.sc = laScope(); c.cfg = litCfg();
          try { LA_TAB[tab](c); } catch (e) { console.error(e); list.replaceChildren(h('div', { class: 'rt-empty la-empty' }, String(e && e.message || e))); }
        }, 12);
      };
      c.paint = paint; c.scope = paintScope;
      c.refresh = () => { ver = DATA_VER; LA_RES.clear(); paintScope(); paint(); };
      q.addEventListener('input', () => { LAS.q = q.value; paint(); });
      paintTabs(); paintScope(); paint();
      poll = setInterval(() => { if (m.closed || DATA_VER === ver) return; c.refresh(); }, 1200);
      return h('div', { class: 'm-wrap rt-wrapall' }, modalHead(t('la.title'), m),
        h('div', { class: 'm-pad bs-sph' }, t('la.intro')),
        h('div', { class: 'm-pad la-bar2' }, scopeBar), h('div', { class: 'm-pad la-tb' }, tabs, q),
        body,
        h('div', { class: 'rt-foot la-foot' }, sum),
        h('div', { class: 'm-pad hint la-hint' }, t('la.foot')));
    }
  });
}

TOOL_ITEMS.push({ id: 'litan', group: 'story', ic: 'chart', key: 'la.btn', kw: 'text analysis literary word frequency repeats repeated phrases close repeats sentences length dialogue narration punctuation vocabulary style editing constructions rules overused words stylistics литературный анализ текста частота слов повторы повторяющиеся фразы повторы рядом предложения длина диалоги повествование знаки препинания словарь героев стиль редактура конструкции правила слова паразиты', run: () => openLiterary() });
