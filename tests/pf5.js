'use strict';
/* Устойчивость и доступность (1.7.80), пять улучшений:
   1) редакторы кода не падают, если место, к которому надо перейти, уже не существует (текст успел измениться): «Запись озвучки» → «Открыть эту строку» и другие переходы;
   2) режим «принудительные цвета» (Windows «Контрастные темы»): выбранные вкладки, сегменты, фишки и строки обведены системным цветом, переключатели нарисованы системными цветами;
   3) узкие экраны (до 520 px): длинные подписи кнопок переносятся, выбор переменной и действия в окне «Сборка» не вылезают за экран;
   4) остатки слабого контраста: мелкий серый текст на самой светлой тёмной подложке и на выбранной плашке, декоративные точки в строке состояния;
   5) режим «повышенная контрастность» системы (prefers-contrast: more): границы полей, кнопок и окон видны (не слабее 3:1), полупрозрачные панели сплошные.
   Запуск: python3 build.py && node tests/pf5.js */
const { launch, ok, done } = require('./lib');

/* отношение яркостей WCAG */
const parse = c => { const m = /rgba?\(([^)]+)\)/.exec(c); if (m) { const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; } const h = /^#?([0-9a-f]{6})$/i.exec(c.trim()); const n = parseInt(h[1], 16); return { r: n >> 16 & 255, g: n >> 8 & 255, b: n & 255, a: 1 }; };
const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

