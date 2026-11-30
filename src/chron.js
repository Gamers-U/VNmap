'use strict';
/* ====== Хронология событий (1.7.29): когда что случилось в мире новеллы, независимо от порядка глав ======
   P.tevents = [{ id (h_…), title, desc, kind (exact|approx|range|rel|zero), y, m, d (начало; месяц и день можно не знать: 0),
     ey, em, ed (конец промежутка), tol, tolu (± для примерной даты, d|mo|y), rel { to, n, u, dir (-1 до | 1 после), from (start|end) },
     line (id линии), cat (своя категория), chars, nodes, arts (id персонажей, блоков и статей Библии), alt (группа взаимоисключающих),
     after, before (id событий: «происходит после / до»), role (birth|death), rc (чья), story (начало сюжета), at }]
   P.tlines = [{ id (i_…), name, color, kind (world|char|org|branch|other) }]
   P.cal = { type: greg|custom, era, months: [{ n, d }] } или null (обычный календарь).
   Время события считается как промежуток дней «от и до» (точная дата: один день; только год: весь год; примерная: с запасом),
   поэтому противоречием считается только то, что невозможно ни при каких значениях внутри промежутков.
   Хронология ничего не меняет в порядке прохождения игры и в игру не попадает. */

Object.assign(D, {
  'chr.btn': ['Хронология событий…', 'Event timeline…'], 'chr.title': ['Хронология', 'Timeline'],
  'chr.new': ['Новое событие', 'New event'], 'chr.lines': ['Линии…', 'Lines…'], 'chr.cal': ['Календарь…', 'Calendar…'],
  'chr.view.tl': ['Шкала', 'Timeline'], 'chr.view.list': ['Список', 'List'],
  'chr.zin': ['Приблизить', 'Zoom in'], 'chr.zout': ['Отдалить', 'Zoom out'], 'chr.fit': ['Показать всё', 'Show all'],
  'chr.f.line.all': ['Все линии', 'All lines'], 'chr.f.cat.all': ['Все категории', 'All categories'], 'chr.f.char.all': ['Все персонажи', 'All characters'],
  'chr.line.def': ['Общая линия', 'General line'], 'chr.cat.none': ['Без категории', 'No category'],
  'chr.probs': ['Проблемы: {0}', 'Problems: {0}'], 'chr.probs.ok': ['Противоречий нет', 'No contradictions'], 'chr.probs.h': ['Формальные противоречия', 'Formal contradictions'],
  'chr.probs.hint': ['Показано только то, что невозможно ни при каких значениях в пределах указанной точности дат.', 'Only what is impossible for any values within the given date precision is shown.'],
  'chr.k.exact': ['Точная', 'Exact'], 'chr.k.approx': ['Примерная', 'Approximate'], 'chr.k.range': ['Промежуток', 'Range'], 'chr.k.rel': ['Относительная', 'Relative'], 'chr.k.zero': ['Точка отсчёта', 'Zero point'],
  'chr.f.title': ['Название', 'Title'], 'chr.f.kind': ['Вид времени', 'Kind of time'], 'chr.f.desc': ['Описание', 'Description'], 'chr.f.when': ['Когда', 'When'],
  'chr.f.year': ['Год', 'Year'], 'chr.f.month': ['Месяц', 'Month'], 'chr.f.day': ['День', 'Day'], 'chr.f.from': ['Начало', 'Start'], 'chr.f.end': ['Конец', 'End'],
  'chr.f.date.h': ['Месяц и день можно не указывать: тогда событие занимает весь месяц или год.', 'Month and day can be left out: the event then takes the whole month or year.'],
  'chr.f.tol': ['Точность ±', 'Precision ±'], 'chr.f.tol.h': ['Насколько дата может «плавать» в обе стороны.', 'How far the date may drift in both directions.'],
  'chr.u.d': ['дн.', 'd'], 'chr.u.mo': ['мес.', 'mo'], 'chr.u.y': ['лет', 'y'],
  'chr.rel.to': ['Относительно события', 'Relative to the event'], 'chr.rel.n': ['Сколько', 'How much'], 'chr.rel.dir': ['До или после', 'Before or after'],
  'chr.rel.b': ['до', 'before'], 'chr.rel.a': ['после', 'after'], 'chr.rel.fs': ['от начала', 'from the start'], 'chr.rel.fe': ['от конца', 'from the end'],
  'chr.rel.pick': ['Выбрать событие', 'Pick an event'], 'chr.rel.none': ['(не выбрано)', '(not chosen)'],
  'chr.rel.h': ['Например: «за 10 лет до» события «Начало сюжета». Точку отсчёта сюжета удобно сделать отдельным событием.', 'For example: “10 years before” the event “Story start”. It is handy to make the story start a separate event.'],
  'chr.zero.h': ['Точка отсчёта без даты: от неё считают относительные события (например, начало сюжета). Если в хронологии есть и обычные даты, она лежит на 1 января нулевого года.', 'A zero point without a date: relative events count from it (for example, the story start). If the timeline also has ordinary dates, it lies on 1 January of year zero.'],
  'chr.f.line': ['Линия', 'Line'], 'chr.f.cat': ['Категория', 'Category'], 'chr.f.cat.ph': ['Например: война, семья, политика', 'For example: war, family, politics'],
  'chr.f.alt': ['Взаимоисключающие', 'Mutually exclusive'], 'chr.f.alt.ph': ['Название группы вариантов', 'Name of the group of variants'],
  'chr.f.alt.h': ['События с одним названием группы показываются как альтернативы друг другу (например, два возможных исхода).', 'Events with the same group name are shown as alternatives to each other (for example, two possible outcomes).'],
  'chr.f.after': ['Происходит после', 'Happens after'], 'chr.f.before': ['Происходит до', 'Happens before'],
  'chr.f.order.h': ['Условие порядка: если даты событий ему противоречат, программа покажет это в «Проблемах».', 'An order condition: if the event dates contradict it, the app shows it in Problems.'],
  'chr.f.role': ['Роль события', 'Event role'], 'chr.role.none': ['Обычное', 'Ordinary'], 'chr.role.birth': ['Рождение', 'Birth'], 'chr.role.death': ['Смерть', 'Death'],
  'chr.f.rc': ['Чьё', 'Whose'], 'chr.f.role.h': ['По рождению программа считает возраст героя на других событиях и замечает события до рождения или после смерти.', 'From the birth the app counts a hero\'s age at other events and notices events before birth or after death.'],
  'chr.f.story': ['Начало сюжета', 'Story start'], 'chr.f.story.h': ['Отмечается чертой на шкале. Такое событие только одно.', 'It is marked with a line on the timeline. There can be only one such event.'],
  'chr.l.h': ['Связи', 'Links'], 'chr.l.chars': ['Персонажи', 'Characters'], 'chr.l.nodes': ['Главы и блоки', 'Chapters and blocks'], 'chr.l.arts': ['Статьи Библии', 'Bible articles'],
  'chr.l.add': ['Добавить', 'Add'], 'chr.l.none': ['Ничего не связано', 'Nothing linked'], 'chr.l.pick.none': ['Выбирать пока не из чего.', 'Nothing to pick yet.'],
  'chr.calc.h': ['Расчёт', 'Calculation'], 'chr.calc.at': ['Выходит: {0}', 'Comes out: {0}'], 'chr.calc.nodate': ['Время не определено: заполните дату.', 'The time is not set: fill in the date.'],
  'chr.age.h': ['Возраст героев', 'Ages of heroes'], 'chr.age.line': ['{0}: {1}', '{0}: {1}'], 'chr.age.unborn': ['ещё не родился(ась)', 'not born yet'], 'chr.age.dead': ['уже умер(ла)', 'already dead'],
  'chr.par.h': ['Происходит одновременно', 'Happens at the same time'], 'chr.alt.h': ['Взаимоисключающие', 'Mutually exclusive'],
  'chr.dup': ['Дублировать', 'Duplicate'], 'chr.del': ['Удалить', 'Delete'], 'chr.del.q': ['Удалить событие?', 'Delete the event?'], 'chr.del.t': ['«{0}» исчезнет из хронологии. Остальное не меняется.', '“{0}” will disappear from the timeline. Nothing else changes.'],
  'chr.empty': ['Событий пока нет. Нажмите «Новое событие» или загрузите готовый файл.', 'No events yet. Press “New event” or load a ready file.'],
  'chr.nosel': ['Выберите событие или создайте новое.', 'Pick an event or create a new one.'], 'chr.nofit': ['По этим фильтрам событий нет.', 'No events match these filters.'],
  'chr.nodate': ['Без времени: {0}', 'Without time: {0}'], 'chr.untitled': ['Без названия', 'Untitled'],
  'chr.limit': ['Предел: {0} событий.', 'Limit: {0} events.'], 'chr.count': ['Событий: {0}', 'Events: {0}'],
  'chr.col.title': ['Событие', 'Event'], 'chr.col.when': ['Когда', 'When'], 'chr.col.line': ['Линия', 'Line'], 'chr.col.cat': ['Категория', 'Category'], 'chr.col.who': ['Персонажи', 'Characters'],
  'chr.at.zero': ['точка отсчёта', 'zero point'], 'chr.about': ['около {0}', 'about {0}'], 'chr.pm': ['±{0} {1}', '±{0} {1}'],
  'chr.relx': ['{0} {1} {2} «{3}»', '{0} {1} {2} “{3}”'], 'chr.relx.miss': ['(событие не выбрано)', '(event not chosen)'],
  'chr.cal.title': ['Календарь мира', 'World calendar'], 'chr.cal.greg': ['Обычный (григорианский)', 'Ordinary (Gregorian)'], 'chr.cal.custom': ['Свой', 'Custom'],
  'chr.cal.era': ['Название эры или подпись года', 'Era name or year suffix'], 'chr.cal.era.ph': ['Например: г. Империи', 'For example: of the Empire'],
  'chr.cal.months': ['Месяцы года', 'Months of the year'], 'chr.cal.mname': ['Название месяца', 'Month name'], 'chr.cal.mdays': ['Дней', 'Days'],
  'chr.cal.add': ['Добавить месяц', 'Add a month'], 'chr.cal.tpl': ['Шаблон: 12 месяцев по 30 дней', 'Template: 12 months of 30 days'],
  'chr.cal.h': ['Свой календарь: придумайте месяцы и их длину. Високосных лет нет. Уже введённые даты сохраняются как числа (год, месяц, день), поэтому после смены календаря проверьте их.', 'A custom calendar: invent the months and their length. There are no leap years. Dates already entered stay as numbers (year, month, day), so check them after changing the calendar.'],
  'chr.cal.def': ['Месяц {0}', 'Month {0}'],
  'chr.lines.title': ['Линии хронологии', 'Timeline lines'], 'chr.line.new': ['Новая линия', 'New line'], 'chr.line.name': ['Название линии', 'Line name'],
  'chr.line.h': ['Отдельные линии для персонажей, организаций, сюжетных веток и мира в целом. События без линии лежат в «Общей линии».', 'Separate lines for characters, organizations, story branches and the world as a whole. Events without a line sit in the General line.'],
  'chr.lk.world': ['Мир', 'World'], 'chr.lk.char': ['Персонаж', 'Character'], 'chr.lk.org': ['Организация', 'Organization'], 'chr.lk.branch': ['Ветка сюжета', 'Story branch'], 'chr.lk.other': ['Другое', 'Other'],
  'chr.line.del.q': ['Удалить линию?', 'Delete the line?'], 'chr.line.del.t': ['События «{0}» останутся и перейдут в «Общую линию».', 'The events of “{0}” stay and move to the General line.'],
  'chr.p.relmiss': ['«{0}»: не выбрано событие, от которого отсчитывается время', '“{0}”: the event the time counts from is not chosen'],
  'chr.p.dep': ['«{0}»: время зависит от события без даты («{1}»)', '“{0}”: the time depends on an event without a date (“{1}”)'],
  'chr.p.cycle': ['«{0}»: относительные события ссылаются друг на друга по кругу', '“{0}”: relative events refer to each other in a circle'],
  'chr.p.nodate': ['«{0}»: не заполнен год', '“{0}”: the year is not filled in'],
  'chr.p.range': ['«{0}»: конец промежутка раньше начала', '“{0}”: the end of the range is before its start'],
  'chr.p.birth': ['«{0}»: происходит до рождения героя «{1}»', '“{0}”: happens before the birth of “{1}”'],
  'chr.p.death': ['«{0}»: происходит после смерти героя «{1}»', '“{0}”: happens after the death of “{1}”'],
  'chr.p.order': ['«{0}»: должно быть после «{1}», а по датам раньше', '“{0}”: must come after “{1}”, but by the dates it is earlier'],
  'chr.p.order2': ['«{0}»: должно быть до «{1}», а по датам позже', '“{0}”: must come before “{1}”, but by the dates it is later'],
  'chr.p.twob': ['У героя «{0}» несколько событий «Рождение»', 'The hero “{0}” has several Birth events'], 'chr.p.twod': ['У героя «{0}» несколько событий «Смерть»', 'The hero “{0}” has several Death events'],
  'chr.p.death0': ['«{0}»: смерть героя «{1}» раньше его рождения', '“{0}”: the death of “{1}” is before the birth'],
  'chr.file': ['Файл', 'File'], 'chr.exp.json': ['Сохранить хронологию (.json)', 'Save the timeline (.json)'], 'chr.exp.csv': ['Сохранить таблицей (.csv)', 'Save as a table (.csv)'],
  'chr.imp': ['Загрузить из файла (.json)', 'Load from a file (.json)'], 'chr.imp.done': ['Загружено событий: {0}. Повторы пропущены: {1}.', 'Events loaded: {0}. Duplicates skipped: {1}.'], 'chr.imp.bad': ['Это не файл хронологии.', 'This is not a timeline file.'],
  'chr.node.h': ['События хронологии', 'Timeline events'], 'chr.node.hint': ['События, привязанные к этому блоку.', 'Events linked to this block.'],
  'chr.art.h': ['События в хронологии', 'Events on the timeline'], 'chr.art.open': ['Открыть', 'Open'],
  'chr.csv.age': ['Возраст', 'Age'],
  'pal.k.chron': ['События', 'Events'], 'rv.n.chron': ['событие хронологии', 'timeline event'], 'rv.g.chron': ['Хронология', 'Timeline'],
  'rv.n.tline': ['линия хронологии', 'timeline line'], 'rv.g.tline': ['Линии хронологии', 'Timeline lines'], 'rv.f.cal': ['календарь', 'calendar'],
});

