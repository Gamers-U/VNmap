'use strict';
/* ====== Мини-Lint: типичные ошибки сценария до сборки ======
   Настоящий Ren'Py проверит всё сам (вкладка «Запуск в Ren'Py» → «Проверить (lint)»), но только в программе для компьютера
   и только после записи игры. Эта проверка работает везде и сразу: смотрит скрипты глав и находит то, из-за чего Ren'Py
   остановится или покажет мусор: незакрытые кавычки, типографские кавычки из Word и Docs, неразрывные пробелы в отступах,
   лишние или недостающие отступы, пропущенное двоеточие, «=» вместо «==», незакрытые скобки и текстовые теги.
   Правила осторожные: лучше пропустить спорный случай, чем завалить автора ложными тревогами. Блоки python, init, screen, transform,
   style и подобные (внутри них другой язык) проверяются только на кавычки, скобки и странные пробелы.
   Результат: список находок {line, code, level, text, fix}; сборка кладёт их в отчёт, у части есть кнопка «Исправить». */

Object.assign(D, {
  'ml.nbsp': ['Строка {0}: неразрывный или другой необычный пробел вне текста реплики. Ren\'Py его не поймёт. Из Word и Docs он попадает при вставке: {1}', 'Line {0}: a non-breaking or unusual space outside the line text. Ren\'Py will not understand it. It usually comes from pasting from Word or Docs: {1}'],
  'ml.curly': ['Строка {0}: типографские кавычки вместо прямых ". Ren\'Py не примет такую строку: {1}', 'Line {0}: typographic quotes instead of straight ". Ren\'Py will reject this line: {1}'],
  'ml.unclosed': ['Строка {0}: кавычка открыта и нигде не закрыта: {1}', 'Line {0}: a quote is opened and never closed: {1}'],
  'ml.multiline': ['Строка {0}: реплика в кавычках продолжается на следующих строках. Чаще всего это пропущенная закрывающая кавычка: {1}', 'Line {0}: a quoted line continues on the next lines. Most often a closing quote is missing: {1}'],
  'ml.bracket': ['Строка {0}: в тексте есть «[» без закрывающей «]». Для самой скобки пишут «[[»: {1}', 'Line {0}: the text has "[" without a closing "]". To show the bracket itself write "[[": {1}'],
  'ml.tagmis': ['Строка {0}: закрывающий тег {1} не совпадает с открытым', 'Line {0}: the closing tag {1} does not match the open one'],
  'ml.tagopen': ['Строка {0}: тег {1} открыт и не закрыт в этой реплике', 'Line {0}: the tag {1} is opened and not closed in this line'],
  'ml.brace': ['Строка {0}: «{» в тексте без закрывающей «}». Чтобы показать саму скобку, пишите «{{»: {1}', 'Line {0}: "{" in the text has no closing "}". To show the brace itself write "{{": {1}'],
  'ml.colon': ['Строка {0}: после «{1}» нужно двоеточие: {2}', 'Line {0}: "{1}" must end with a colon: {2}'],
  'ml.noblock': ['Строка {0}: после двоеточия нет вложенных строк. Добавьте действие или «pass»: {1}', 'Line {0}: nothing is indented under the colon. Add an action or "pass": {1}'],
  'ml.indent': ['Строка {0}: лишний отступ (перед этим не было строки с двоеточием): {1}', 'Line {0}: unexpected indent (the line before it has no colon): {1}'],
  'ml.dedent': ['Строка {0}: отступ не совпадает ни с одним из предыдущих уровней: {1}', 'Line {0}: the indent matches none of the previous levels: {1}'],
  'ml.eq': ['Строка {0}: в условии одиночное «=». Для сравнения нужно «==»: {1}', 'Line {0}: a single "=" in a condition. Comparison needs "==": {1}'],
  'ml.paren': ['Строка {0}: скобки не сходятся: {1}', 'Line {0}: the brackets do not match: {1}'],
  'ml.unknown': ['Строка {0}: не похоже на команду Ren\'Py. Обычный текст оформляется как реплика в кавычках: {1}', 'Line {0}: this does not look like a Ren\'Py command. Plain text must be written as a line in quotes: {1}'],
  'ml.dollar': ['Строка {0}: присваивание без «$» в начале: {1}', 'Line {0}: an assignment without "$" at the start: {1}'],
  'ml.interp': ['Строка {0}: в тексте стоит «[{2}]», а имени «{2}» в проекте нет. Ren\'Py попытается подставить значение и остановит игру ошибкой NameError. Если это ремарка или просто скобка, пишите «[[». Если имя задано вне проекта, добавьте его в «Переменные»: {1}', 'Line {0}: the text has “[{2}]”, but there is no name “{2}” in the project. Ren\'Py will try to substitute its value and stop the game with a NameError. If it is a stage note or just a bracket, write “[[”. If the name is defined outside the project, add it to Variables: {1}'],
  'ml.inq': ['Строка {0}: внутри реплики стоят прямые кавычки ". Ren\'Py решит, что реплика кончилась раньше, и остановится с синтаксической ошибкой. Поставьте перед внутренней кавычкой «\\» (\\") или возьмите «ёлочки»: {1}', 'Line {0}: straight quotes " inside the line. Ren\'Py will think the line ended early and stop with a syntax error. Put a backslash before the inner quote (\\") or use «guillemets»: {1}'],
  'ml.orphan': ['Строка {0}: «{2}» без «if» на том же уровне отступа. Ren\'Py остановится с синтаксической ошибкой. Перед «{2}» должен стоять «if» (или «elif») с таким же отступом: {1}', 'Line {0}: “{2}” without an “if” at the same indent level. Ren\'Py will stop with a syntax error. “{2}” must come right after an “if” (or “elif”) with the same indent: {1}'],
  'ml.orphan2': ['Строка {0}: «{2}» без «if» на том же уровне отступа. Ren\'Py остановится с синтаксической ошибкой. Ближайший «if» на строке {3} стоит левее: сдвиньте «{2}» (и его блок) на уровень этого «if»: {1}', 'Line {0}: “{2}” without an “if” at the same indent level. Ren\'Py will stop with a syntax error. The nearest “if” on line {3} is further left: move “{2}” (and its block) to that “if” level: {1}'],
  'ml.undef': ['Строка {0}: имя «{2}» нигде в проекте не задано (ни в «Переменных», ни через default, define или $). Ren\'Py остановит игру ошибкой NameError, когда дойдёт до этой строки. Если переменная задана в другом файле игры, добавьте её в «Переменные»{4}: {1}', 'Line {0}: the name “{2}” is not set anywhere in the project (not in Variables, nor via default, define or $). Ren\'Py will stop the game with a NameError when it reaches this line. If the variable is set in another game file, add it to Variables{4}: {1}'],
  'ml.undef2': ['Строка {0}: имя «{2}» нигде в проекте не задано. Возможно, вы имели в виду «{3}». Иначе Ren\'Py остановит игру ошибкой NameError, когда дойдёт до этой строки. Если переменная задана в другом файле игры, добавьте её в «Переменные»{4}: {1}', 'Line {0}: the name “{2}” is not set anywhere in the project. Maybe you meant “{3}”. Otherwise Ren\'Py will stop the game with a NameError when it reaches this line. If the variable is set in another game file, add it to Variables{4}: {1}'],
  'ml.dead': ['Строка {0}: эта строка стоит после «{2}» (строка {3}) на том же уровне отступа, поэтому игра её никогда не выполнит: реплика не прозвучит, команда не сработает. Уберите её, перенесите выше «{2}» или сдвиньте в нужный блок: {1}', 'Line {0}: this line comes after “{2}” (line {3}) at the same indent level, so the game will never run it: a line will not be shown, a command will not work. Remove it, move it above “{2}” or indent it into the right block: {1}'],
  'ml.lbl.digit': ['Строка {0}: имя метки «{2}» начинается с цифры. Ren\'Py такие имена не принимает и остановится с синтаксической ошибкой. Имя должно начинаться с буквы или «_», например «{3}». Не забудьте поправить «jump» и «call» на эту метку: {1}', 'Line {0}: the label name “{2}” starts with a digit. Ren\'Py does not accept such names and will stop with a syntax error. A name must start with a letter or “_”, for example “{3}”. Do not forget to change “jump” and “call” to this label too: {1}'],
  'ml.lbl.chars': ['Строка {0}: в имени метки «{2}» есть недопустимый знак «{4}». В имени можно только буквы, цифры и «_» (точка бывает только в локальной метке), иначе Ren\'Py остановится с синтаксической ошибкой. Например, «{3}». Не забудьте поправить «jump» и «call» на эту метку: {1}', 'Line {0}: the label name “{2}” has a character that is not allowed: “{4}”. A name may only have letters, digits and “_” (a dot is only for a local label), otherwise Ren\'Py will stop with a syntax error. For example, “{3}”. Do not forget to change “jump” and “call” to this label too: {1}'],
  'ml.lbl.space': ['Строка {0}: в имени метки пробел («{2} {4}»). Имя метки — одно слово, иначе Ren\'Py остановится с синтаксической ошибкой. Например, «{3}». Не забудьте поправить «jump» и «call» на эту метку: {1}', 'Line {0}: there is a space in the label name (“{2} {4}”). A label name is one word, otherwise Ren\'Py will stop with a syntax error. For example, “{3}”. Do not forget to change “jump” and “call” to this label too: {1}'],
  'ml.lbl.kw': ['Строка {0}: «{2}» — служебное слово Ren\'Py, метку так назвать нельзя: игра остановится с синтаксической ошибкой. Например, «{3}»: {1}', 'Line {0}: “{2}” is a Ren\'Py keyword and cannot be a label name: the game will stop with a syntax error. For example, “{3}”: {1}'],
  'ml.lbl.empty': ['Строка {0}: у метки нет имени. После «label» нужно слово, например «label start:»: {1}', 'Line {0}: the label has no name. “label” must be followed by a word, for example “label start:”: {1}'],
  'ml.undef.rep': [' (повторов этого имени в главе: {0})', ' (repeats of this name in the chapter: {0})'],
  'ml.undef.ext': ['Имя «{0}» задано вне проекта', 'The name “{0}” is set outside the project'],
  'ml.more': ['…и ещё {0} находок такого рода в этой главе', '…and {0} more findings of this kind in this chapter'],
  'ml.fix': ['Исправить в главе', 'Fix in this chapter'],
});

