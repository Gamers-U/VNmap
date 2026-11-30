'use strict';
/* ====== Конвертер 2: общая часть окон предпросмотра (texted.js и docedit.js) ======
   Строка предпросмотра с пометкой неясного говорящего, быстрая смена говорящего без правки знаков препинания, склейка предложений,
   окно настроек разбора (умный разбор проекта и правила разбиения на предложения). */

Object.assign(D, {
  'cv.pv.amb': ['неясных говорящих: {0}', 'unclear speakers: {0}'],
  'cv.who.tip': ['Нажмите, чтобы назвать другого говорящего: в начало строки рукописи добавится ((@Имя)), знаки препинания не меняются', 'Click to pick another speaker: ((@Name)) is added to the start of the manuscript line, punctuation stays as it is'],
  'cv.who.unk': ['Говорящий не определён. Нажмите и выберите.', 'Speaker unknown. Click to choose.'],
  'cv.join': ['Склеить', 'Join'],
  'cv.join.tip': ['Склеить с предыдущей репликой: в рукопись ставится метка «здесь не делить»', 'Join with the previous line: a "do not split here" mark is placed in the manuscript'],
  'cv.join.fail': ['Не нашёл, где склеить, в тексте строки. Поставьте метку «не делить» вручную.', 'Could not find where to join in this line. Place the "do not split" mark by hand.'],
  'cv.dir.tip': ['Указание актёру: игроку не показывается, попадёт в лист озвучки', 'Actor direction: not shown to the player, goes to the voice sheet'],
  'cv.opt.smart': ['Умный разбор прозы (кавычки, слова автора, запинки)', 'Smart prose parsing (quotes, author words, stammering)'],
  'cv.opt.rules': ['Разбиение на предложения', 'Splitting into sentences'],
  'cv.opt.min': ['Не делить короче, слов', 'Do not make sentences shorter than, words'],
  'cv.opt.ell': ['Многоточие заканчивает предложение', 'An ellipsis ends a sentence'],
  'cv.opt.abbr': ['Свои сокращения (через запятую): после них точка не делит', 'Your abbreviations (comma separated): a period after them does not split'],
  'cv.old': ['Прежний разбор — улучшить', 'Old parsing: upgrade'],
  'cv.old.tip': ['Для этого проекта включён прежний разбор: так его реплики не менялись. Нажмите, чтобы перейти на умный разбор.', 'This project uses the old parsing, so its lines did not change. Click to switch to smart parsing.'],
  'cv.sw.on.q': ['Перейти на умный разбор?', 'Switch to smart parsing?'],
  'cv.sw.on.d': ['Реплики изменятся в {0} в главах: {1} (по сравнению с прежним разбором). Переводы и озвучка при этом переносятся на похожие реплики. Вернуть прежний разбор можно в настройках разбора.', 'Lines will change in {0} chapters: {1} (compared to the old parsing). Translations and voice follow similar lines. You can go back to the old parsing in the parsing options.'],
  'cv.sw.same': ['Реплики остаются прежними.', 'The lines stay the same.'],
  'cv.sw.on': ['Перейти', 'Switch'],
  'cv.sw.off.q': ['Вернуть прежний разбор?', 'Go back to the old parsing?'],
  'cv.sw.off.d': ['Реплики главных глав снова разберутся по-старому: изменятся {0} реплик в {1} главах.', 'Lines will be parsed the old way again: {0} lines in {1} chapters change.'],
  'cv.sw.off': ['Вернуть', 'Go back'],
  'cv.sw.done': ['Умный разбор включён', 'Smart parsing is on'],
  'cv.sw.done.off': ['Прежний разбор включён', 'Old parsing is on'],
});