const CHR_KINDS = ['exact', 'approx', 'range', 'rel', 'zero'], CHR_UNITS = ['d', 'mo', 'y'], CHR_LK = ['world', 'char', 'org', 'branch', 'other'];
const CHR_MAX = 3000, CHR_MAX_LINES = 40;
const chrEvents = () => P.tevents || (P.tevents = []);
const chrLines = () => P.tlines || (P.tlines = []);
const chrEv = id => (id ? chrEvents().find(e => e.id === id) : null) || null;
const chrLine = id => (id ? chrLines().find(l => l.id === id) : null) || null;
const chrNorm = s => String(s || '').trim().toLowerCase().replace(/ё/g, 'е');
const chrInt = v => (v === '' || v == null || !isFinite(Number(v)) ? null : Math.trunc(Number(v)));

/* ---------- календарь ---------- */
const CHR_MON = {
  ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
  rug: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
const chrCalObj = () => (P.cal && typeof P.cal === 'object' ? P.cal : { type: 'greg', era: '', months: [] });
const chrMonths = () => { const c = chrCalObj(); return c.type === 'custom' && Array.isArray(c.months) && c.months.length ? c.months : null; };
const chrM = () => { const ms = chrMonths(); return ms ? ms.length : 12; };
const chrYL = () => { const ms = chrMonths(); return ms ? ms.reduce((s, m) => s + m.d, 0) : 365.2425; };
const chrLeap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
function chrDim(y, m) {
  const ms = chrMonths();
  if (ms) return ms[Math.min(Math.max(m, 1), ms.length) - 1].d;
  return [31, chrLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][Math.min(Math.max(m, 1), 12) - 1];
}
/* Обычный календарь: дни по Хиннанту (пересчёт без таблиц високосных лет), счёт от 1 января нулевого года, чтобы «точка отсчёта» (день 0) лежала в нулевом году */
function chrCivil(y, m, d) {
  y -= m <= 2 ? 1 : 0;
  const era = Math.floor(y / 400), yoe = y - era * 400, doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}
function chrCivilBack(z) {
  z += 719468;
  const era = Math.floor(z / 146097), doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100)), mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1, m = mp + (mp < 10 ? 3 : -9);
  return { y: yoe + era * 400 + (m <= 2 ? 1 : 0), m, d };
}
const CHR_EP = chrCivil(0, 1, 1);
function chrAbs(y, m, d) {
  const ms = chrMonths();
  if (ms) { let off = 0; for (let i = 0; i < m - 1; i++) off += ms[i].d; return y * chrYL() + off + d - 1; }
  return chrCivil(y, m, d) - CHR_EP;
}
function chrParts(abs) {
  const ms = chrMonths();
  if (ms) {
    const yl = chrYL(), y = Math.floor(abs / yl); let r = abs - y * yl, m = 0;
    while (m < ms.length - 1 && r >= ms[m].d) { r -= ms[m].d; m++; }
    return { y, m: m + 1, d: r + 1 };
  }
  return chrCivilBack(abs + CHR_EP);
}
/** Промежуток дней [от, до] для даты с неполными данными (нет месяца: весь год; нет дня: весь месяц). */
function chrSpan(y, m, d) {
  const M = chrM(); m = m ? Math.min(m, M) : 0;
  if (!m) return [chrAbs(y, 1, 1), chrAbs(y, M, chrDim(y, M))];
  if (!d) return [chrAbs(y, m, 1), chrAbs(y, m, chrDim(y, m))];
  const a = chrAbs(y, m, Math.min(d, chrDim(y, m)));
  return [a, a];
}
/** Сдвиг дня на n единиц (d дни, mo месяцы, y годы); день месяца при сдвиге подрезается по длине месяца. */
function chrAdd(abs, n, u) {
  if (u === 'd' || !u) return abs + n;
  const p = chrParts(abs), M = chrM(), tot = p.y * M + (p.m - 1) + (u === 'y' ? n * M : n);
  const y = Math.floor(tot / M), m = tot - y * M + 1;
  return chrAbs(y, m, Math.min(p.d, chrDim(y, m)));
}
const chrYearsBetween = (a, b) => { const pa = chrParts(a), pb = chrParts(b); let y = pb.y - pa.y; if (pb.m < pa.m || (pb.m === pa.m && pb.d < pa.d)) y--; return y; };