const ML_KEYWORDS = new Set(['label', 'scene', 'show', 'hide', 'with', 'jump', 'call', 'return', 'menu', 'if', 'elif', 'else', 'while', 'for', 'pass', 'python', 'init', 'define', 'default',
  'image', 'transform', 'screen', 'style', 'play', 'stop', 'queue', 'voice', 'window', 'pause', 'nvl', 'translate', 'camera', 'expression', 'layeredimage', 'extend', 'centered', 'rpy',
  'renpy', 'config', 'gui', 'persistent', 'store', 'at', 'as', 'onlayer', 'behind', 'zorder', 'sound', 'music', 'audio', 'testcase', 'older', 'newer', 'break', 'continue', 'class', 'def', 'try', 'except', 'import', 'from', 'global', 'in', 'not', 'and', 'or']);
const ML_ATL = new Set(['show', 'scene', 'camera']);                         // «show имя:» открывает блок ATL (анимация), его строки не команды сценария
const ML_FOREIGN = new Set(['python', 'init', 'screen', 'transform', 'style', 'image', 'layeredimage', 'translate', 'testcase', 'testsuite', 'define', 'default', 'camera', 'class', 'def']);   // внутри блоков после них другой язык
const ML_PAIRED = new Set(['b', 'i', 'u', 's', 'plain', 'a', 'color', 'size', 'font', 'alpha', 'outlinecolor', 'k', 'rb', 'rt', 'cps', 'art', 'noalt', 'shader']);
const ML_UNI_SP = '\\u00A0\\u1680\\u2000-\\u200B\\u202F\\u205F\\u3000\\uFEFF';
const ML_RE_UNI = new RegExp('[' + ML_UNI_SP + ']');
const ML_RE_UNI_INDENT = new RegExp('^ *[\\t' + ML_UNI_SP + ']');
const ML_RE_CURLY = /[“”„«»‘]/;

const mlTrim = (s, n) => { s = String(s || '').trim().replace(/\s+/g, ' '); return s.length > (n || 70) ? s.slice(0, (n || 70) - 1) + '…' : s; };