const CV_AMB_KEY = { alt: 'cv.amb.alt', hint: 'cv.amb.hint', two: 'cv.amb.two', none: 'cv.amb.none', manual: 'cv.amb.manual' };
/** Новый текст строки рукописи после выбора говорящего: умный разбор ставит ((@Имя)), прежний переписывает строку как «Имя: текст». */
function cvFixWho(line, row, c, sameCount) {
  if (cvSmartOn()) return cvSetWhoLine(line, c);
  let body = String(line).trim();
  const q = body.match(/^[«"“„]([^»"”“]+)[»"”]\s*[,.]?\s*$/u);
  if (sameCount === 1) { if (q) body = q[1]; else body = body.replace(/^[—–-]\s*/, ''); }
  else body = body.replace(/^[—–-]\s*/, '');
  return `${c.name || c.tag}: ${body}`;
}
/** Строка предпросмотра: кто говорит, текст, указание актёру, пометка неясного говорящего. H: { cast, select(), setWho(c), join() | null }. */
function cvPvRow(row, H) {
  const c = row.sp && row.sp !== '?' ? charById(row.sp) : null;
  const unk = row.sp === '?', amb = !unk && row.amb && row.amb !== 'manual' ? row.amb : '';
  const tip = unk ? t('cv.who.unk') : amb ? t(CV_AMB_KEY[amb] || 'cv.amb.none') + '. ' + t('cv.who.tip') : t('cv.who.tip');
  const pick = ev => { ev.stopPropagation(); pickChar(ev.currentTarget, H.cast, ch => H.setWho(ch)); };
  const who = unk ? h('button', { class: 'te-who unk', 'data-tip': tip, onclick: pick }, '?')
    : c ? h('button', { class: 'te-who' + (amb ? ' amb' : ''), style: { background: 'var(--c-' + c.color + ')' }, 'data-tip': tip, onclick: pick }, (amb ? '≈ ' : '') + (c.name || c.tag))
      : h('span', { class: 'te-who narr' }, t('te.pv.narr'));
  const runs = teRuns(row.text).map(x => { let el = h('span', x.t); if (x.hl) el = h('mark', { class: 'hl-' + x.hl }, el); if (x.b) el = h('b', el); if (x.i) el = h('i', el); return el; });
  return h('div', { class: 'te-r say' + (unk ? ' bad' : amb ? ' amb' : ''), onclick: H.select },
    who,
    h('div', { class: 'te-r-t' }, ...runs, row.dir ? h('span', { class: 'te-dir', 'data-tip': t('cv.dir.tip') }, icon('mic', 12), row.dir) : null),
    H.join ? h('button', { class: 'btn sm te-join', 'data-tip': t('cv.join.tip'), onclick: ev => { ev.stopPropagation(); H.join(); } }, t('cv.join')) : null,
    unk ? h('button', { class: 'btn sm te-setwho', onclick: pick }, t('te.pv.name')) : null);
}
/** Можно ли склеить эту реплику с предыдущей: обе речь одного говорящего из одной строки рукописи, между ними ничего нет. */
function cvCanJoin(row, prev) {
  return !!(prev && prev.cmd === undefined && row.cmd === undefined && prev.line === row.line && row.sp && prev.sp === row.sp && !/[⁠]/.test(row.text));
}
/** Подпись к строке «неясных говорящих: N» в шапке предпросмотра. */
function cvStatNote(b, onChange) {
  const parts = [];
  if (b.amb) parts.push(h('span', { class: 'te-warn' }, ' · ' + t('cv.pv.amb', b.amb)));
  if (!cvSmartOn()) parts.push(h('button', { class: 'btn sm te-cvold', 'data-tip': t('cv.old.tip'), onclick: ev => { ev.stopPropagation(); cvSwitchSmart(true).then(done => { if (done && onChange) onChange(true); }); } }, t('cv.old')));
  return parts;
}
/** Переключение умного разбора: показывает, сколько реплик изменится, пересобирает «живые» главы. Возвращает true, если переключили. */
async function cvSwitchSmart(on) {
  if (cvSmartOn() === !!on) return true;
  const cmp = (() => { try { return cvCompare(); } catch (e) { return { files: 0, rows: 0, total: 0 }; } })();
  const sure = await confirmDlg({
    title: t(on ? 'cv.sw.on.q' : 'cv.sw.off.q'),
    text: on ? (cmp.files ? t('cv.sw.on.d', cmp.files, cmp.rows) : t('cv.sw.same')) : t('cv.sw.off.d', cmp.rows, cmp.files),
    ok: t(on ? 'cv.sw.on' : 'cv.sw.off')
  });
  if (!sure) return false;
  P.conv = { smart: !!on };
  for (const { n, f } of prChapters()) if (f.textLive) { try { prSync(n, f); } catch (e) { /* глава с ручным сценарием остаётся как есть */ } }
  commit(true);
  toast(t(on ? 'cv.sw.done' : 'cv.sw.done.off'));
  return true;
}
/** Окно настроек разбора для обоих редакторов. onChange — перерисовать предпросмотр. */
function cvOptsBox(onChange) {
  const o = S.prose = Object.assign({}, PR_DEFAULTS, S.prose || {});
  const sw = (k, label) => h('div', { class: 'te-opt' }, switchEl(o[k], v => { o[k] = v; saveSettings(); onChange(true); }, label));
  const smartBtn = switchEl(cvSmartOn(), async v => {
    const done = await cvSwitchSmart(v);
    if (done) onChange(true); else { smartBtn.classList.toggle('on', cvSmartOn()); smartBtn.setAttribute('aria-checked', String(cvSmartOn())); }
  });
  const smart = h('div', { class: 'te-opt', id: 'cv-opt-smart' }, h('label', { class: 'switch-row' }, smartBtn, h('span', t('cv.opt.smart'))));
  const min = h('input', { class: 'inp cv-min', id: 'cv-opt-min', type: 'number', min: 0, max: 10, value: o.splitMin || 0, 'aria-label': t('cv.opt.min'), oninput: ev => { o.splitMin = Math.max(0, Math.min(10, parseInt(ev.target.value, 10) || 0)); saveSettings(); onChange(true); } });
  const abbr = h('input', { class: 'inp cv-abbr', id: 'cv-opt-abbr', value: o.splitAbbr || '', placeholder: 'ул, ген, пр', 'aria-label': t('cv.opt.abbr'), oninput: ev => { o.splitAbbr = ev.target.value.slice(0, 300); saveSettings(); onChange(true); } });
  return h('div', { class: 'te-opts-box' },
    sw('alternate', t('pr.opt.alt')), sw('split', t('pr.opt.split')), sw('keepAttr', t('pr.opt.attr')), smart,
    h('div', { class: 'te-opt-h' }, t('cv.opt.rules')),
    h('div', { class: 'te-opt cv-row' }, h('span', t('cv.opt.min')), min),
    h('div', { class: 'te-opt' }, switchEl(o.splitEllipsis !== false, v => { o.splitEllipsis = v; saveSettings(); onChange(true); }, t('cv.opt.ell'))),
    h('div', { class: 'te-opt cv-col' }, h('span', t('cv.opt.abbr')), abbr));
}