/* ---------- подписи ---------- */
function chrPlural(n, forms) {                       // forms: [одна, две, много] по-русски, [one, many] по-английски
  n = Math.abs(Math.trunc(n));
  if (S.lang === 'en') return n === 1 ? forms[3] : forms[4];
  const a = n % 10, b = n % 100;
  return b >= 11 && b <= 14 ? forms[2] : a === 1 ? forms[0] : a >= 2 && a <= 4 ? forms[1] : forms[2];
}
const CHR_UF = { d: ['день', 'дня', 'дней', 'day', 'days'], mo: ['месяц', 'месяца', 'месяцев', 'month', 'months'], y: ['год', 'года', 'лет', 'year', 'years'] };
const chrUnit = (n, u) => chrPlural(n, CHR_UF[u] || CHR_UF.d);
const chrEra = () => { const c = chrCalObj(); return String(c.era || '').trim() || (S.lang === 'en' ? '' : 'г.'); };
const chrYearTxt = y => (y < 0 ? '−' + (-y) : String(y)) + (chrEra() ? ' ' + chrEra() : '');
function chrMonthName(m, gen) {
  const ms = chrMonths();
  if (ms) return ms[Math.min(Math.max(m, 1), ms.length) - 1].n;
  return (S.lang === 'en' ? CHR_MON.en : gen ? CHR_MON.rug : CHR_MON.ru)[Math.min(Math.max(m, 1), 12) - 1];
}
function chrFmtDate(y, m, d) {
  if (y == null) return '?';
  if (!m) return chrYearTxt(y);
  if (!d) return chrMonthName(m, false) + ' ' + chrYearTxt(y);
  return S.lang === 'en' && !chrMonths() ? chrMonthName(m, true) + ' ' + d + ', ' + chrYearTxt(y) : d + ' ' + chrMonthName(m, true) + ' ' + chrYearTxt(y);
}
const chrFmtAbs = abs => { const p = chrParts(abs); return chrFmtDate(p.y, p.m, p.d); };
/** Относительный режим: все даты событий считаются от точки отсчёта, календарных дат нет, поэтому на шкале подписи вида «+5 лет». */
const chrRelMode = () => !chrEvents().some(e => e.kind === 'exact' || e.kind === 'approx' || e.kind === 'range');
function chrOffsetTxt(abs, u) {
  const z = chrParts(0), p = chrParts(abs);
  if (u === 'y') { const n = p.y - z.y; return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + ' ' + chrUnit(n, 'y'); }
  if (u === 'mo') { const n = (p.y - z.y) * chrM() + (p.m - z.m); return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + ' ' + chrUnit(n, 'mo'); }
  const n = Math.round(abs); return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + ' ' + chrUnit(n, 'd');
}
/** Название времени события словами: дата, «около …», промежуток, «за 10 лет до «…»». */
function chrLabel(e) {
  if (e.kind === 'zero') return t('chr.at.zero');
  if (e.kind === 'rel') {
    const r = e.rel || {}, to = chrEv(r.to);
    if (!to) return t('chr.relx.miss');
    return t('chr.relx', r.n, chrUnit(r.n, r.u), r.dir < 0 ? t('chr.rel.b') : t('chr.rel.a'), to.title || t('chr.untitled'));
  }
  if (e.y == null) return '?';
  if (e.kind === 'range') return chrFmtDate(e.y, e.m, e.d) + ' – ' + (e.ey == null ? '?' : chrFmtDate(e.ey, e.em, e.ed));
  if (e.kind === 'approx') return t('chr.about', chrFmtDate(e.y, e.m, e.d)) + (e.tol ? ' (' + t('chr.pm', e.tol, chrUnit(e.tol, e.tolu || 'y')) + ')' : '');
  return chrFmtDate(e.y, e.m, e.d);
}

/* ---------- расчёт времени ---------- */
/** Время каждого события: Map id → { sa, sb, ea, eb } (промежуток начала и промежуток конца, в днях) или { bad: nodate|relmiss|dep|cycle, dep? }. */
function chrSolve() {
  const evs = chrEvents(), by = new Map(evs.map(e => [e.id, e])), res = new Map(), inCycle = new Set();
  for (const e of evs) {                                   // у каждого события одна «родительская» ссылка, поэтому цикл ищется прогулкой по ним
    if (e.kind !== 'rel') continue;
    const seen = new Set([e.id]); let x = by.get(e.rel && e.rel.to), g = 0;
    while (x && x.kind === 'rel' && g++ < 5000) { if (x.id === e.id) { inCycle.add(e.id); break; } if (seen.has(x.id)) break; seen.add(x.id); x = by.get(x.rel && x.rel.to); }
    if (x && x.id === e.id) inCycle.add(e.id);
  }
  const go = (e, depth) => {
    if (res.has(e.id)) return res.get(e.id);
    let r;
    if (inCycle.has(e.id)) r = { bad: 'cycle' };
    else if (depth > 400) r = { bad: 'cycle' };
    else if (e.kind === 'zero') r = { sa: 0, sb: 0, ea: 0, eb: 0 };
    else if (e.kind === 'rel') {
      const to = by.get(e.rel && e.rel.to);
      if (!to) r = { bad: 'relmiss' };
      else {
        const tr = go(to, depth + 1);
        if (tr.bad) r = { bad: 'dep', dep: to.title || t('chr.untitled') };
        else {
          const rr = e.rel, ref = rr.from === 'end' ? [tr.ea, tr.eb] : [tr.sa, tr.sb], n = (rr.dir < 0 ? -1 : 1) * Math.abs(rr.n || 0);
          const a = chrAdd(ref[0], n, rr.u), b = chrAdd(ref[1], n, rr.u);
          r = { sa: Math.min(a, b), sb: Math.max(a, b), ea: Math.min(a, b), eb: Math.max(a, b) };
        }
      }
    } else if (e.y == null) r = { bad: 'nodate' };
    else {
      const s = chrSpan(e.y, e.m, e.d);
      if (e.kind === 'approx') { const a = chrAdd(s[0], -Math.abs(e.tol || 0), e.tolu || 'y'), b = chrAdd(s[1], Math.abs(e.tol || 0), e.tolu || 'y'); r = { sa: a, sb: b, ea: a, eb: b }; }
      else if (e.kind === 'range') {
        if (e.ey == null) r = { bad: 'nodate' };
        else { const q = chrSpan(e.ey, e.em, e.ed); r = { sa: s[0], sb: s[1], ea: q[0], eb: q[1] }; }
      } else r = { sa: s[0], sb: s[1], ea: s[0], eb: s[1] };
    }
    res.set(e.id, r);
    return r;
  };
  for (const e of evs) go(e, 0);
  return res;
}
/** Возраст героя на начало события: { min, max } в годах (min меньше нуля: возможно, ещё не родился) или null, если события «Рождение» нет. */
function chrAge(charId, e, sol) {
  const b = chrEvents().find(x => x.role === 'birth' && x.rc === charId); if (!b) return null;
  const br = sol.get(b.id), er = sol.get(e.id); if (!br || br.bad || !er || er.bad) return null;
  return { min: chrYearsBetween(br.sb, er.sa), max: chrYearsBetween(br.sa, er.sb), birth: b };
}
function chrAgeTxt(a) {
  if (!a) return '';
  if (a.max < 0) return t('chr.age.unborn');
  const lo = Math.max(a.min, 0);
  return (lo === a.max ? String(a.max) : lo + '–' + a.max) + ' ' + chrUnit(a.max, 'y');
}
/** Формальные противоречия: [{ code, ev, text, other }]. */
function chrProblems(sol) {
  sol = sol || chrSolve();
  const out = [], T = e => e.title || t('chr.untitled'), add = (code, ev, text, other) => out.push({ code, ev: ev.id, text, other: other ? other.id : '' });
  for (const e of chrEvents()) {
    const r = sol.get(e.id);
    if (r.bad === 'relmiss') add('relmiss', e, t('chr.p.relmiss', T(e)));
    else if (r.bad === 'cycle') add('cycle', e, t('chr.p.cycle', T(e)));
    else if (r.bad === 'dep') add('dep', e, t('chr.p.dep', T(e), r.dep));
    else if (r.bad === 'nodate') add('nodate', e, t('chr.p.nodate', T(e)));
    else if (e.kind === 'range' && r.sa > r.eb) add('range', e, t('chr.p.range', T(e)));
  }
  const chars = new Map(P.characters.map(c => [c.id, c]));
  for (const c of P.characters) {
    const births = chrEvents().filter(x => x.role === 'birth' && x.rc === c.id), deaths = chrEvents().filter(x => x.role === 'death' && x.rc === c.id);
    if (births.length > 1) add('twob', births[1], t('chr.p.twob', c.name || c.tag));
    if (deaths.length > 1) add('twod', deaths[1], t('chr.p.twod', c.name || c.tag));
    const b = births[0], d = deaths[0], br = b && sol.get(b.id), dr = d && sol.get(d.id);
    if (br && dr && !br.bad && !dr.bad && dr.eb < br.sa) add('death0', d, t('chr.p.death0', T(d), c.name || c.tag), b);
    for (const e of chrEvents()) {
      if (e === b || e === d || !(e.chars || []).includes(c.id) && e.rc !== c.id) continue;
      const er = sol.get(e.id); if (!er || er.bad) continue;
      if (br && !br.bad && er.sb < br.sa) add('birth', e, t('chr.p.birth', T(e), c.name || c.tag), b);
      if (dr && !dr.bad && er.sa > dr.eb) add('death', e, t('chr.p.death', T(e), c.name || c.tag), d);
    }
  }
  void chars;
  for (const e of chrEvents()) {
    const er = sol.get(e.id); if (!er || er.bad) continue;
    for (const id of e.after || []) { const x = chrEv(id), xr = x && sol.get(x.id); if (xr && !xr.bad && er.sb < xr.ea) add('order', e, t('chr.p.order', T(e), T(x)), x); }
    for (const id of e.before || []) { const x = chrEv(id), xr = x && sol.get(x.id); if (xr && !xr.bad && er.ea > xr.sb) add('order2', e, t('chr.p.order2', T(e), T(x)), x); }
  }
  return out;
}
const chrOverlap = (a, b) => a && b && !a.bad && !b.bad && a.sa <= b.eb && b.sa <= a.eb;
const chrCats = () => [...new Set(chrEvents().map(e => String(e.cat || '').trim()).filter(Boolean))];

/* ---------- изменение данных ---------- */
function chrAdd1(o) {
  if (chrEvents().length >= CHR_MAX) { toast(t('chr.limit', CHR_MAX)); return null; }
  const e = Object.assign({ id: uid('h'), title: '', desc: '', kind: 'exact', y: null, m: 0, d: 0, ey: null, em: 0, ed: 0, tol: 1, tolu: 'y', rel: { to: '', n: 1, u: 'y', dir: -1, from: 'start' },
    line: '', cat: '', chars: [], nodes: [], arts: [], alt: '', after: [], before: [], role: '', rc: '', story: false, at: Date.now() }, o || {});
  chrEvents().push(e); commit(true);
  return e;
}
function chrRemove(e) {
  P.tevents = chrEvents().filter(x => x !== e);
  for (const x of P.tevents) {
    x.after = (x.after || []).filter(i => i !== e.id); x.before = (x.before || []).filter(i => i !== e.id);
    if (x.rel && x.rel.to === e.id) x.rel.to = '';
  }
  commit(true);
}
function chrSetStory(e, on) {
  for (const x of chrEvents()) x.story = false;
  e.story = !!on; commit(true);
}
function chrSetKind(e, k) {
  e.kind = k;
  if (k === 'rel' && (!e.rel || typeof e.rel !== 'object')) e.rel = { to: '', n: 1, u: 'y', dir: -1, from: 'start' };
  if (k === 'rel' && !e.rel.to) { const s = chrEvents().find(x => x.story && x !== e) || chrEvents().find(x => x.kind === 'zero' && x !== e); if (s) e.rel.to = s.id; }
  commit(true);
}