/** Имена, которые в подстановке «[...]» всегда есть: встроенные Python и объекты Ren'Py. */
const ML_INTERP_OK = new Set(['persistent', 'store', 'renpy', 'config', 'gui', 'preferences', '_preferences', '_history', '_', 'len', 'str', 'int', 'float', 'round', 'min', 'max', 'abs', 'sum', 'sorted', 'bool', 'list', 'dict', 'tuple', 'set', 'range', 'True', 'False', 'None', 'narrator', 'adv', 'nvl']);
const ML_RE_NAME = /^\s*([\p{L}_][\p{L}\p{N}_]*)/u;
/** Разбор подстановок «[имя]» в тексте реплики: [{ name, from, to }]. «[[» — сама скобка, не подстановка. Незакрытую «[» ловит другая проверка. */
function mlInterps(text) {
  const s = String(text), out = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== '[') continue;
    if (s[i + 1] === '[') { i++; continue; }
    let d = 1, j = i + 1;
    while (j < s.length && d) { if (s[j] === '[') d++; else if (s[j] === ']') d--; j++; }
    if (d) break;
    const m = ML_RE_NAME.exec(s.slice(i + 1, j - 1));
    if (m) out.push({ name: m[1], from: i, to: j });
    i = j - 1;
  }
  return out;
}
const mlUnknownName = (nm, known) => nm[0] !== '_' && !known.has(nm) && !ML_INTERP_OK.has(nm);      // имена с «_» в начале ведёт сам Ren'Py (_return, _last_say_who…): подстановка [_return] верна (1.7.62)
/** Исправление: подстановка с неизвестным именем становится обычной скобкой («[[»). Меняет только текст в кавычках. null, если менять нечего. */
function mlFixInterp(line, known) {
  const out = String(line).replace(/(["'])((?:\\.|(?!\1)[^\\])*)\1/g, (all, q, inner) => {
    const bad = mlInterps(inner).filter(x => mlUnknownName(x.name, known));
    if (!bad.length) return all;
    let r = '', at = 0;
    for (const x of bad) { r += inner.slice(at, x.from) + '['; at = x.from; }
    return q + r + inner.slice(at) + q;
  });
  return out === line ? null : out;
}

/** Разбор строк: где строки в кавычках, что остаётся «кодом» вне их. Возвращает записи по строкам. */
/** Имена, которые в условиях и «$» всегда есть: встроенные Python, модули и объекты Ren'Py. */
const ML_PY_OK = new Set(['abs', 'all', 'any', 'ascii', 'bin', 'bool', 'bytearray', 'bytes', 'callable', 'chr', 'dict', 'dir', 'divmod', 'enumerate', 'eval', 'filter', 'float', 'format', 'frozenset', 'getattr', 'hasattr', 'hash', 'hex', 'id', 'int', 'isinstance', 'issubclass', 'iter', 'len', 'list', 'map', 'max', 'min', 'next', 'object', 'oct', 'ord', 'pow', 'print', 'range', 'repr', 'reversed', 'round', 'set', 'setattr', 'slice', 'sorted', 'str', 'sum', 'tuple', 'type', 'vars', 'zip', 'classmethod', 'staticmethod', 'property', 'super', 'memoryview', 'complex', 'compile', 'exec', 'globals', 'locals', 'input', 'open', 'delattr', 'help', 'breakpoint', 'unicode', 'xrange', 'long', 'basestring', 'unichr', 'reduce', 'cmp',
  'renpy', 'config', 'gui', 'persistent', 'store', 'preferences', 'menu', 'quick_menu', 'main_menu', 'ui', 'im', 'layout', 'theme', 'style', 'build', 'audio', 'achievement', 'director', 'iap', 'bubble', 'anim', 'gamepad', 'updater', 'narrator', 'adv', 'nvl', 'extend', 'centered', 'vcentered', 'nvl_narrator', 'nvl_menu', 'nvl_erase', 'nvl_show', 'nvl_hide', 'nvl_clear', 'nvl_list', 'nvl_variant', 'nvl_window', 'say',
  'random', 'math', 'time', 'os', 'sys', 're', 'json', 'datetime', 'collections', 'itertools', 'functools', 'copy', 'string', 'self', 'cls',
  /* имена, которые Ren'Py сам заводит до игры (список из renpy/common/00library.rpy): переходы, позиции */
  ...('alt blinds center default_transition dissolve ease easeinbottom easeinleft easeinright easeintop easeoutbottom easeoutleft easeoutright easeouttop fade hpunch irisin irisout left mouse_visible move moveinbottom moveinleft moveinright moveintop moveoutbottom moveoutleft moveoutright moveouttop name_only nvl_variant offscreenleft offscreenright pixellate pushdown pushleft pushright pushup right save_name slideawaydown slideawayleft slideawayright slideawayup slidedown slideleft slideright slideup squares suppress_overlay sv top topleft topright truecenter vpunch wipedown wipeleft wiperight wipeup zoomin zoominout zoomout').split(' ')]);
const ML_PY_KW = new Set(['and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'None', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield', 'True', 'False']);
const ML_ID = '[\\p{L}_][\\p{L}\\p{N}_]*';
const ML_RE_DEF_HINT = /=|\bfor\b|\bas\b|\bimport\b|\bdef\b|\blabel\b|\blambda\b|\bglobal\b/;
const ML_RE_ID = new RegExp(ML_ID, 'gu');

/** Имена в выражении (код без строк и комментариев): без атрибутов «a.b», именованных аргументов «f(a=1)», целей присваивания и чисел. */
function mlNames(code) {
  const out = [], re = new RegExp('(?<![\\p{L}\\p{N}_.])' + ML_ID, 'gu');
  let m;
  while ((m = re.exec(code))) {
    if (ML_PY_KW.has(m[0]) || /^\s*=(?!=)/.test(code.slice(m.index + m[0].length))) continue;
    out.push(m[0]);
  }
  return out;
}
function mlIdsIn(text) { return String(text).match(ML_RE_ID) || []; }

/** Имена параметров из текста между скобками def/label: «a, b=(1, 2), *args, c=f(x, y)» → a, b, args, c (запятые внутри скобок не делят). */
function mlParamNames(txt) {
  const out = []; let depth = 0, cur = '';
  const flush = () => { const m = new RegExp('^\\s*\\**\\s*(' + ML_ID + ')', 'u').exec(cur); if (m) out.push(m[1]); cur = ''; };
  for (const ch of txt) {
    if ('([{'.includes(ch)) depth++; else if (')]}'.includes(ch)) depth--;
    if (ch === ',' && depth === 0) flush(); else cur += ch;
  }
  flush();
  return out;
}
/** Всё, что где-то в проекте задаётся: присваивания, «for … in», «as», «import», параметры «def»/«lambda»/«label», «global», «:=». lists — массивы строк (главы и свой код). */
function mlDefined(lists, known) {
  const set = new Set(known || []);
  const addAll = t => { for (const n of mlIdsIn(t)) if (!ML_PY_KW.has(n)) set.add(n); };
  const reAsg = new RegExp('^\\s*(?:\\$\\s*)?(' + ML_ID + '(?:\\s*,\\s*' + ML_ID + ')*)\\s*=(?!=)', 'u');
  for (const lines of lists) for (let li = 0; li < lines.length; li++) {
    const l = String(lines[li]);
    if (!ML_RE_DEF_HINT.test(l) || /^\s*#/.test(l)) continue;                       // быстрый отсев: в большинстве строк (реплики) нечего искать
    let m;
    if ((m = reAsg.exec(l))) addAll(m[1]);
    if ((m = /\bfor\s+([^:\n]+?)\s+in\b/.exec(l))) addAll(m[1]);
    for (const x of l.matchAll(new RegExp('\\bas\\s+(' + ML_ID + ')', 'gu'))) set.add(x[1]);
    if ((m = /^\s*(?:\$\s*)?import\s+(.+)$/.exec(l))) for (const part of m[1].split(',')) { const q = part.trim().split(/\s+as\s+/); if (q[1]) addAll(q[1]); else addAll(q[0].split('.')[0]); }
    if ((m = /^\s*from\s+\S+\s+import\s+(.+)$/.exec(l))) addAll(m[1].replace(/\bas\b/g, ' '));
    if ((m = /\b(?:def|label)\s+[\p{L}_.][\p{L}\p{N}_.]*\s*\(/u.exec(l))) {            // параметры: скобки в значениях и подпись на нескольких строках
      let txt = l.slice(m.index + m[0].length), depth = 1, buf = '', done = false;
      for (let n = 0; n < 12 && !done; n++) {
        for (let c = 0; c < txt.length; c++) { const ch = txt[c]; if ('([{'.includes(ch)) depth++; else if (')]}'.includes(ch) && --depth === 0) { buf += txt.slice(0, c); done = true; break; } }
        if (done) break;
        buf += txt + ' ';
        if (li + n + 1 >= lines.length) break;
        txt = String(lines[li + n + 1]);
      }
      for (const nm of mlParamNames(buf)) set.add(nm);
    }
    if ((m = /\blambda\s+([^:]*):/.exec(l))) addAll(m[1].replace(/=[^,]*/g, ''));
    if ((m = /^\s*global\s+(.+)$/.exec(l))) addAll(m[1]);
    for (const x of l.matchAll(new RegExp('(' + ML_ID + ')\\s*:=', 'gu'))) set.add(x[1]);
    if ((m = /\bstore\.([\p{L}_][\p{L}\p{N}_]*)\s*=(?!=)/u.exec(l))) set.add(m[1]);
  }
  return set;
}

function mlEdit(a, b) {                                     // расстояние Левенштейна, остановка при превышении 2
  if (Math.abs(a.length - b.length) > 2) return 3;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) { const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); cur.push(v); if (v < low) low = v; }
    if (low > 2) return 3;
    prev = cur;
  }
  return prev[b.length];
}
/** Самое похожее известное имя (не дальше двух правок), иначе ''. */
function mlNear(name, defd) {
  if (name.length < 3) return '';
  let best = '', bd = 3;
  for (const n of defd) { if (n === name || n.length < 3 || ML_PY_KW.has(n)) continue; const d = mlEdit(name.toLowerCase(), n.toLowerCase()); if (d < bd || (d === bd && n.length < best.length)) { bd = d; best = n; } }
  return bd <= 2 ? best : '';
}
/** Имя, которого нигде нет: не встроенное, не слово Python, не с большой буквы (классы и константы Ren'Py), не «_имя». */
function mlUndefined(code, defd) {
  return mlNames(code).filter(n => !ML_PY_KW.has(n) && !ML_PY_OK.has(n) && !defd.has(n) && n[0] !== '_' && !/^\p{Lu}/u.test(n));
}