(async () => {
  /* ====================== 1) устаревшие места в редакторе кода ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    await ev(() => { window.confirm = () => true; window.prompt = () => ''; window.alert = () => { }; });
    const cm = await ev(() => typeof cmField === 'function' && cmEngineWanted() === 'cm');
    ok(cm, 'в этой сборке по умолчанию работает редактор кода на CodeMirror', cm);
    const r = await ev(() => {
      const out = {}, tryIt = (k, f) => { try { out[k] = f(); } catch (e) { out[k] = 'ERR ' + e.message; } };
      const { el, ed } = cmField({ text: 'abc\ndef', lang: 'renpy', id: 'pf5-f' }); document.body.append(el);
      tryIt('far', () => { el.setSelectionRange(99999, 99999); return [el.selectionStart, el.selectionEnd]; });
      tryIt('neg', () => { el.setSelectionRange(-5, 2); return [el.selectionStart, el.selectionEnd]; });
      tryIt('rev', () => { el.setSelectionRange(5, 2); return el.selectionStart <= el.selectionEnd; });
      tryIt('nan', () => { ed.select('x', null); return [el.selectionStart, el.selectionEnd]; });
      tryIt('rep', () => { ed.replace(99999, 100000, 'Z'); return ed.get(); });
      tryIt('rep2', () => { ed.set('abc\ndef'); ed.replace(1, 2, 'XY', 99999, 99999); return [ed.get(), el.selectionStart, el.selectionEnd]; });
      tryIt('rep3', () => { ed.set('abc'); ed.replace(2, 1, '!', -3, 99); return [ed.get(), el.selectionStart, el.selectionEnd]; });
      tryIt('keep', () => { ed.set('hello', { keepSel: [99, 100] }); return [el.selectionStart, el.selectionEnd]; });
      tryIt('keep2', () => { ed.set('hello', { keepSel: [-4, 'q'] }); return [el.selectionStart, el.selectionEnd]; });
      tryIt('goto', () => { ed.goto(999, 999); return [el.selectionStart, el.selectionEnd]; });
      tryIt('ok', () => { ed.set('abc\ndef'); el.setSelectionRange(1, 6); return [el.selectionStart, el.selectionEnd]; });
      el.remove();
      return out;
    });
    ok(Array.isArray(r.far) && r.far[0] === 7 && r.far[1] === 7, 'позиция за концом текста подтягивается к концу (раньше «Selection points outside of document»)', r.far);
    ok(Array.isArray(r.neg) && r.neg[0] === 0 && r.neg[1] === 2, 'отрицательное начало подтягивается к нулю', r.neg);
    ok(r.rev === true, 'начало правее конца не ломает выделение', r.rev);
    ok(Array.isArray(r.nan) && r.nan[0] === 0, 'не число вместо позиции читается как начало текста', r.nan);
    ok(r.rep === 'abc\ndefZ', 'замена за концом текста дописывается в конец, а не падает', r.rep);
    ok(Array.isArray(r.rep2) && r.rep2[0] === 'aXYc\ndef' && r.rep2[1] === 8 && r.rep2[2] === 8, 'курсор после замены не выходит за новый текст', r.rep2);
    ok(Array.isArray(r.rep3) && r.rep3[0] === 'ab!c' && r.rep3[1] === 0 && r.rep3[2] === 4, 'перевёрнутые границы замены и неверный курсор тоже не ломают редактор', r.rep3);
    ok(Array.isArray(r.keep) && r.keep[0] === 5 && r.keep[1] === 5, 'сохранённое выделение длиннее нового текста подтягивается к его концу', r.keep);
    ok(Array.isArray(r.keep2) && r.keep2[0] === 0 && r.keep2[1] === 0, 'сохранённое выделение с мусором вместо чисел читается как ноль', r.keep2);
    ok(Array.isArray(r.goto) && r.goto[0] === 5 && r.goto[1] === 5, 'переход к несуществующей строке ставит курсор в конец текста', r.goto);
    ok(Array.isArray(r.ok) && r.ok[0] === 1 && r.ok[1] === 6, 'обычное выделение не изменилось (1–6)', r.ok);
    ok(errors.length === 0, 'ошибок в консоли нет (позиции в редакторе)', errors.slice(0, 3));

    /* «Открыть эту строку» из окон со списком строк: текст в редакторе успевает стать другим (короче файла) */
    const ids = await ev(() => { const n = P.nodes.find(x => x.files && x.files.length), f = n.files[0]; f.script = Array.from({ length: 40 }, (_, i) => 'e "строка ' + i + '"').join('\n'); return [n.id, f.id]; });
    await ev(a => { palOpenLine(a[0], a[1], 30, 0); }, ids);
    await page.waitForTimeout(60);
    const have = await ev(() => { const ta = $('#code-ta'); if (ta) ta.value = 'short'; return !!ta; });
    await page.waitForTimeout(320);
    ok(have, 'после «Открыть эту строку» открылось поле кода главы', have);
    const sel = await ev(() => { const ta = $('#code-ta'); return ta ? [ta.selectionStart, ta.selectionEnd] : null; });
    ok(errors.length === 0, 'строка выбирается без ошибки, даже если текст в редакторе уже стал короче файла', errors.slice(0, 3));
    ok(Array.isArray(sel) && sel[0] === 0 && sel[1] === 5, 'выделяется последняя существующая строка текста, который сейчас в редакторе', sel);

    /* обычный переход к строке работает как раньше */
    await ev(() => { for (let k = 0; k < 6; k++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    await page.waitForTimeout(200);
    await ev(() => { document.querySelectorAll('.backdrop').forEach(b => b.remove()); MODALS.length = 0; });
    await ev(a => { palOpenLine(a[0], a[1], 7, 0); }, ids);
    await page.waitForTimeout(400);
    const sel2 = await ev(() => { const ta = $('#code-ta'); return ta ? [ta.selectionStart, ta.selectionEnd, ta.value.slice(ta.selectionStart, ta.selectionEnd)] : null; });
    ok(Array.isArray(sel2) && sel2[2] === 'e "строка 7"', 'обычный переход к строке 7 выделяет именно эту строку', sel2);
    ok(errors.length === 0, 'ошибок в консоли нет (переход к строке)', errors.slice(0, 3));
    await close();
  }

  /* ====================== 2) принудительные цвета ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    const probe = () => ev(() => {
      const box = document.createElement('div'); box.id = 'pf5-box'; box.style.cssText = 'position:fixed;left:20px;top:20px;z-index:99999;background:var(--surface);padding:12px';
      box.innerHTML = '<div class="seg"><button class="on" id="p-segon">A</button><button id="p-segoff">B</button></div>' +
        '<button class="chip on" id="p-chip">chip</button><button aria-pressed="true" id="p-pr">pr</button><div role="tab" aria-selected="true" id="p-tab">tab</div>' +
        '<button class="switch on" id="p-swon" role="switch" aria-checked="true"><span class="knob"></span></button><button class="switch" id="p-swoff" role="switch" aria-checked="false"><span class="knob"></span></button>';
      document.body.append(box);
      const g = (id, ...ps) => { const cs = getComputedStyle(document.getElementById(id)); return ps.map(p => cs.getPropertyValue(p)); };
      const out = {
        segOn: g('p-segon', 'outline-style', 'outline-width'), segOff: g('p-segoff', 'outline-style'), chip: g('p-chip', 'outline-style', 'outline-width'), pr: g('p-pr', 'outline-style'), tab: g('p-tab', 'outline-style'),
        swOn: g('p-swon', 'outline-style', 'border-top-width'), swOff: g('p-swoff', 'border-top-width'),
        knob: [getComputedStyle(document.querySelector('#p-swoff .knob')).forcedColorAdjust, getComputedStyle(document.querySelector('#p-swon .knob')).forcedColorAdjust],
      };
      box.remove(); return out;
    });
    const normal = await probe();
    ok(normal.segOn[0] === 'none' && normal.chip[0] === 'none', 'обычный режим: выбранный сегмент и фишка без обводки (вид не изменился)', normal);
    await page.emulateMedia({ forcedColors: 'active' });
    const f = await probe();
    ok(f.segOn[0] === 'solid' && f.segOn[1] === '3px', 'принудительные цвета: выбранный сегмент обведён линией 3 px', f.segOn);
    ok(f.segOff[0] === 'none', 'принудительные цвета: невыбранный сегмент без обводки', f.segOff);
    ok(f.chip[0] === 'solid' && f.chip[1] === '3px', 'принудительные цвета: выбранная фишка обведена', f.chip);
    ok(f.pr[0] === 'solid', 'принудительные цвета: любая кнопка с aria-pressed=true обведена', f.pr);
    ok(f.tab[0] === 'solid', 'принудительные цвета: выбранная вкладка (aria-selected) обведена', f.tab);
    ok(f.swOn[0] === 'none' && f.swOn[1] === '1px' && f.swOff[0] === '1px', 'принудительные цвета: у переключателя есть рамка системного цвета, обводка выбранного не удваивает её', f);
    ok(f.knob[0] === 'none' && f.knob[1] === 'none', 'принудительные цвета: ползунок переключателя рисуется своим цветом (иначе он сливается с рамкой)', f.knob);

    /* на живом окне: выбранные вкладки «Настроек» обведены, в светлой и тёмной теме */
    for (const th of ['light', 'dark']) {
      await ev(t => { S.theme = t; S.themeAuto = false; applyTheme(); openSettingsWindow(); }, th);
      await page.waitForTimeout(500);
      const w = await ev(() => { const el = document.querySelector('.modal [role=tab][aria-selected=true], .modal .tabs .on, .modal .seg button.on'); if (!el) return null; const cs = getComputedStyle(el); return [cs.outlineStyle, cs.outlineWidth]; });
      ok(w && w[0] === 'solid', `принудительные цвета (${th}): в окне «Настройки» выбранная вкладка обведена`, w);
      await ev(() => { for (let k = 0; k < 6; k++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
      await page.waitForTimeout(200);
    }
    ok(errors.length === 0, 'ошибок в консоли нет (принудительные цвета)', errors.slice(0, 3));
    await close();
  }

  /* ====================== 3) узкие экраны ====================== */
  {
    const { page, errors, close } = await launch({ w: 320, h: 700 });
    const ev = (f, a) => page.evaluate(f, a);
    await ev(() => { window.confirm = () => false; window.prompt = () => ''; window.alert = () => { }; uiCfg().mode = 'pro'; buildChrome(); renderAll(); });
    /* кнопки и поля, правый край которых правее края самого окна (прокрутка вбок внутри окна — тоже плохо: кнопку не видно целиком) */
    const clipped = () => ev(() => {
      const ms = document.querySelectorAll('.modal'), m = ms[ms.length - 1]; if (!m) return null; const mr = m.getBoundingClientRect(), out = [];
      for (const el of m.querySelectorAll('button, input, select, textarea')) {
        const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue; const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
        if (r.right > mr.right + 1 || r.left < mr.left - 1) out.push(el.tagName + '.' + String(el.className).split(' ').slice(0, 2).join('.') + ' «' + (el.textContent || el.value || '').trim().slice(0, 22) + '» ' + Math.round(r.left) + '…' + Math.round(r.right) + ' (окно до ' + Math.round(mr.right) + ')');
      }
      return out;
    });
    const closeAll = async () => { await ev(() => { for (let k = 0; k < 6; k++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }); await page.waitForTimeout(250); await ev(() => { document.querySelectorAll('.backdrop').forEach(b => b.remove()); MODALS.length = 0; }); };
    for (const [re, name] of [['ИИ-исполнитель', '«ИИ-исполнитель»'], ['GitHub…', '«GitHub…»'], ['Переменные в блоках', '«Переменные в блоках»']]) {
      const idx = await ev(re => palCommands().findIndex(c => new RegExp(re).test(c.title)), re);
      ok(idx >= 0, `команда ${name} есть в палитре`, idx);
      if (idx < 0) continue;
      await ev(async i => { await palCommands()[i].run(); await new Promise(r => setTimeout(r, 800)); }, idx);
      const c = await clipped();
      ok(c && c.length === 0, `320 px: в окне ${name} ни одна кнопка и поле не выходят за край окна`, c);
      await closeAll();
    }
    /* длинная подпись переносится, а не выталкивает кнопку: синтетическая проверка */
    const wrap = await ev(() => {
      const box = document.createElement('div'); box.className = 'modal'; box.style.cssText = 'position:fixed;left:8px;top:8px;width:304px;z-index:99999;background:var(--surface);padding:10px;box-sizing:border-box'; document.body.append(box);
      box.innerHTML = '<button class="btn" id="pw-b">Очень длинная подпись кнопки, которая в одну строку никак не поместится на узком экране телефона</button><button class="btn tbn" id="pw-t">Панельная кнопка</button>' +
        '<div class="vs-pick"><span>Переменная</span><select id="pw-s"><option>одно очень-очень длинное название переменной из проекта для проверки</option></select></div>';
      const b = document.getElementById('pw-b').getBoundingClientRect(), s = document.getElementById('pw-s').getBoundingClientRect();
      const out = { bw: b.width, bh: b.height, bright: b.right, sright: s.right, sw: s.width, ws: getComputedStyle(document.getElementById('pw-b')).whiteSpace };
      box.remove(); return out;
    });
    ok(wrap.bright <= 316 && wrap.bh > 34 && wrap.ws === 'normal', '320 px: длинная подпись кнопки переносится на несколько строк и остаётся в окне', wrap);
    ok(wrap.sright <= 316, '320 px: выбор переменной не шире окна', wrap);
    /* строка отчёта в окне «Сборка» (≤760 px): кнопки действий занимают свою строку и не вылезают */
    const rep = await ev(() => {
      const box = document.createElement('div'); box.className = 'bld-view'; box.style.cssText = 'position:fixed;left:8px;top:8px;width:304px;z-index:99999;background:var(--surface);box-sizing:border-box'; document.body.append(box);
      box.innerHTML = '<div class="rep"><div class="rep-item info"><span class="rep-ic">i</span><div class="rep-txt" style="flex:1 1 120px">Предупреждение о длинной строке отчёта сборки игры</div><div class="rep-acts"><button class="btn sm">Показать</button><button class="btn sm">Исправить автоматически</button><button class="btn sm">Скрыть такие</button></div></div></div>';
      const it = box.querySelector('.rep-item').getBoundingClientRect(), ac = box.querySelector('.rep-acts').getBoundingClientRect();
      let worst = 0; box.querySelectorAll('.rep-acts .btn').forEach(b => { worst = Math.max(worst, b.getBoundingClientRect().right); });
      const out = { itemRight: it.right, actsRight: ac.right, worst, actsW: ac.width, itemW: it.width };
      box.remove(); return out;
    });
    ok(rep.actsRight <= rep.itemRight + 1 && rep.worst <= rep.itemRight + 1, '320 px: действия в строке отчёта «Сборки» помещаются в строку и не выходят за её край', rep);
    ok(errors.length === 0, 'ошибок в консоли нет (узкий экран)', errors.slice(0, 3));
    await close();
  }

  /* ====================== 4) остатки слабого контраста ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    const TH = await ev(() => JSON.parse(JSON.stringify(THEMES)));
    for (const th of ['light', 'dark']) {
      const T = TH[th];
      const s3 = ratio(parse(T.text2), parse(T.surface3));
      ok(s3 >= 4.5, `${th}: вторичный текст на самой тёмной (светлой) подложке «surface3» не ниже 4,5:1`, s3.toFixed(2));
    }
    for (const th of ['light', 'dark']) {
      await ev(t => { S.theme = t; S.themeAuto = false; applyTheme(); }, th);
      const v = await ev(() => {
        const cs = getComputedStyle(document.documentElement), q = n => cs.getPropertyValue(n).trim();
        const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:var(--surface3)';
        box.innerHTML = '<div class="upl-row"><span class="upl-s" id="c-us">x</span></div><div class="upl-n"><span class="muted" id="c-mu">x</span></div>' +
          '<div class="vr-qi on" style="background:var(--accent-soft)"><span class="vr-qn" id="c-qn">x</span></div><div class="on"><span class="vc-n" id="c-vn">x</span></div>' +
          '<span class="sep-dot" aria-hidden="true" id="c-dot">·</span><span class="sep-dot" id="c-dot2">·</span>';
        document.body.append(box);
        const c = id => getComputedStyle(document.getElementById(id));
        const out = { t2: q('--text2'), t3: q('--text3'), us: c('c-us').color, mu: c('c-mu').color, qn: c('c-qn').color, vn: c('c-vn').color, dot: [c('c-dot').color, c('c-dot').opacity], dot2: c('c-dot2').opacity };
        box.remove(); return out;
      });
      const norm = x => { const p = parse(x); return [p.r, p.g, p.b].join(','); };
      ok(norm(v.us) === norm(v.t2) && norm(v.mu) === norm(v.t2), `${th}: подпись загруженного файла и «.muted» в нём — цветом вторичного текста`, v);
      ok(norm(v.qn) === norm(v.t2) && norm(v.vn) === norm(v.t2), `${th}: название на выбранной плашке — цветом вторичного текста`, v);
      ok(v.dot[1] === '1' && norm(v.dot[0]) === norm(v.t3), `${th}: декоративная точка (aria-hidden) нарисована полноцветно цветом подсказочного текста`, v.dot);
      ok(v.dot2 === '0.5', `${th}: точка без aria-hidden осталась прежней (полупрозрачной)`, v.dot2);
    }
    const dots = await ev(() => { const d = [...document.querySelectorAll('#status .sep-dot, .status .sep-dot, [class*=status] .sep-dot')]; return { n: d.length, hidden: d.filter(x => x.getAttribute('aria-hidden') === 'true').length }; });
    ok(dots.n === 0 || dots.n === dots.hidden, 'точки-разделители в строке состояния скрыты от программы чтения с экрана', dots);
    const src = require('fs').readFileSync(require('path').resolve(__dirname, '..', 'src', 'app.js'), 'utf8');
    ok((src.match(/class: 'sep-dot', 'aria-hidden': 'true'/g) || []).length >= 2, 'обе точки строки состояния в коде помечены aria-hidden', (src.match(/class: 'sep-dot'/g) || []).length);
    ok(errors.length === 0, 'ошибок в консоли нет (контраст)', errors.slice(0, 3));
    await close();
  }

  /* ====================== 5) повышенная контрастность ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    const snap = () => ev(() => {
      const cs = getComputedStyle(document.documentElement), q = n => cs.getPropertyValue(n).trim();
      const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:var(--surface)';
      box.innerHTML = '<input class="inp" id="h-inp"><button class="btn" id="h-btn">a</button><button class="btn primary" id="h-pri">b</button><button class="btn icon" id="h-ico">c</button><input class="inp warn" id="h-warn">';
      document.body.append(box);
      const c = id => getComputedStyle(document.getElementById(id));
      const out = { border: q('--border'), strong: q('--border-strong'), glass: q('--glass'), glass2: q('--glass-strong'), surface: q('--surface'), surface2: q('--surface2'), surface3: q('--surface3'), bg: q('--bg'), canvas: q('--canvas'),
        inp: c('h-inp').borderTopColor, btn: c('h-btn').boxShadow, pri: c('h-pri').boxShadow, ico: c('h-ico').boxShadow, warn: c('h-warn').borderTopColor, accent: q('--accent') };
      box.remove(); return out;
    });
    for (const th of ['light', 'dark']) {
      await ev(t => { S.theme = t; S.themeAuto = false; applyTheme(); }, th);
      await page.emulateMedia({ contrast: 'no-preference' });
      const n = await snap();
      ok(parse(n.border).a < .2 && n.glass !== n.surface, `${th}: обычный режим: границы тонкие, панели полупрозрачные`, n);
      ok(parse(n.inp).a === 0 && n.btn === 'none', `${th}: обычный режим: у поля нет видимой рамки, у кнопки нет обводки`, [n.inp, n.btn]);
      await page.emulateMedia({ contrast: 'more' });
      const m = await snap();
      for (const k of ['strong', 'border']) {
        const worst = Math.min(...['surface', 'surface2', 'surface3', 'bg', 'canvas'].map(b => ratio(over(parse(m[k]), parse(m[b])), parse(m[b]))));
        ok(worst >= 3, `${th}: повышенная контрастность: «${k === 'strong' ? '--border-strong' : '--border'}» не слабее 3:1 на любом фоне (WCAG 1.4.11)`, worst.toFixed(2));
      }
      ok(parse(m.glass).a === 1 && parse(m.glass2).a === 1 && parse(m.glass).r === parse(m.surface).r, `${th}: повышенная контрастность: «стеклянные» панели стали сплошными`, [m.glass, m.glass2]);
      ok(parse(m.inp).a > .5, `${th}: повышенная контрастность: у поля ввода видна рамка`, m.inp);
      ok(m.btn !== 'none' && /inset/.test(m.btn), `${th}: повышенная контрастность: у обычной кнопки видна обводка`, m.btn);
      ok(m.pri === 'none' || !/inset/.test(m.pri), `${th}: повышенная контрастность: акцентную кнопку обводка не портит`, m.pri);
      ok(m.ico === 'none' || !/inset/.test(m.ico), `${th}: повышенная контрастность: кнопка-значок без лишней рамки`, m.ico);
      ok(m.warn !== m.inp, `${th}: повышенная контрастность: поле с предупреждением сохраняет свой жёлтый цвет рамки`, [m.warn, m.inp]);
      /* окно открывается и выглядит как прежде по раскладке: размеры панелей не изменились */
    }
    await page.emulateMedia({ contrast: 'no-preference' });
    const back = await snap();
    ok(parse(back.border).a < .2, 'после выключения режима границы снова тонкие', back.border);
    ok(errors.length === 0, 'ошибок в консоли нет (повышенная контрастность)', errors.slice(0, 3));
    await close();
  }

  /* ====================== 6) выпуск ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    const info = await ev(() => ({ ver: typeof APP_VERSION === 'string' ? APP_VERSION : '' }));
    const num = +(info.ver.split('.')[2] || 0);
    ok(/^1\.7\.\d+$/.test(info.ver) && num >= 80, 'версия страницы не ниже 1.7.80', info.ver);
    const fs = require('fs'), path = require('path');
    const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
    const e = cl.find(x => x.v === '1.7.80');
    ok(e && e.fix.length === 5, 'в журнале изменений 1.7.80 ровно пять пунктов', e && e.fix.length);
    ok(e && e.fix.every(p => p[0] && p[1] && !/[А-Яа-яЁё]/.test(p[1])), 'у каждого пункта есть русский и английский текст, английский без русских букв', e && e.fix.filter(p => !p[1] || /[А-Яа-яЁё]/.test(p[1])));
    const help = fs.readFileSync(path.resolve(__dirname, '..', 'src', 'helptools.js'), 'utf8');
    ok(help.includes('Контраст, принудительные цвета, узкий экран (1.7.80)') && help.includes('Contrast, forced colors, narrow screens (1.7.80)'), 'в справке есть абзац про 1.7.80 (русский и английский)');
    const notes = fs.readFileSync(path.resolve(__dirname, '..', 'release-notes.md'), 'utf8');
    ok(/^## Карта новеллы 1\.7\.\d+/m.test(notes) && notes.includes('оболочка осталась 1.7.41'), 'в заметках к выпуску 1.7.80 сказано, что новый установщик не нужен', notes.slice(0, 80));
    const vj = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'version.json'), 'utf8'));
    ok(vj.update >= 80 && vj.shell === 41, 'version.json: страница 80, оболочка 41', vj);
    ok(errors.length === 0, 'ошибок в консоли нет (выпуск)', errors.slice(0, 3));
    await close();
  }

  done([]);
})().catch(e => { console.error(e); process.exit(1); });