/* ---------- файл ---------- */
const chrFileBase = () => (String(P.name || 'project').replace(/[^\wА-Яа-яЁё\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'project') + '-timeline';
function chrExportJson() {
  const nameOf = (list, key) => id => (list.find(x => x.id === id) || {})[key];
  const cn = nameOf(P.characters, 'name'), nn = nameOf(P.nodes, 'title'), an = nameOf(P.bible || [], 'title');
  const items = chrEvents().map(e => ({
    id: e.id, title: e.title, desc: e.desc, kind: e.kind, y: e.y, m: e.m, d: e.d, ey: e.ey, em: e.em, ed: e.ed, tol: e.tol, tolu: e.tolu, rel: e.rel,
    line: (chrLine(e.line) || {}).name || '', cat: e.cat, alt: e.alt, after: e.after, before: e.before, role: e.role, rc: cn(e.rc) || '', story: !!e.story,
    chars: (e.chars || []).map(cn).filter(Boolean), nodes: (e.nodes || []).map(nn).filter(Boolean), arts: (e.arts || []).map(an).filter(Boolean),
  }));
  saveFile(chrFileBase() + '.json', JSON.stringify({ vnmapTimeline: 1, cal: P.cal || null, lines: chrLines().map(l => ({ name: l.name, color: l.color, kind: l.kind })), events: items }, null, 2), 'application/json');
}
function chrToCsv() {
  const sol = chrSolve(), q = s => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"';
  const rows = [[t('chr.col.title'), t('chr.col.when'), t('chr.col.line'), t('chr.col.cat'), t('chr.col.who'), t('chr.csv.age'), t('chr.f.desc')].map(q).join(';')];
  const ord = chrEvents().slice().sort((a, b) => { const x = sol.get(a.id), y = sol.get(b.id); return (x.bad ? 1e18 : x.sa) - (y.bad ? 1e18 : y.sa); });
  for (const e of ord) {
    const ages = (e.chars || []).map(id => { const c = charById(id), a = c && chrAge(id, e, sol); return a ? (c.name || c.tag) + ': ' + chrAgeTxt(a) : ''; }).filter(Boolean).join('; ');
    rows.push([e.title, chrLabel(e), (chrLine(e.line) || {}).name || t('chr.line.def'), e.cat, (e.chars || []).map(id => (charById(id) || {}).name).filter(Boolean).join(', '), ages, e.desc].map(q).join(';'));
  }
  return '﻿' + rows.join('\r\n') + '\r\n';
}
/** Календарь из чужого файла: то же очищение, что и при открытии проекта. */
function chrCleanCal(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  const ms = (Array.isArray(c.months) ? c.months : []).filter(m => m && typeof m === 'object').slice(0, 48).map(m => ({ n: String(m.n == null ? '' : m.n).slice(0, 30) || '?', d: Math.min(Math.max(Math.trunc(Number(m.d)) || 30, 1), 400) }));
  const era = String(c.era || '').slice(0, 20);
  return c.type === 'custom' && ms.length ? { type: 'custom', era, months: ms } : era.trim() ? { type: 'greg', era, months: [] } : null;
}
/** Загрузить файл хронологии: линии находятся по названию, связи по названиям; повтор (то же название и время) пропускается. */
function chrImportText(text) {
  let d = null; try { d = JSON.parse(text); } catch (err) { d = null; }
  if (!d || d.vnmapTimeline !== 1 || !Array.isArray(d.events)) return null;
  const byName = (list, key, nm) => (list.find(o => chrNorm(o[key]) === chrNorm(nm)) || {}).id;
  if (!P.cal) P.cal = chrCleanCal(d.cal);
  for (const l of Array.isArray(d.lines) ? d.lines : []) {
    if (!l || !String(l.name || '').trim() || chrLines().some(x => chrNorm(x.name) === chrNorm(l.name)) || chrLines().length >= CHR_MAX_LINES) continue;
    chrLines().push({ id: uid('i'), name: String(l.name).trim().slice(0, 60), color: COLOR_NAMES.includes(l.color) ? l.color : 'blue', kind: CHR_LK.includes(l.kind) ? l.kind : 'other' });
  }
  const map = new Map(), made = []; let skip = 0;
  for (const x of d.events) {
    if (!x || typeof x !== 'object') continue;
    const lineId = x.line ? byName(chrLines(), 'name', x.line) || '' : '';
    const dup = chrEvents().find(o => chrNorm(o.title) === chrNorm(x.title) && o.kind === x.kind && o.y === x.y && o.m === x.m && o.d === x.d && (o.line || '') === lineId);
    if (dup) { map.set(x.id, dup.id); skip++; continue; }
    if (chrEvents().length >= CHR_MAX) break;
    const e = chrAdd1({ title: String(x.title || '').slice(0, 120), desc: String(x.desc || '').slice(0, 4000), kind: CHR_KINDS.includes(x.kind) ? x.kind : 'exact', y: chrInt(x.y), m: chrInt(x.m) || 0, d: chrInt(x.d) || 0,
      ey: chrInt(x.ey), em: chrInt(x.em) || 0, ed: chrInt(x.ed) || 0, tol: Math.abs(chrInt(x.tol) || 0), tolu: CHR_UNITS.includes(x.tolu) ? x.tolu : 'y', line: lineId, cat: String(x.cat || '').slice(0, 40), alt: String(x.alt || '').slice(0, 60),
      role: x.role === 'birth' || x.role === 'death' ? x.role : '', rc: x.rc ? byName(P.characters, 'name', x.rc) || '' : '', story: false });
    if (!e) break;
    e.rel = { to: x.rel && x.rel.to || '', n: Math.abs(chrInt(x.rel && x.rel.n) || 0), u: CHR_UNITS.includes(x.rel && x.rel.u) ? x.rel.u : 'y', dir: x.rel && x.rel.dir < 0 ? -1 : 1, from: x.rel && x.rel.from === 'end' ? 'end' : 'start' };
    e.chars = (Array.isArray(x.chars) ? x.chars : []).map(n => byName(P.characters, 'name', n)).filter(Boolean);
    e.nodes = (Array.isArray(x.nodes) ? x.nodes : []).map(n => byName(P.nodes, 'title', n)).filter(Boolean);
    e.arts = (Array.isArray(x.arts) ? x.arts : []).map(n => byName(P.bible || [], 'title', n)).filter(Boolean);
    e._after = x.after; e._before = x.before;
    map.set(x.id, e.id); made.push({ e, x });
  }
  for (const { e, x } of made) {                                 // ссылки на другие события переносим на новые id
    if (e.kind === 'rel') e.rel.to = map.get(e.rel.to) || '';
    e.after = (Array.isArray(e._after) ? e._after : []).map(i => map.get(i)).filter(Boolean); e.before = (Array.isArray(e._before) ? e._before : []).map(i => map.get(i)).filter(Boolean);
    delete e._after; delete e._before;
    if (x.story && !chrEvents().some(o => o.story)) e.story = true;
  }
  commit(true);
  return { add: made.length, skip };
}

/* ---------- окно ---------- */
let CHW = null;
const CHR_STEPS = [['d', 1], ['d', 2], ['d', 5], ['d', 10], ['mo', 1], ['mo', 2], ['mo', 3], ['mo', 6], ['y', 1], ['y', 2], ['y', 5], ['y', 10], ['y', 20], ['y', 50], ['y', 100], ['y', 200], ['y', 500], ['y', 1000], ['y', 2000], ['y', 5000], ['y', 10000], ['y', 100000]];
const chrStepDays = (u, n) => (u === 'd' ? n : u === 'mo' ? n * chrYL() / chrM() : n * chrYL());
/** Метки оси: [{ abs, label }] с шагом, при котором подписи не слипаются. */
function chrTicks(min, max, ppd, relMode) {
  let pick = CHR_STEPS[CHR_STEPS.length - 1];
  for (const s of CHR_STEPS) if (chrStepDays(s[0], s[1]) * ppd >= 84) { pick = s; break; }
  const [u, n] = pick, out = [];
  const lab = (abs, first) => {
    if (relMode) return chrOffsetTxt(abs, u);
    const p = chrParts(abs);
    if (u === 'y') return chrYearTxt(p.y);
    if (u === 'mo') return chrMonthName(p.m, false).slice(0, 3) + (p.m === 1 || first ? ' ' + chrYearTxt(p.y) : '');
    return p.d + ' ' + chrMonthName(p.m, true).slice(0, 3) + (p.d === 1 || first ? ' ' + chrYearTxt(p.y) : '');
  };
  if (u === 'd') { for (let a = Math.floor(min / n) * n, i = 0; a <= max && i < 400; a += n, i++) out.push({ abs: a, label: lab(a, i === 0) }); }
  else if (u === 'mo') {
    const p0 = chrParts(min), M = chrM(); let tot = Math.floor((p0.y * M + p0.m - 1) / n) * n;
    for (let i = 0; i < 400; i++, tot += n) { const y = Math.floor(tot / M), m = tot - y * M + 1, a = chrAbs(y, m, 1); if (a > max) break; out.push({ abs: a, label: lab(a, i === 0) }); }
  } else {
    let y = Math.floor(chrParts(min).y / n) * n;
    for (let i = 0; i < 400; i++, y += n) { const a = chrAbs(y, 1, 1); if (a > max) break; out.push({ abs: a, label: lab(a, i === 0) }); }
  }
  return out;
}
function openChron(o) {
  o = o || {};
  closePopover();
  if (CHW && CHW.m && !CHW.m.closed) { if (o.sel) CHW.select(o.sel); return CHW.m; }
  const st = { sel: '', view: 'tl', line: '', cat: '', ch: '', ppd: 0, fitNext: true, probs: false };
  const api = CHW = { m: null, select: id => select(id) };
  const main = h('div', { class: 'chr-main', id: 'chr-main' }), side = h('div', { class: 'chr-side', id: 'chr-side' });
  const fLine = h('select', { class: 'inp', id: 'chr-fline' }), fCat = h('select', { class: 'inp', id: 'chr-fcat' }), fChar = h('select', { class: 'inp', id: 'chr-fchar' });
  const probBtn = h('button', { class: 'btn sm', id: 'chr-probs', type: 'button' }), cnt = h('div', { class: 'hint', id: 'chr-count' });
  let sol = chrSolve();

  const visible = () => chrEvents().filter(e => (!st.line || (st.line === '\u0000' ? !e.line : e.line === st.line)) && (!st.cat || (st.cat === '\u0000' ? !e.cat : chrNorm(e.cat) === chrNorm(st.cat))) && (!st.ch || (e.chars || []).includes(st.ch) || e.rc === st.ch));
  function select(id) { st.sel = chrEv(id) ? id : ''; st.probs = false; paintMain(); paintSide(); if (st.sel) scrollToSel(); }
  function refresh(sideToo) { sol = chrSolve(); paintFilters(); paintMain(); if (sideToo) paintSide(); else paintProbBtn(); }
  function paintFilters() {
    const used = new Set(chrEvents().flatMap(e => e.chars || []).concat(chrEvents().map(e => e.rc).filter(Boolean)));
    fLine.replaceChildren(h('option', { value: '' }, t('chr.f.line.all')), ...chrLines().map(l => h('option', { value: l.id, selected: st.line === l.id }, l.name)), h('option', { value: '\u0000', selected: st.line === '\u0000' }, t('chr.line.def')));
    const cats = chrCats(); if (st.cat && st.cat !== '\u0000' && !cats.some(c => chrNorm(c) === chrNorm(st.cat))) st.cat = '';
    fCat.replaceChildren(h('option', { value: '' }, t('chr.f.cat.all')), ...cats.map(c => h('option', { value: c, selected: chrNorm(st.cat) === chrNorm(c) }, c)), h('option', { value: '\u0000', selected: st.cat === '\u0000' }, t('chr.cat.none')));
    if (st.ch && !used.has(st.ch)) st.ch = '';
    fChar.replaceChildren(h('option', { value: '' }, t('chr.f.char.all')), ...P.characters.filter(c => used.has(c.id)).map(c => h('option', { value: c.id, selected: st.ch === c.id }, c.name || c.tag)));
  }
  function paintProbBtn() {
    const n = chrProblems(sol).length;
    probBtn.replaceChildren(icon(n ? 'alert' : 'check', 14), n ? t('chr.probs', n) : t('chr.probs.ok')); probBtn.classList.toggle('warn', !!n);
    cnt.textContent = t('chr.count', chrEvents().length);
  }

  /* --- шкала --- */
  const LBL = 150, LANE_PAD = 6, ROW_H = 30;
  function laneList(evs) {
    const lanes = chrLines().map(l => ({ id: l.id, name: l.name, color: l.color, items: [] }));
    const def = { id: '', name: t('chr.line.def'), color: 'gray', items: [] };
    for (const e of evs) (lanes.find(l => l.id === e.line) || def).items.push(e);
    const all = def.items.length || !lanes.length ? [def, ...lanes] : lanes;
    return st.line ? all.filter(l => l.items.length || l.id === (st.line === '\u0000' ? '' : st.line)) : all.filter(l => l.items.length || chrLines().length);
  }
  function scale(dated) {
    let min = Infinity, max = -Infinity;
    for (const e of dated) { const r = sol.get(e.id); min = Math.min(min, r.sa); max = Math.max(max, r.eb); }
    if (!isFinite(min)) { min = chrAbs(0, 1, 1); max = min + chrYL(); }
    const span = Math.max(max - min, 1), pad = span * 0.04 + 1;
    return { min: min - pad, max: max + pad };
  }
  const viewW = () => Math.max((main.clientWidth || 800) - LBL - 30, 300);
  function paintMain() {
    const evs = visible(), dated = evs.filter(e => !sol.get(e.id).bad), undated = evs.filter(e => sol.get(e.id).bad);
    const probs = chrProblems(sol), bad = new Map(); for (const p of probs) (bad.get(p.ev) || bad.set(p.ev, []).get(p.ev)).push(p.text);
    paintProbBtn();
    if (!chrEvents().length) { main.replaceChildren(h('div', { class: 'empty', id: 'chr-empty' }, t('chr.empty'))); return; }
    if (!evs.length) { main.replaceChildren(h('div', { class: 'empty', id: 'chr-nofit' }, t('chr.nofit'))); return; }
    if (st.view === 'list') { paintList(evs, bad); return; }
    const sc = scale(dated), span = sc.max - sc.min;
    if (!st.ppd || st.fitNext) { st.ppd = Math.min(Math.max((viewW() - 240) / span, 0.00002), 400); st.fitNext = false; }
    st.ppd = Math.min(Math.max(st.ppd, 0.00002), 400);
    if (span * st.ppd > 60000) st.ppd = 60000 / span;
    const ppd = st.ppd, X = abs => (abs - sc.min) * ppd, W = Math.max(span * ppd, viewW() - 240) + 260;
    const cv = h('div', { class: 'chr-cv', id: 'chr-cv', style: { width: (W + LBL) + 'px' } });
    const axis = h('div', { class: 'chr-axis' }, h('div', { class: 'chr-ll head' }));
    const relMode = chrRelMode(), ticks = chrTicks(sc.min, sc.max, ppd, relMode);
    const tickBox = h('div', { class: 'chr-ticks', style: { left: LBL + 'px', width: W + 'px' } });
    for (const tk of ticks) tickBox.append(h('div', { class: 'chr-tick', style: { left: X(tk.abs) + 'px' } }, h('span', tk.label)));
    axis.append(tickBox); cv.append(axis);
    const grid = h('div', { class: 'chr-grid', style: { left: LBL + 'px', width: W + 'px' } });
    for (const tk of ticks) grid.append(h('i', { style: { left: X(tk.abs) + 'px' } }));
    const lanesEl = h('div', { class: 'chr-lanes' }); let totalH = 0;
    for (const ln of laneList(dated)) {
      const items = ln.items.filter(e => !sol.get(e.id).bad).sort((a, b) => sol.get(a.id).sa - sol.get(b.id).sa), rowsEnd = [], place = [];
      for (const e of items) {
        const r = sol.get(e.id), x0 = X(r.sa), w = X(r.eb) - x0, textW = Math.min(((e.title || t('chr.untitled')).length + 3) * 7.1, 260);
        const barW = w >= textW + 18 ? w : 0, pw = Math.max(w, 12), elW = barW || pw + 14 + textW, endPx = x0 + elW;
        let row = rowsEnd.findIndex(en => en + 6 <= x0); if (row < 0) { row = rowsEnd.length; rowsEnd.push(0); }
        rowsEnd[row] = endPx; place.push({ e, r, x0, w, barW, pw, elW, row });
      }
      const h0 = Math.max(rowsEnd.length, 1) * ROW_H + LANE_PAD * 2;
      const lane = h('div', { class: 'chr-lane', 'data-line': ln.id, style: { height: h0 + 'px', width: (W + LBL) + 'px' } },
        h('div', { class: 'chr-ll', style: { height: h0 + 'px' } }, h('span', { class: 'sdot', style: { background: palColor(ln.color || 'gray') } }), h('span', { class: 'chr-ln' }, ln.name)));
      for (const p of place) lane.append(chrEventEl(p, bad.get(p.e.id), LBL, ROW_H, LANE_PAD, () => select(p.e.id)));
      lanesEl.append(lane); totalH += h0;
    }
    grid.style.height = totalH + 'px'; cv.append(grid, lanesEl);
    const story = chrEvents().find(e => e.story && !sol.get(e.id).bad);
    if (story) { const r = sol.get(story.id); cv.append(h('div', { class: 'chr-story', 'data-tip': story.title || t('chr.f.story'), style: { left: (LBL + X((r.sa + r.eb) / 2)) + 'px', height: totalH + 'px' } }, h('span', story.title || t('chr.f.story')))); }
    const wrap = h('div', { class: 'chr-scroll', id: 'chr-scroll' }, cv);
    wrap.addEventListener('wheel', ev => { if (!ev.ctrlKey && !ev.metaKey) return; ev.preventDefault(); const f = ev.deltaY < 0 ? 1.25 : 0.8, rect = wrap.getBoundingClientRect(), ax = ev.clientX - rect.left + wrap.scrollLeft - LBL; zoomAt(f, ax); }, { passive: false });
    const parts = [wrap];
    if (undated.length) parts.push(h('div', { class: 'chr-undated hint', id: 'chr-undated' }, t('chr.nodate', ''), ...undated.slice(0, 12).map(e => h('button', { class: 'chip chr-un' + (e.id === st.sel ? ' on' : ''), type: 'button', 'data-id': e.id, onclick: () => select(e.id) }, e.title || t('chr.untitled')))));
    main.replaceChildren(...parts);
    st.sc = sc; st.totalH = totalH;
  }
  function chrEventEl(p, probs, LBL, ROW_H, PAD, onPick) {
    const e = p.e, ln = chrLine(e.line), color = palColor((ln && ln.color) || 'blue');
    const cls = 'chr-ev ' + e.kind + (p.barW ? ' bar' : ' dot') + (e.id === st.sel ? ' sel' : '') + (probs ? ' bad' : '') + (e.alt ? ' alt' : '') + (e.story ? ' story' : '');
    const left = LBL + p.x0, top = PAD + p.row * ROW_H;
    const tip = [e.title || t('chr.untitled'), chrLabel(e)].concat(e.alt ? [t('chr.alt.h') + ': ' + e.alt] : []).concat(probs || []).join('\n');
    const el = h('button', { class: cls, type: 'button', 'data-id': e.id, 'data-tip': tip, style: { left: left + 'px', top: top + 'px', width: p.elW + 'px' }, onclick: onPick });
    el.style.setProperty('--c', color);
    if (p.barW) el.append(h('span', { class: 'chr-et' }, (e.alt ? '≠ ' : '') + (e.title || t('chr.untitled'))));
    else el.append(h('i', { class: 'chr-pt', style: { width: p.pw + 'px' } }), h('span', { class: 'chr-et' }, (e.alt ? '≠ ' : '') + (e.title || t('chr.untitled'))));
    return el;
  }
  function paintList(evs, bad) {
    const rows = evs.slice().sort((a, b) => { const x = sol.get(a.id), y = sol.get(b.id); return (x.bad ? 1e18 : x.sa) - (y.bad ? 1e18 : y.sa); });
    const tb = h('table', { class: 'chr-tbl', id: 'chr-tbl' }, h('thead', h('tr', h('th', t('chr.col.title')), h('th', t('chr.col.when')), h('th', t('chr.col.line')), h('th', t('chr.col.cat')), h('th', t('chr.col.who')))),
      h('tbody', ...rows.map(e => {
        const ages = (e.chars || []).map(id => { const c = charById(id), a = c && chrAge(id, e, sol); return c ? (c.name || c.tag) + (a ? ' (' + chrAgeTxt(a) + ')' : '') : ''; }).filter(Boolean).join(', ');
        return h('tr', { class: 'chr-row' + (e.id === st.sel ? ' on' : '') + (bad.get(e.id) ? ' bad' : ''), 'data-id': e.id, onclick: () => select(e.id) },
          h('td', (bad.get(e.id) ? '⚠ ' : '') + (e.alt ? '≠ ' : '') + (e.title || t('chr.untitled'))), h('td', chrLabel(e)), h('td', (chrLine(e.line) || {}).name || t('chr.line.def')), h('td', e.cat || ''), h('td', ages));
      })));
    main.replaceChildren(h('div', { class: 'chr-scroll' }, tb));
  }
  function zoomAt(f, ax) {
    const wrap = document.getElementById('chr-scroll'); if (!wrap || st.view !== 'tl') return;
    const before = ax / st.ppd; st.ppd = Math.min(Math.max(st.ppd * f, 0.00002), 400); paintMain();
    const w2 = document.getElementById('chr-scroll'); if (w2 && ax != null) w2.scrollLeft = before * st.ppd - (ax - w2.scrollLeft) + LBL * 0;
  }
  function scrollToSel() {
    const wrap = document.getElementById('chr-scroll'), el = wrap && wrap.querySelector('.chr-ev.sel'); if (!el) return;
    const x = el.offsetLeft - LBL; if (x < wrap.scrollLeft || x > wrap.scrollLeft + wrap.clientWidth - 200) wrap.scrollLeft = Math.max(x - 100, 0);
  }

  /* --- правая панель: событие --- */
  const pickPop = (anchor, items, onPick) => {
    const list = h('div', { class: 'plist' });
    items.forEach(it => list.append(h('div', { class: 'pi', onclick: () => { closePopover(); onPick(it.id); } }, it.color ? h('span', { class: 'dot big', style: { background: palColor(it.color) } }) : null, h('div', { class: 'pi-t' }, h('div', { class: 'pi-n' }, it.label)))));
    if (!items.length) list.append(h('div', { class: 'empty small' }, t('chr.l.pick.none')));
    popover(anchor, h('div', { class: 'picker' }, list), { cls: 'pick-pop' });
  };
  const num = (v, min, max) => { const n = chrInt(v); return n == null ? null : Math.min(Math.max(n, min), max); };
  const monthSel = (val, cb, id) => {
    const s = h('select', { class: 'inp', id }, h('option', { value: '0' }, '—'), ...Array.from({ length: chrM() }, (_, i) => h('option', { value: String(i + 1), selected: val === i + 1 }, chrMonthName(i + 1, false))));
    s.addEventListener('change', () => cb(Number(s.value))); return s;
  };
  function dateRow(e, keys, id) {                  // keys: ['y','m','d'] или ['ey','em','ed']
    const [ky, km, kd] = keys;
    const yi = h('input', { class: 'inp chr-y', id: id + '-y', type: 'number', value: e[ky] == null ? '' : e[ky], placeholder: t('chr.f.year') });
    const di = h('input', { class: 'inp chr-d', id: id + '-d', type: 'number', min: '1', max: '400', value: e[kd] || '', placeholder: t('chr.f.day') });
    yi.addEventListener('input', () => { e[ky] = num(yi.value, -10000000, 10000000); commit(); refresh(false); });
    di.addEventListener('input', () => { e[kd] = num(di.value, 0, 400) || 0; commit(); refresh(false); });
    const ms = monthSel(e[km] || 0, v => { e[km] = v; commit(true); refresh(true); }, id + '-m');
    return h('div', { class: 'chr-date' }, yi, ms, di);
  }
  const eventPicker = (e, anchor, onPick) => pickPop(anchor, chrEvents().filter(x => x !== e).map(x => ({ id: x.id, label: (x.title || t('chr.untitled')) + ' · ' + chrLabel(x) })), onPick);
  function paintSide() {
    const e = chrEv(st.sel);
    if (st.probs) { paintProbs(); return; }
    if (!e) { side.replaceChildren(h('div', { class: 'empty', id: 'chr-nosel' }, t('chr.nosel'))); return; }
    const title = h('input', { class: 'inp chr-title', id: 'chr-title', type: 'text', value: e.title, maxlength: '120', placeholder: t('chr.untitled') });
    title.addEventListener('input', () => { e.title = title.value; commit(); refresh(false); });
    const desc = h('textarea', { class: 'ta', id: 'chr-desc', rows: 3, placeholder: t('chr.f.desc') }); desc.value = e.desc || '';
    desc.addEventListener('input', () => { e.desc = desc.value.slice(0, 4000); commit(); });
    const kindSeg = segmented(CHR_KINDS.map(k => ({ value: k, label: t('chr.k.' + k) })), e.kind, v => { chrSetKind(e, v); refresh(true); }, 'chr-kind'); kindSeg.id = 'chr-kind';
    const when = h('div', { class: 'chr-when', id: 'chr-when' });
    if (e.kind === 'zero') when.append(h('div', { class: 'hint' }, t('chr.zero.h')));
    else if (e.kind === 'rel') {
      const r = e.rel, to = chrEv(r.to);
      const n = h('input', { class: 'inp chr-n', id: 'chr-reln', type: 'number', min: '0', value: r.n }); n.addEventListener('input', () => { r.n = Math.abs(num(n.value, 0, 1000000) || 0); commit(); refresh(false); });
      const u = h('select', { class: 'inp', id: 'chr-relu' }, ...CHR_UNITS.map(k => h('option', { value: k, selected: r.u === k }, t('chr.u.' + k)))); u.addEventListener('change', () => { r.u = u.value; commit(true); refresh(true); });
      const dir = segmented([{ value: -1, label: t('chr.rel.b') }, { value: 1, label: t('chr.rel.a') }], r.dir < 0 ? -1 : 1, v => { r.dir = v; commit(true); refresh(true); }, 'chr-reldir'); dir.id = 'chr-reldir';
      const from = segmented([{ value: 'start', label: t('chr.rel.fs') }, { value: 'end', label: t('chr.rel.fe') }], r.from === 'end' ? 'end' : 'start', v => { r.from = v; commit(true); refresh(true); }, 'chr-relfrom'); from.id = 'chr-relfrom';
      const pick = h('button', { class: 'btn', id: 'chr-relto', type: 'button', onclick: ev => eventPicker(e, ev.currentTarget, id => { r.to = id; commit(true); refresh(true); }) }, to ? (to.title || t('chr.untitled')) : t('chr.rel.none'));
      when.append(field(t('chr.rel.to'), pick), h('div', { class: 'chr-relrow' }, n, u, dir), from, h('div', { class: 'hint' }, t('chr.rel.h')));
    } else {
      when.append(field(e.kind === 'range' ? t('chr.f.from') : t('chr.f.when'), dateRow(e, ['y', 'm', 'd'], 'chr-d1'), t('chr.f.date.h')));
      if (e.kind === 'range') when.append(field(t('chr.f.end'), dateRow(e, ['ey', 'em', 'ed'], 'chr-d2')));
      if (e.kind === 'approx') {
        const tol = h('input', { class: 'inp chr-n', id: 'chr-tol', type: 'number', min: '0', value: e.tol }); tol.addEventListener('input', () => { e.tol = Math.abs(num(tol.value, 0, 1000000) || 0); commit(); refresh(false); });
        const tu = h('select', { class: 'inp', id: 'chr-tolu' }, ...CHR_UNITS.map(k => h('option', { value: k, selected: (e.tolu || 'y') === k }, t('chr.u.' + k)))); tu.addEventListener('change', () => { e.tolu = tu.value; commit(true); refresh(true); });
        when.append(field(t('chr.f.tol'), h('div', { class: 'chr-relrow' }, tol, tu), t('chr.f.tol.h')));
      }
    }
    const r0 = sol.get(e.id), calc = h('div', { class: 'chr-calc', id: 'chr-calc' }, r0.bad ? h('div', { class: 'hint' }, t('chr.calc.nodate')) : h('div', { class: 'chr-calc-t' }, t('chr.calc.at', chrRelMode() ? chrLabelAbs(r0) : (r0.sa === r0.sb && r0.ea === r0.eb ? chrFmtAbs(r0.sa) : r0.sa === r0.eb ? chrFmtAbs(r0.sa) : chrFmtAbs(r0.sa) + ' – ' + chrFmtAbs(r0.eb)))));
    const lineSel = h('select', { class: 'inp', id: 'chr-line' }, h('option', { value: '' }, t('chr.line.def')), ...chrLines().map(l => h('option', { value: l.id, selected: e.line === l.id }, l.name)));
    lineSel.addEventListener('change', () => { e.line = lineSel.value; commit(true); refresh(false); });
    const cat = h('input', { class: 'inp', id: 'chr-cat', type: 'text', value: e.cat || '', maxlength: '40', placeholder: t('chr.f.cat.ph'), list: 'chr-cats' });
    cat.addEventListener('input', () => { e.cat = cat.value.trim().slice(0, 40); commit(); paintFilters(); paintMain(); });
    const cdl = h('datalist', { id: 'chr-cats' }, ...chrCats().map(c => h('option', { value: c })));
    const alt = h('input', { class: 'inp', id: 'chr-alt', type: 'text', value: e.alt || '', maxlength: '60', placeholder: t('chr.f.alt.ph'), list: 'chr-alts' });
    const altBox = h('div', { id: 'chr-altbox' });
    const paintAlt = () => {                                   // список альтернатив обновляется на месте: полная перерисовка карточки съела бы нажатие на соседнюю кнопку
      const same = e.alt ? chrEvents().filter(x => x !== e && x.alt === e.alt) : [];
      altBox.replaceChildren(...(same.length ? [h('div', { class: 'chips chr-altlist' }, h('span', { class: 'hint' }, t('chr.alt.h') + ':'), ...same.map(x => h('button', { class: 'chip', type: 'button', onclick: () => select(x.id) }, x.title || t('chr.untitled'))))] : []));
    };
    alt.addEventListener('input', () => { e.alt = alt.value.trim().slice(0, 60); commit(); paintMain(); paintAlt(); });
    paintAlt();
    const adl = h('datalist', { id: 'chr-alts' }, ...[...new Set(chrEvents().map(x => x.alt).filter(Boolean))].map(c => h('option', { value: c })));
    const chips = (kind, items, pool, labelOf, add) => h('div', { class: 'chips' }, ...(items.length ? items : [h('span', { class: 'hint' }, t('chr.l.none'))]),
      h('button', { class: 'btn sm chr-add', id: 'chr-add-' + kind, type: 'button', onclick: ev => pickPop(ev.currentTarget, pool().filter(x => !(e[kind] || []).includes(x.id)), id => { e[kind] = [...(e[kind] || []), id]; commit(true); refresh(true); }) }, icon('plus', 13), t('chr.l.add')));
    const chip = (kind, id, label, open) => h('span', { class: 'chip on chr-chip', 'data-kind': kind, 'data-id': id }, open ? h('button', { class: 'bb-chip-l', type: 'button', onclick: open }, label) : h('span', label),
      h('button', { class: 'bb-chip-x', type: 'button', onclick: () => { e[kind] = (e[kind] || []).filter(x => x !== id); commit(true); refresh(true); } }, icon('x', 11)));
    const cs = (e.chars || []).map(id => charById(id)).filter(Boolean), ns = (e.nodes || []).map(id => nodeById(id)).filter(Boolean), as = (e.arts || []).map(id => (typeof bbById === 'function' ? bbById(id) : null)).filter(Boolean);
    const afterC = (e.after || []).map(chrEv).filter(Boolean), beforeC = (e.before || []).map(chrEv).filter(Boolean);
    const roleSel = segmented([{ value: '', label: t('chr.role.none') }, { value: 'birth', label: t('chr.role.birth') }, { value: 'death', label: t('chr.role.death') }], e.role || '', v => { e.role = v; if (!v) e.rc = ''; commit(true); refresh(true); }, 'chr-role'); roleSel.id = 'chr-role';
    const rcSel = e.role ? h('select', { class: 'inp', id: 'chr-rc' }, h('option', { value: '' }, '—'), ...P.characters.map(c => h('option', { value: c.id, selected: e.rc === c.id }, c.name || c.tag))) : null;
    if (rcSel) rcSel.addEventListener('change', () => { e.rc = rcSel.value; commit(true); refresh(true); });
    const ages = (e.chars || []).concat(e.rc && !(e.chars || []).includes(e.rc) ? [e.rc] : []).map(id => { const c = charById(id), a = c && chrAge(id, e, sol); return a ? h('div', { class: 'chr-age', 'data-id': id }, t('chr.age.line', c.name || c.tag, chrAgeTxt(a))) : null; }).filter(Boolean);
    const par = chrEvents().filter(x => x !== e && chrOverlap(sol.get(e.id), sol.get(x.id)) && !(e.alt && x.alt === e.alt));
    const mine = chrProblems(sol).filter(p => p.ev === e.id || p.other === e.id);
    side.replaceChildren(
      h('div', { class: 'chr-acts' },
        h('button', { class: 'btn sm', id: 'chr-dup', type: 'button', onclick: () => { const c = chrAdd1(JSON.parse(JSON.stringify(Object.assign({}, e, { id: undefined, title: (e.title || '') + ' 2', story: false })))); if (c) { refresh(true); select(c.id); } } }, icon('layers', 14), t('chr.dup')),
        h('span', { class: 'grow' }),
        h('button', { class: 'btn sm danger', id: 'chr-del', type: 'button', onclick: async () => { if (!(await confirmDlg({ title: t('chr.del.q'), text: t('chr.del.t', e.title || t('chr.untitled')), ok: t('chr.del'), danger: true }))) return; chrRemove(e); st.sel = ''; refresh(true); } }, icon('trash', 14), t('chr.del'))),
      title, desc, field(t('chr.f.kind'), kindSeg), when, calc,
      mine.length ? h('div', { class: 'chr-bads', id: 'chr-bads' }, ...mine.map(p => h('div', { class: 'chr-bad' }, icon('alert', 13), p.text))) : null,
      h('div', { class: 'chr-meta' }, field(t('chr.f.line'), lineSel), field(t('chr.f.cat'), cat)), cdl,
      field(t('chr.f.alt'), alt, t('chr.f.alt.h')), adl,
      altBox,
      h('div', { class: 'chr-sec' }, h('div', { class: 'bb-sh' }, t('chr.l.h')),
        field(t('chr.l.chars'), chips('chars', cs.map(c => chip('chars', c.id, c.name || c.tag)), () => P.characters.map(c => ({ id: c.id, label: c.name || c.tag, color: c.color })))),
        field(t('chr.l.nodes'), chips('nodes', ns.map(n => chip('nodes', n.id, n.title, () => { api.m.close(); focusNode(n.id); })), () => P.nodes.filter(n => n.type !== 'note').map(n => ({ id: n.id, label: n.title, color: n.color })))),
        typeof bbList === 'function' ? field(t('chr.l.arts'), chips('arts', as.map(a => chip('arts', a.id, a.title || t('bb.untitled'), () => { api.m.close(); openBible({ sel: a.id }); })), () => bbList().map(a => ({ id: a.id, label: a.title || t('bb.untitled'), color: BB_COLOR[a.st] })))) : null),
      h('div', { class: 'chr-sec' }, field(t('chr.f.role'), h('div', { class: 'chr-rolerow' }, roleSel, rcSel), t('chr.f.role.h')),
        ages.length ? h('div', { class: 'chr-ages', id: 'chr-ages' }, h('div', { class: 'bb-sh' }, t('chr.age.h')), ...ages) : null),
      h('div', { class: 'chr-sec' }, field(t('chr.f.after'), chips('after', afterC.map(x => chip('after', x.id, x.title || t('chr.untitled'))), () => chrEvents().filter(x => x !== e).map(x => ({ id: x.id, label: x.title || t('chr.untitled') }))), t('chr.f.order.h')),
        field(t('chr.f.before'), chips('before', beforeC.map(x => chip('before', x.id, x.title || t('chr.untitled'))), () => chrEvents().filter(x => x !== e).map(x => ({ id: x.id, label: x.title || t('chr.untitled') }))))),
      par.length ? h('div', { class: 'chr-sec', id: 'chr-par' }, h('div', { class: 'bb-sh' }, t('chr.par.h')), h('div', { class: 'chips' }, ...par.slice(0, 14).map(x => h('button', { class: 'chip', type: 'button', onclick: () => select(x.id) }, x.title || t('chr.untitled'))))) : null,
      h('div', { class: 'chr-sec' }, field(t('chr.f.story'), switchEl(!!e.story, v => { chrSetStory(e, v); refresh(true); }), t('chr.f.story.h'))));
  }
  const chrLabelAbs = r => (r.sa === r.eb ? chrOffsetTxt(r.sa, 'y') + ' (' + chrOffsetTxt(r.sa, 'd') + ')' : chrOffsetTxt(r.sa, 'y') + ' – ' + chrOffsetTxt(r.eb, 'y'));
  function paintProbs() {
    const ps = chrProblems(sol);
    side.replaceChildren(h('div', { class: 'bb-sh' }, t('chr.probs.h')), h('div', { class: 'hint' }, t('chr.probs.hint')),
      ps.length ? h('div', { class: 'chr-pl', id: 'chr-pl' }, ...ps.map(p => h('button', { class: 'chr-pr', type: 'button', 'data-ev': p.ev, onclick: () => select(p.ev) }, icon('alert', 13), p.text))) : h('div', { class: 'empty small', id: 'chr-pok' }, t('chr.probs.ok')));
  }

  /* --- панель сверху --- */
  fLine.addEventListener('change', () => { st.line = fLine.value; st.fitNext = true; paintMain(); });
  fCat.addEventListener('change', () => { st.cat = fCat.value; st.fitNext = true; paintMain(); });
  fChar.addEventListener('change', () => { st.ch = fChar.value; st.fitNext = true; paintMain(); });
  probBtn.addEventListener('click', () => { st.probs = !st.probs; paintSide(); });
  const viewSeg = segmented([{ value: 'tl', label: t('chr.view.tl'), icon: 'timeline' }, { value: 'list', label: t('chr.view.list'), icon: 'rows' }], st.view, v => { st.view = v; paintMain(); }, 'chr-view'); viewSeg.id = 'chr-view';
  const fileMenu = ev => menuAt(ev.currentTarget, [
    { label: t('chr.exp.json'), icon: 'download', onClick: () => chrExportJson() },
    { label: t('chr.exp.csv'), icon: 'table', onClick: () => saveFile(chrFileBase() + '.csv', chrToCsv(), 'text/csv') },
    { label: t('chr.imp'), icon: 'upload', onClick: () => pickFiles('.json,application/json', false, async fl => { const r = chrImportText(await fl[0].text()); if (!r) { toast(t('chr.imp.bad')); return; } toast(t('chr.imp.done', r.add, r.skip)); st.fitNext = true; refresh(true); }) },
  ]);
  openModal({
    cls: 'chr-m', onClose: () => { if (CHW === api) CHW = null; },
    build: m => {
      api.m = m;
      paintFilters();
      const bar = h('div', { class: 'chr-bar' },
        h('button', { class: 'btn primary', id: 'chr-new', type: 'button', onclick: () => { const e = chrAdd1({ line: st.line && st.line !== '\u0000' ? st.line : '' }); if (e) { sol = chrSolve(); st.fitNext = true; select(e.id); setTimeout(() => { const ti = document.getElementById('chr-title'); if (ti) ti.focus(); }, 30); } } }, icon('plus', 15), t('chr.new')),
        viewSeg, fLine, fCat, fChar,
        h('button', { class: 'btn icon sm', id: 'chr-zout', type: 'button', 'data-tip': t('chr.zout'), onclick: () => zoomAt(0.8, (document.getElementById('chr-scroll') || {}).scrollLeft || 0) }, icon('minus', 15)),
        h('button', { class: 'btn icon sm', id: 'chr-zin', type: 'button', 'data-tip': t('chr.zin'), onclick: () => zoomAt(1.25, (document.getElementById('chr-scroll') || {}).scrollLeft || 0) }, icon('plus', 15)),
        h('button', { class: 'btn sm', id: 'chr-fit', type: 'button', onclick: () => { st.fitNext = true; paintMain(); } }, icon('fit', 14), t('chr.fit')),
        h('span', { class: 'grow' }), probBtn,
        h('button', { class: 'btn sm', id: 'chr-lines', type: 'button', onclick: () => openChronLines(() => { refresh(true); }) }, t('chr.lines')),
        h('button', { class: 'btn sm', id: 'chr-calbtn', type: 'button', onclick: () => openChronCal(() => { st.fitNext = true; refresh(true); }) }, t('chr.cal')),
        h('button', { class: 'btn icon sm', id: 'chr-file', type: 'button', 'data-tip': t('chr.file'), onclick: fileMenu }, icon('save', 15)));
      if (o.sel && chrEv(o.sel)) st.sel = o.sel;
      const body = h('div', { class: 'chr-body' }, main, side);
      const wrap = h('div', { class: 'm-wrap' }, modalHead(t('chr.title'), m, cnt), bar, body);
      setTimeout(() => { paintMain(); paintSide(); scrollToSel(); }, 0);
      return wrap;
    }
  });
  return api.m;
}

/* ---------- календарь и линии ---------- */
function openChronCal(onDone) {
  const c0 = chrCalObj(), cal = { type: c0.type === 'custom' ? 'custom' : 'greg', era: c0.era || '', months: (c0.months || []).map(m => ({ n: m.n, d: m.d })) };
  if (cal.type === 'custom' && !cal.months.length) cal.months = Array.from({ length: 12 }, (_, i) => ({ n: t('chr.cal.def', i + 1), d: 30 }));
  const apply = () => { P.cal = cal.type === 'custom' && cal.months.length ? { type: 'custom', era: cal.era.slice(0, 20), months: cal.months.map(m => ({ n: String(m.n || '').slice(0, 30) || '?', d: Math.min(Math.max(Math.trunc(Number(m.d)) || 1, 1), 400) })) } : (cal.era.trim() ? { type: 'greg', era: cal.era.slice(0, 20), months: [] } : null); commit(true); onDone && onDone(); };
  openModal({
    cls: 'dlg wide chr-calm', build: m => {
      const body = h('div', { class: 'chr-calbody', id: 'chr-calbody' });
      const paint = () => {
        const typeSeg = segmented([{ value: 'greg', label: t('chr.cal.greg') }, { value: 'custom', label: t('chr.cal.custom') }], cal.type, v => { cal.type = v; if (v === 'custom' && !cal.months.length) cal.months = Array.from({ length: 12 }, (_, i) => ({ n: t('chr.cal.def', i + 1), d: 30 })); paint(); }, 'chr-caltype'); typeSeg.id = 'chr-caltype';
        const era = h('input', { class: 'inp', id: 'chr-cal-era', type: 'text', value: cal.era, maxlength: '20', placeholder: t('chr.cal.era.ph') }); era.addEventListener('input', () => { cal.era = era.value; });
        body.replaceChildren(typeSeg, field(t('chr.cal.era'), era));
        if (cal.type === 'custom') {
          body.append(h('div', { class: 'hint' }, t('chr.cal.h')), h('div', { class: 'lbl' }, t('chr.cal.months')));
          cal.months.forEach((mo, i) => {
            const n = h('input', { class: 'inp', type: 'text', value: mo.n, maxlength: '30', 'aria-label': t('chr.cal.mname') }); n.addEventListener('input', () => { mo.n = n.value; });
            const d = h('input', { class: 'inp chr-n', type: 'number', min: '1', max: '400', value: mo.d, 'aria-label': t('chr.cal.mdays') }); d.addEventListener('input', () => { mo.d = Number(d.value); });
            body.append(h('div', { class: 'chr-calrow', 'data-i': i }, h('span', { class: 'hint' }, String(i + 1)), n, d, h('button', { class: 'btn icon sm', type: 'button', 'data-tip': t('chr.del'), onclick: () => { if (cal.months.length > 1) { cal.months.splice(i, 1); paint(); } } }, icon('x', 13))));
          });
          body.append(h('div', { class: 'row-actions left' }, h('button', { class: 'btn sm', id: 'chr-cal-add', type: 'button', onclick: () => { cal.months.push({ n: t('chr.cal.def', cal.months.length + 1), d: 30 }); paint(); } }, icon('plus', 13), t('chr.cal.add')),
            h('button', { class: 'btn sm', id: 'chr-cal-tpl', type: 'button', onclick: () => { cal.months = Array.from({ length: 12 }, (_, i) => ({ n: t('chr.cal.def', i + 1), d: 30 })); paint(); } }, t('chr.cal.tpl'))));
        }
      };
      paint();
      return h('div', { class: 'm-wrap' }, modalHead(t('chr.cal.title'), m), h('div', { class: 'dlg-body' }, body, h('div', { class: 'dlg-actions' }, h('button', { class: 'btn', type: 'button', onclick: () => m.close() }, t('c.cancel')), h('button', { class: 'btn primary', id: 'chr-cal-ok', type: 'button', onclick: () => { apply(); m.close(); } }, t('c.save') || 'OK'))));
    }
  });
}
function openChronLines(onDone) {
  openModal({
    cls: 'dlg wide chr-linem', build: m => {
      const list = h('div', { class: 'chr-linelist', id: 'chr-linelist' });
      const paint = () => {
        list.replaceChildren(...chrLines().map((l, i) => {
          const n = h('input', { class: 'inp', type: 'text', value: l.name, maxlength: '60', 'aria-label': t('chr.line.name') }); n.addEventListener('input', () => { l.name = n.value.slice(0, 60); commit(); });
          const k = h('select', { class: 'inp' }, ...CHR_LK.map(x => h('option', { value: x, selected: l.kind === x }, t('chr.lk.' + x)))); k.addEventListener('change', () => { l.kind = k.value; commit(true); });
          const col = h('button', { class: 'hsw', type: 'button', style: { background: palColor(l.color || 'blue') }, onclick: ev => menuAt(ev.currentTarget, [{ swatches: { value: l.color, onPick: c => { l.color = c || 'blue'; commit(true); paint(); } } }]) });
          return h('div', { class: 'chr-linerow', 'data-id': l.id }, col, n, k,
            h('button', { class: 'btn icon sm', type: 'button', 'data-tip': t('bb.up'), onclick: () => { if (i > 0) { const a = chrLines(); [a[i - 1], a[i]] = [a[i], a[i - 1]]; commit(true); paint(); } } }, icon('up', 13)),
            h('button', { class: 'btn icon sm danger', type: 'button', 'data-tip': t('chr.del'), onclick: async () => { if (!(await confirmDlg({ title: t('chr.line.del.q'), text: t('chr.line.del.t', l.name), ok: t('chr.del'), danger: true }))) return; P.tlines = chrLines().filter(x => x !== l); for (const e of chrEvents()) if (e.line === l.id) e.line = ''; commit(true); paint(); } }, icon('trash', 13)));
        }));
      };
      paint();
      return h('div', { class: 'm-wrap' }, modalHead(t('chr.lines.title'), m), h('div', { class: 'dlg-body' }, h('div', { class: 'hint' }, t('chr.line.h')), list,
        h('div', { class: 'row-actions left' }, h('button', { class: 'btn sm', id: 'chr-line-new', type: 'button', onclick: () => { if (chrLines().length >= CHR_MAX_LINES) return; chrLines().push({ id: uid('i'), name: t('chr.line.new') + ' ' + (chrLines().length + 1), color: COLOR_NAMES[chrLines().length % (COLOR_NAMES.length - 1)], kind: 'other' }); commit(true); paint(); } }, icon('plus', 13), t('chr.line.new'))),
        h('div', { class: 'dlg-actions' }, h('button', { class: 'btn primary', type: 'button', onclick: () => m.close() }, 'OK'))));
    }, onClose: () => { onDone && onDone(); }
  });
}

/** Карточка в окне блока: события, привязанные к блоку. Нет таких: ничего не показывает. */
function chrNodeField(n, onOpen) {
  const evs = chrEvents().filter(e => (e.nodes || []).includes(n.id)); if (!evs.length) return null;
  const sol = chrSolve();
  const chips = h('div', { class: 'chips' }, ...evs.slice(0, 12).map(e => h('button', { class: 'chip on chr-nc', type: 'button', 'data-id': e.id, 'data-tip': chrLabel(e), onclick: () => { onOpen && onOpen(); openChron({ sel: e.id }); } }, (e.title || t('chr.untitled')) + (sol.get(e.id).bad ? '' : ' · ' + chrLabel(e)))));
  const f = field(t('chr.node.h'), chips, t('chr.node.hint')); f.id = 'chr-node'; return f;
}
/** События, привязанные к статье Библии. */
const chrForArt = id => chrEvents().filter(e => (e.arts || []).includes(id));
/** Раздел карточки статьи Библии: какие события хронологии с ней связаны. Нет таких: ничего не рисуется. */
function chrArtField(a, onOpen) {
  const evs = chrForArt(a.id); if (!evs.length) return null;
  const sol = chrSolve();
  return h('div', { class: 'bb-sec', id: 'bb-chr' }, h('div', { class: 'bb-sh' }, t('chr.art.h')),
    h('div', { class: 'bb-ml' }, ...evs.slice(0, 40).map(e => h('div', { class: 'bb-mr', 'data-id': e.id }, h('b', e.title || t('chr.untitled')), h('span', { class: 'hint' }, sol.get(e.id).bad ? '' : chrLabel(e)), h('span', { class: 'grow' }),
      h('button', { class: 'btn sm chr-aopen', type: 'button', onclick: () => { onOpen && onOpen(); openChron({ sel: e.id }); } }, t('chr.art.open'))))));
}

TOOL_ITEMS.push({ id: 'chron', group: 'story', ic: 'timeline', key: 'chr.btn', kw: 'timeline chronology events dates calendar history ages хронология шкала событий даты календарь возраст персонажей история мира летоисчисление параллельные события', run: () => openChron() });