/** Для каждой строки: начинается ли она внутри строки в тройных кавычках (1.7.62). Такая строка — часть текста, а не отдельная команда:
    её нельзя считать концом метки, пустой строкой или комментарием и нельзя сдвигать (иначе меняется сам текст). Кавычки в комментариях и в обычных строках не в счёт. */
function rpyTriMask(lines) {
  const out = new Array(lines.length).fill(false);
  let tri = null;
  for (let i = 0; i < lines.length; i++) {
    const s = String(lines[i]);
    if (tri) out[i] = true;
    let k = 0;
    while (k < s.length) {
      const c = s[k];
      if (tri) { if (c === '\\') { k += 2; continue; } if (s.startsWith(tri, k)) { tri = null; k += 3; continue; } k++; continue; }
      if (c === '#') break;
      if (c === '"' || c === "'") {
        if (s.startsWith(c.repeat(3), k)) { tri = c.repeat(3); k += 3; continue; }
        let j = k + 1;
        while (j < s.length && s[j] !== c) j += s[j] === '\\' ? 2 : 1;
        k = j + 1; continue;
      }
      k++;
    }
  }
  return out;
}
function mlScan(lines) {
  const recs = lines.map((raw, i) => ({ i, raw, code: '', strs: [], skip: false, comment: false, find: [] }));
  let tri = null;                                           // открытая тройная кавычка: { q, line }
  for (let li = 0; li < lines.length; li++) {
    const r = recs[li], line = lines[li];
    let k = 0;
    if (r.skip && !tri) continue;                             // продолжение многострочной реплики: уже разобрано на первой строке
    if (tri) {
      r.skip = true;
      const end = line.indexOf(tri.q);
      if (end < 0) continue;
      tri = null; k = end + 3; r.code = '""'; r.tclose = true;
    }
    while (k < line.length) {
      const c = line[k];
      if (c === '#') break;
      if (c === '"' || c === "'") {
        if (line.substr(k, 3) === c.repeat(3)) {              // тройная кавычка (docstring, многострочный python)
          const end = line.indexOf(c.repeat(3), k + 3);
          r.tri = true;                                      // строка с тройной кавычкой: реплика или комментарий-описание, не «неизвестная команда» (1.7.61)
          if (end < 0) { tri = { q: c.repeat(3), line: li }; r.code += '""'; k = line.length; break; }
          r.code += '""'; k = end + 3; continue;
        }
        let j = k + 1, buf = '', closed = false;
        while (j < line.length) {
          if (line[j] === '\\') { buf += line[j] + (line[j + 1] || ''); j += 2; continue; }
          if (line[j] === c) { closed = true; break; }
          buf += line[j]; j++;
        }
        if (closed) { r.strs.push({ text: buf, line: li }); r.code += '""'; k = j + 1; continue; }
        /* строка не закрылась до конца строки: ищем закрытие в ближайших 5 строках (Ren'Py допускает длинные реплики в несколько строк) */
        let found = -1;
        for (let a = li + 1; a < Math.min(lines.length, li + 6) && found < 0; a++) {
          const L = lines[a]; let q = 0;
          while (q < L.length) { if (L[q] === '\\') { q += 2; continue; } if (L[q] === c) { found = a; break; } q++; }
        }
        if (found >= 0) { r.find.push({ code: 'multiline', line: li }); r.code += '""'; for (let a = li + 1; a <= found; a++) recs[a].skip = true; const L = lines[found]; let q = 0; while (q < L.length) { if (L[q] === '\\') { q += 2; continue; } if (L[q] === c) break; q++; } r.code += L.slice(q + 1).replace(/#.*$/, ''); k = line.length; break; }
        r.find.push({ code: 'unclosed', line: li }); r.code += '""'; k = line.length; break;
      }
      r.code += c; k++;
    }
    if (!r.code.trim() && !r.strs.length && !r.skip) r.comment = !line.trim() || line.trim()[0] === '#';
  }
  if (tri) recs[tri.line].find.push({ code: 'unclosed', line: tri.line });
  return recs;
}

/** Бессмысленно искать «=» вместо «==» внутри скобок и строк: возвращает true, если в условии есть одиночное «=». */
function mlLoneEq(cond) {
  let depth = 0;
  for (let i = 0; i < cond.length; i++) {
    const c = cond[i];
    if (c === '(' || c === '[' || c === '{') depth++; else if (c === ')' || c === ']' || c === '}') depth--;
    else if (c === '=' && depth === 0) {
      const p = cond[i - 1] || '', n = cond[i + 1] || '';
      if (n === '=') { i++; continue; }
      if ('=!<>:+-*/%&|^@'.includes(p)) continue;
      return true;
    }
  }
  return false;
}
/** Скобки, оставшиеся открытыми после строки кода (строки в кавычках уже убраны). */
function mlOpenAfter(st, code) {
  for (const c of code) {
    if (c === '(' || c === '[' || c === '{') st += c;
    else if (c === ')' || c === ']' || c === '}') st = st.slice(0, -1);
  }
  return st;
}
function mlBalance(code) {
  let d = 0;
  const st = [];
  for (const c of code) {
    if (c === '(' || c === '[' || c === '{') st.push(c);
    else if (c === ')' || c === ']' || c === '}') { const o = st.pop(); if (!o || '([{'.indexOf(o) !== ')]}'.indexOf(c)) return { bad: true, open: 0 }; }
  }
  return { bad: false, open: st.length };
}

/** Проверка тегов и скобок в тексте одной реплики. Возвращает список находок без номера строки. */
function mlText(text) {
  const out = [];
  let s = String(text).replace(/\[\[/g, '').replace(/\{\{/g, '');
  let sq = s, was;
  do { was = sq; sq = sq.replace(/\[[^\[\]]*\]/g, ''); } while (sq !== was);
  if (sq.indexOf('[') >= 0) out.push({ code: 'bracket' });
  const stack = []; let m; const re = /\{(\/?)([A-Za-z]*)([^{}]*)\}/g, rest = s.replace(re, (all, slash, name) => {
    if (!name) { if (slash && stack.length) stack.pop(); return ''; }
    if (!ML_PAIRED.has(name)) return '';
    if (!slash) stack.push(name);
    else if (!stack.length || stack[stack.length - 1] !== name) { out.push({ code: 'tagmis', arg: '{/' + name + '}' }); if (stack.includes(name)) while (stack.pop() !== name); }
    else stack.pop();
    return '';
  });
  if (rest.indexOf('{') >= 0) out.push({ code: 'brace' });
  if (stack.length) out.push({ code: 'tagopen', arg: '{' + stack[stack.length - 1] + '}' });
  return out;
}

function mlSayLike(code) {
  const c = code.trim();
  if (!c || c[0] === '$') return false;
  if (/^""/.test(c)) return true;                                           // реплика рассказчика или пункт выбора
  const m = /^([A-Za-z_][\w.]*)((?:\s+[A-Za-z_][\w.@]*)*)\s+""/.exec(c);
  return !!(m && !ML_KEYWORDS.has(m[1]));
}

/** Исправление типографских кавычек в одной строке; null, если форма строки непонятна. */
function mlFixCurly(line) {
  const m = /^(\s*(?:[^\s“”„«»"'#]+\s+)*)([“„«])(.*)([”“»])(\s*(?:with\s+[\w.]+\s*)?:?\s*)$/.exec(line);
  if (!m) return null;
  return m[1] + '"' + m[3].replace(/(^|[^\\])"/g, '$1\\"') + '"' + m[5];
}
function mlFixSpaces(line) {
  let s = line.replace(/^[ \t   -​  　﻿]+/, m => m.replace(/\t/g, '    ').replace(new RegExp('[' + ML_UNI_SP + ']', 'g'), ' '));
  const i = s.search(/["'#]/);
  const head = i < 0 ? s : s.slice(0, i), tail = i < 0 ? '' : s.slice(i);
  return head.replace(new RegExp('[' + ML_UNI_SP + ']', 'g'), ' ') + tail;
}
/** После первой строки идёт ещё одна, и не «if», «with», аргументы: значит, внутри реплики стоят прямые кавычки. code — строка, где тексты заменены на «""». */
function mlInnerQuote(code) {
  const i = code.indexOf('""');
  if (i < 0) return false;
  const tail = code.slice(i + 2);
  if (tail.indexOf('""') < 0) return false;
  if (/^""/.test(code.trim()) && /^\s*""/.test(tail) && tail.replace(/^\s*""/, '').indexOf('""') < 0) return false;          // "Имя" "реплика": имя говорящего в кавычках, это допустимо
  return !/^\s*(?:(?:if|with|id|nointeract|as|at|onlayer|behind|zorder)\b|[(:#\[{])/.test(tail);
}
/** Прямые кавычки внутри реплики: перед каждой внутренней ставится «\\». Только для понятной формы строки (одна реплика, после неё «with …», «if …» без строк или «:»). */
function mlFixInq(line) {
  const q = [];
  for (let k = 0; k < line.length; k++) { if (line[k] === '\\') { k++; continue; } if (line[k] === '"') q.push(k); }
  if (q.length < 3) return null;
  const a = q[0], z = q[q.length - 1];
  if (!/^\s*(?:[A-Za-z_][\w.@]*\s+)*$/.test(line.slice(0, a))) return null;
  if (!/^\s*(?:(?:with\s+[\w.]+|if\s+[^"']+?)\s*)?:?\s*$/.test(line.slice(z + 1))) return null;
  if (/"\s+(?:if|with)\s/.test(line.slice(0, z))) return null;                                   // в условии «if» есть своя строка: где кончается реплика, не понять
  const body = line.slice(a + 1, z).replace(/(\\.)|"/g, (m, esc) => esc || '\\"');
  const out = line.slice(0, a) + '"' + body + '"' + line.slice(z + 1);
  const re = mlScan([out])[0];
  return re.strs.length === 1 && !re.find.length ? out : null;
}
function mlFixDollar(line) {
  const m = /^(\s*)([A-Za-z_][\w.]*(?:\[[^\]]*\])?\s*(?:[-+*\/]?=)(?!=).*)$/.exec(line);
  return m && !/^\s*(?:define|default)\b/.test(line) ? m[1] + '$ ' + m[2] : null;
}

/* ====== Имена меток (1.7.58) ====== */
/** Слова, которые Ren'Py не принимает как имя метки (список проверен по исходнику lexer.py, а не по памяти: «menu», «show», «image» и другие метками быть могут). */
const ML_LBL_KW = new Set('as if in return with while'.split(' '));          // KEYWORDS из renpy/lexer.py: только эти слова парсер не берёт как имя
/** Подсказка: похожее допустимое имя. */
function mlLabelHint(tok, kind) {
  let h = tok.replace(/[^A-Za-z0-9_\u00a0-\ufffd]+/g, '_').replace(/^_+(?=[0-9])/, '');
  if (/^[0-9]/.test(h)) h = 'l_' + h;
  if (kind === 'kw') h += '_label';
  return h || 'start';
}
/** Имя метки целиком (без скобок и двоеточия): null, если Ren'Py его примет, иначе { kind, arg, ch }. */
function mlLabelName(tok) {
  const parts = tok.split('.');
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (!p) { if (i === 0 && parts.length === 2 && parts[1]) continue; return { kind: 'chars', arg: tok, ch: '.' }; }       // «.локальная» можно, «a..b» и «a.» нельзя
    if (/^[0-9]/.test(p)) return { kind: 'digit', arg: tok, ch: '' };
    const bad = /[^A-Za-z0-9_\u00a0-\ufffd]/.exec(p);
    if (bad) return { kind: 'chars', arg: tok, ch: bad[0] };
  }
  if (parts.length === 1 && ML_LBL_KW.has(tok)) return { kind: 'kw', arg: tok, ch: '' };
  return null;
}
/** Проверка строки «label …», «jump …», «call …» (code — строка без комментария и текста в кавычках). */
function mlLabelCheck(code, first) {
  const rest = code.slice(first.length);
  if (rest && !/^\s/.test(rest)) return null;
  const body = rest.trim();
  if (first !== 'label' && (!body || /^(?:expression|screen)\b/.test(body))) return null;           // «jump expression …» и «call screen …» — другое
  const tok = (/^[^\s(:#]*/.exec(body) || [''])[0], after = body.slice(tok.length).trim();
  let bad = null;
  if (first === 'label' && !tok) bad = after ? { kind: 'empty', arg: '', ch: '' } : null;
  else if (first === 'label' && after && !/^[(:]/.test(after) && !/^hide\b/.test(after)) bad = { kind: 'space', arg: tok, ch: after.split(/[\s(:]/)[0] };      // «label имя hide:» — допустимая запись
  else if (tok) bad = mlLabelName(tok);
  if (!bad) return null;
  bad.hint = bad.kind === 'empty' ? '' : bad.kind === 'space' ? mlLabelHint(tok + '_' + bad.ch, '') : mlLabelHint(tok, bad.kind);
  return bad;
}

/** Главная функция: список находок по строкам скрипта. lines — строки без переводов строки. */
function mlLint(lines, known, defd) {
  if (lines.length && lines[0].charCodeAt(0) === 0xFEFF) lines = [lines[0].slice(1)].concat(lines.slice(1));           // метка порядка байт в начале файла (Блокнот Windows): Ren'Py её принимает
  const recs = mlScan(lines), out = [];
  const add = (r, code, level, extra) => out.push(Object.assign({ line: r.i + 1, code, level, text: lines[r.i] }, extra || {}));
  const stack = [];                                        // уровни отступов
  let prev = null, foreign = -1, open = null, openAt = null, fst = '';       // fst: незакрытые скобки внутри чужого блока (python, ATL)
  const sib = {};                                          // отступ → { w: первое слово последней команды на этом уровне, line: её строка }
  /* команда из нескольких строк (скобки или «\» в конце строки) собрана целиком: двоеточие и блок проверяем по всей команде (1.7.61) */
  const finishOpen = o => {
    const full = o.code.trim(), ec = /:\s*$/.test(full);
    if (['if', 'elif', 'while', 'else', 'menu', 'label'].includes(o.first) && !ec) add(o.r, 'colon', 'error', { extra: o.first });
    if (ec && prev && prev.r === o.r) {
      if (o.first === 'python' || (o.first === 'init' && /python|:$/.test(full)) || ML_FOREIGN.has(o.first) || ML_ATL.has(o.first)) { foreign = o.ind; fst = ''; }
      prev.opener = true;
    }
  };
  for (const r of recs) {
    const raw = r.raw;
    for (const f of r.find) add(r, f.code, f.code === 'unclosed' ? 'error' : 'warn');
    if (r.skip && r.tclose && open) {                                           // конец тройной кавычки внутри скобок: _(""" ... """)
      const bal = mlBalance(open.code + ' ' + r.code);
      if (bal.bad) { add(r, 'paren', 'error'); open = null; } else if (!bal.open) { finishOpen(open); open = null; } else open.code += ' ' + r.code;
      continue;
    }
    if (r.skip || r.comment) continue;
    if (ML_RE_UNI_INDENT.test(raw) || ML_RE_UNI.test(r.code)) add(r, 'nbsp', 'error', { fix: mlFixSpaces });
    const ind = /^ */.exec(raw)[0].length, code = r.code.trim();
    if (!code && !r.strs.length) continue;
    if (ML_RE_CURLY.test(r.code)) add(r, 'curly', 'error', { fix: mlFixCurly(raw) !== null ? mlFixCurly : null });
    /* продолжение строки в скобках: отступы не проверяем */
    if (open) {
      const bsl = /\\\s*$/.test(code), body = bsl ? code.replace(/\\\s*$/, '') : code;
      const bal = mlBalance(open.code + ' ' + body);
      open.code += ' ' + body;
      if (bal.bad) { add(r, 'paren', 'error'); open = null; }
      else if (!bal.open && !bsl) { finishOpen(open); open = null; }
      continue;
    }
    /* внутри чужого языка (python, screen, transform…) отступы и ключевые слова не проверяем */
    if (foreign >= 0) {
      if (ind > foreign || (fst && !/^(?:label|define|default|init|screen|transform|python|translate|style|image|layeredimage|menu|scene|show|jump|call|return)\b/.test(code))) { fst = mlOpenAfter(fst, r.code); if (prev) prev.opener = false; continue; }          // и продолжение скобки на строке с меньшим отступом («}» в конце словаря)
      foreign = -1; fst = '';
    }
    /* отступы */
    if (!stack.length) stack.push(ind);
    else if (ind > stack[stack.length - 1]) {
      if (prev && prev.opener) stack.push(ind); else { add(r, 'indent', 'error'); stack.push(ind); }
    } else if (ind < stack[stack.length - 1]) {
      while (stack.length && ind < stack[stack.length - 1]) stack.pop();
      if (!stack.length || stack[stack.length - 1] !== ind) { add(r, 'dedent', 'error'); stack.push(ind); }
    }
    if (prev && prev.opener && prev.w !== 'label' && ind <= prev.ind) add(prev.r, 'noblock', 'error');          // у метки блок может быть пустым: она просто «метка» перед следующей командой
    /* что за команда */
    const first = (/^[A-Za-z_][\w]*/.exec(code) || [''])[0];
    if ((first === 'label' || first === 'jump' || first === 'call') && !r.strs.length) { const lb = mlLabelCheck(code, first); if (lb) add(r, 'lbl', 'error', lb); }          // имя метки, которое Ren'Py не примет (1.7.58)
    /* «else» и «elif» должны идти сразу за «if» или «elif» с тем же отступом */
    for (const k of Object.keys(sib)) if (+k > ind) delete sib[k];
    if (first === 'else' || first === 'elif') {
      const last = sib[ind];
      if (!last || (last.w !== 'if' && last.w !== 'elif')) {
        let near = 0;
        for (const k of Object.keys(sib).map(Number).sort((a, b) => b - a)) if (k < ind && (sib[k].w === 'if' || sib[k].w === 'elif')) { near = sib[k].line; break; }
        add(r, 'orphan', 'error', { arg: first, near });
      }
    }
    /* код после «jump» или «return» на том же уровне отступа никогда не выполняется (1.7.59) */
    { const pv = sib[ind]; if (pv && (pv.w === 'jump' || pv.w === 'return') && first !== 'label' && first !== 'else' && first !== 'elif' && !ML_FOREIGN.has(first) && !/^(?:return|pass)$/.test(code.trim())) add(r, 'dead', 'warn', { arg: pv.w, near: pv.line }); }      // одинокий «return» или «pass» после jump — привычка авторов, игре не мешает (1.7.62)
    sib[ind] = { w: first, line: r.i + 1 };
    const endsColon = /:\s*$/.test(code);
    const bs = /\\\s*$/.test(code), b = mlBalance(code);
    if (b.bad) add(r, 'paren', 'error');
    else if (b.open || bs) { open = { code: bs ? code.replace(/\\\s*$/, '') : code, r, first, ind }; }
    let opener = false;
    if (first === 'python' || (first === 'init' && /python|:$/.test(code)) || (ML_FOREIGN.has(first) || ML_ATL.has(first)) && endsColon) { if (endsColon) { foreign = ind; fst = ''; opener = true; } }
    else if (['if', 'elif', 'while', 'else', 'menu', 'label'].includes(first)) {
      if (!endsColon && !b.open && !bs) add(r, 'colon', 'error', { extra: first });
      opener = endsColon;
      if ((first === 'if' || first === 'elif' || first === 'while') && endsColon) { const cond = code.replace(/^\w+/, '').replace(/:\s*$/, ''); if (mlLoneEq(cond)) add(r, 'eq', 'error'); }
    } else if (/^""/.test(code) && endsColon) opener = true;                  // пункт выбора
    else if (first === 'for' && endsColon) opener = true;
    else if (endsColon) opener = true;
    /* текст реплик */
    if (mlSayLike(code)) for (const s of r.strs) for (const x of mlText(s.text)) add(r, x.code, x.code === 'tagmis' || x.code === 'brace' ? 'error' : 'warn', { arg: x.arg });
    if (mlSayLike(code) && !r.find.length && r.strs.length >= 2 && mlInnerQuote(code)) add(r, 'inq', 'error', { fix: mlFixInq(raw) !== null ? mlFixInq : null });   // прямые кавычки внутри реплики
    if (known && mlSayLike(code)) { const kn = defd || known; for (const s of r.strs) for (const x of mlInterps(s.text)) if (mlUnknownName(x.name, kn)) add(r, 'interp', 'warn', { arg: x.name, fix: l => mlFixInterp(l, kn) }); }   // подстановка [имя] без такого имени: NameError в игре
    if (defd && !b.open) {                                    // имя не задано нигде в проекте: опечатка в условии или в «$»
      let expr = null;
      if (['if', 'elif', 'while'].includes(first) && endsColon) expr = code.replace(/^\w+/, '').replace(/:\s*$/, '');
      else if (/^""\s+if\b/.test(code)) expr = code.replace(/^""\s+if\b/, '').replace(/:\s*$/, '');
      else if (code[0] === '$') { const body = code.slice(1).trim(), am = new RegExp('^' + ML_ID + '(?:\\s*,\\s*' + ML_ID + ')*\\s*=(?!=)\\s*(.*)$', 'u').exec(body); expr = am ? am[1] : body; }
      if (expr) { const bad = mlUndefined(expr, defd); if (bad.length) add(r, 'undef', 'warn', { arg: bad[0], near: mlNear(bad[0], defd) }); }
    }
    /* неизвестная команда */
    if (foreign < 0 && !r.strs.length && !r.tri && !r.find.length && first && !ML_KEYWORDS.has(first) && !(first === 'set' && prev && /^(?:menu|with|set)$/.test(prev.w)) && code[0] !== '$' && code[0] !== '@' && !opener && !b.open && ind >= 0) {
      const asg = mlFixDollar(raw);
      if (asg) add(r, 'dollar', 'warn', { fix: mlFixDollar });
      else if (!/^[A-Za-z_][\w.]*\s*\(/.test(code)) add(r, 'unknown', 'warn');
    } else if (!first && !r.strs.length && !r.tri && !r.find.length && code[0] !== '$' && code[0] !== '@' && /^[^\s#]/.test(code) && !b.open && foreign < 0 && !/^[-+*\/=<>!(){}\[\]:,.\d]/.test(code)) add(r, 'unknown', 'warn');
    prev = { r, ind, opener, w: first };
  }
  if (prev && prev.opener && prev.w !== 'label') add(prev.r, 'noblock', 'error');
  if (open && mlBalance(open.code).open) add(open.r, 'paren', 'error');
  return out;
}

/** Текст находки для отчёта. */
function mlMessage(f) {
  const q = mlTrim(f.text);
  switch (f.code) {
    case 'tagmis': case 'tagopen': return t('ml.' + f.code, f.line, f.arg);
    case 'interp': return t('ml.interp', f.line, q, f.arg);
    case 'undef': { const rep = f.more ? t('ml.undef.rep', f.more) : ''; return f.near ? t('ml.undef2', f.line, q, f.arg, f.near, rep) : t('ml.undef', f.line, q, f.arg, '', rep); }
    case 'dead': return t('ml.dead', f.line, q, f.arg, f.near);
    case 'lbl': return t('ml.lbl.' + f.kind, f.line, q, f.arg, f.hint, f.ch);
    case 'orphan': return f.near ? t('ml.orphan2', f.line, q, f.arg, f.near) : t('ml.orphan', f.line, q, f.arg);
    case 'colon': return t('ml.colon', f.line, f.extra, q);
    case 'nbsp': return t('ml.nbsp', f.line, JSON.stringify(q).slice(1, -1).replace(new RegExp('[' + ML_UNI_SP + ']', 'g'), '␣'));
    case 'indent': case 'dedent': case 'noblock': case 'eq': case 'inq': case 'paren': case 'unknown': case 'dollar': case 'curly': case 'unclosed': case 'multiline': case 'bracket': case 'brace':
      return t('ml.' + f.code, f.line, q);
    default: return t('ml.' + f.code, f.line, q);
  }
}

/** Кладёт находки мини-Lint в отчёт сборки. Однотипное по главе сворачивается: показываются первые шесть, остальные числом. */
const ML_SHOW = 6;
/* Находки мини-Lint запоминаются по главе: сборка, «Играть», запуск в Ren'Py и «Проверка сюжета» читают одни и те же скрипты, и в большинстве запусков с прошлого раза изменилась одна-две главы (1.7.82).
   Ключ — отпечаток текста главы (длина и хеш) и отпечатки списков известных и заданных имён (для «[имя]» и «имя нигде не задано»): сменились имена в проекте — находки пересчитываются. */
const ML_MEMO = new Map(), ML_SIGS = new WeakMap(), ML_HASH = new WeakMap();
function mlSetSig(s) { if (!s) return ''; let g = ML_SIGS.get(s); if (g === undefined) { g = [...s].sort().join('\u0001'); ML_SIGS.set(s, g); } return g; }
function mlTextSig(lines) {
  let g = ML_HASH.get(lines);
  if (g === undefined) {
    let h = 2166136261, n = 0;
    for (let i = 0; i < lines.length; i++) { const l = lines[i]; n += l.length + 1; for (let k = 0; k < l.length; k++) { h ^= l.charCodeAt(k); h = Math.imul(h, 16777619); } h ^= 10; h = Math.imul(h, 16777619); }
    g = lines.length + ':' + n + ':' + (h >>> 0).toString(36); ML_HASH.set(lines, g);
  }
  return g;
}
/** mlLint с памятью: тот же результат, что у прямого вызова, но без повторного разбора главы, если текст и списки имён те же. */
function mlLintMemo(file, lines, known, defd, only) {
  const id = file && file.id;
  if (!id) { const f = mlLint(lines, known, defd); return only ? f.filter(x => x.code === only) : f; }
  const ts = mlTextSig(lines), ns = mlSetSig(known) + '\u0002' + mlSetSig(defd), kind = only || '';
  let e = ML_MEMO.get(id);
  if (!e || e.ts !== ts) { if (ML_MEMO.size > 4000) ML_MEMO.clear(); e = { ts, by: {} }; ML_MEMO.set(id, e); }
  let hit = e.by[kind];
  if (!hit || hit.ns !== ns) { let f = mlLint(lines, known, defd); if (only) f = f.filter(x => x.code === only); hit = e.by[kind] = { ns, found: f }; }
  return hit.found.map(x => Object.assign({}, x));                                   // отчёт дописывает строку и счётчик повторов: отдаём копии
}
function mlReport(add, node, file, lines, lead, known, only, defd) {
  let found = [];
  try { found = mlLintMemo(file, lines, known, defd, only); } catch (e) { return; }                      // проверка никогда не должна ломать сборку
  if (!found.length) return;
  if (found.some(x => x.code === 'undef')) {                                      // одно и то же имя в главе: одна находка и число повторов
    const seen = new Map(), keep = [];
    for (const x of found) { if (x.code !== 'undef') { keep.push(x); continue; } const k = seen.get(x.arg); if (k) k.more = (k.more || 0) + 1; else { seen.set(x.arg, x); keep.push(x); } }
    found = keep;
  }
  const by = new Map();
  for (const x of found) { x.line += lead; if (!by.has(x.code)) by.set(x.code, []); by.get(x.code).push(x); }
  const ref = { node, file };
  for (const [code, arr] of by) {
    const fn = (arr.find(x => x.fix) || {}).fix;
    const texts = new Set(arr.filter(x => x.fix).map(x => x.text));
    const fix = fn ? { label: t('ml.fix'), run: () => {
      file.script = String(file.script || '').replace(/\r\n?/g, '\n').split('\n').map(l => {
        const k = l.replace(/\t/g, '    ').replace(/\s+$/, '');
        if (!texts.has(k)) return l;
        const r = fn(k); return r == null ? l : r;
      }).join('\n');
      commit(true);
    } } : null;
    if (code === 'undef') {                                                        // у каждого имени своя кнопка: «задано вне проекта»
      arr.slice(0, ML_SHOW).forEach(x => add(x.level, mlMessage(x), { node, file, line: x.line }, { label: t('ml.undef.ext', x.arg), run: () => { P.extNames = [...new Set([...(P.extNames || []), x.arg])]; commit(true); } }));
      if (arr.length > ML_SHOW) add('info', t('ml.more', arr.length - ML_SHOW), ref);
      continue;
    }
    arr.slice(0, ML_SHOW).forEach((x, i) => add(x.level, mlMessage(x), { node, file, line: x.line }, i === 0 ? fix : null));
    if (arr.length > ML_SHOW) add('info', t('ml.more', arr.length - ML_SHOW), ref);
  }
}
/** Подстановки «[имя]» с неизвестным именем: нужен список известных имён проекта, поэтому отдельный проход после его сбора. */
function mlInterpReport(add, node, file, lines, lead, known) { mlReport(add, node, file, lines, lead, known, 'interp'); }
/** Имена в условиях и «$», которых нет нигде в проекте. defd — всё, что в проекте где-то задаётся (mlDefined). */
function mlUndefReport(add, node, file, lines, lead, known, defd) { mlReport(add, node, file, lines, lead, known, 'undef', defd); }
