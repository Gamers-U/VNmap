'use strict';
/* «Сколько уйдёт нейросети» (1.7.43): оценка токенов, строка в окне помощника по коду, итог по токенам у ИИ-исполнителя.
   Запуск: python3 build.py && node tests/sz1.js */
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  console.log('— оценка токенов');
  const u = await ev(() => ({
    empty: aiTokEst(''), nul: aiTokEst(null),
    lat: aiTokEst('a'.repeat(360)), cyr: aiTokEst('я'.repeat(260)),
    mix: aiTokEst('привет hello'),
    lv: [aiTokLevel(0), aiTokLevel(7999), aiTokLevel(8000), aiTokLevel(23999), aiTokLevel(24000)],
    fmtRu: [aiTokFmt(0), aiTokFmt(999), aiTokFmt(1000), aiTokFmt(1250), aiTokFmt(9999), aiTokFmt(12400)],
  }));
  ok(u.empty === 0 && u.nul === 0, 'пустой текст: ноль токенов', u);
  ok(u.lat === 100 && u.cyr === 100, 'латиница около 3,6 знака на токен, кириллица около 2,6', u);
  ok(u.mix > 0 && u.mix < 'привет hello'.length, 'смесь считается, токенов меньше, чем знаков', u.mix);
  ok(JSON.stringify(u.lv) === '["ok","ok","big","big","huge"]', 'уровни: до 8000 нормально, от 8000 много, от 24000 очень много', u.lv);
  ok(JSON.stringify(u.fmtRu) === '["0","999","1 тыс.","1,3 тыс.","10 тыс.","12 тыс."]', 'формат числа по-русски', u.fmtRu);
  const z = await ev(() => aiReqSize([{ role: 'user', content: 'я'.repeat(260) }, { role: 'assistant', content: 'я'.repeat(520) }, { role: 'user', content: 'a'.repeat(360) }], 'я'.repeat(26)));
  ok(z.ctx === 100 && z.hist === 300 && z.ins === 10 && z.tokens === 410 && z.level === 'ok', 'размер запроса: последний вопрос, прежняя переписка, инструкция раздельно', z);

  console.log('— окно помощника по коду');
  await ev(() => {
    window.__file = { name: 'script.rpy', lang: 'renpy', text: 'label start:\n    "Привет."\n' };
    window.__sel = null; window.__proj = '';
    AICH.msgs.length = 0;
    const host = { file: () => window.__file, sel: () => window.__sel, project: () => window.__proj, line: () => 1, canInsert: () => false, canNew: () => false, apply: async () => '', onClose() { } };
    window.__p = aiPanel(host); const w = document.createElement('div'); w.id = 'sz-w'; w.style.cssText = 'position:fixed;left:0;top:0;width:420px;height:700px;background:#222;z-index:9999;overflow:auto'; w.append(window.__p.el); document.body.append(w);
  });
  await page.waitForSelector('#aic-size');
  const first = await ev(() => document.getElementById('aic-size').textContent);
  ok(/^Уйдёт примерно \d/.test(first) && /вопрос и контекст/.test(first) && /прежняя переписка 0/.test(first) && /служебная инструкция/.test(first), 'под «Что уйдёт помощнику» есть строка с оценкой', first);
  ok(await ev(() => document.getElementById('aic-size').className === 'aic-size ok'), 'маленький запрос: без предупреждения');
  ok(!/Много|Очень много|Очистить/.test(first), 'и без совета');
  const t0 = await ev(() => aiReqSize(aiApiMessages([{ id: 0, role: 'user', text: '…' }], []), aiSystem()).tokens);
  // печать в поле обновляет строку
  await page.fill('#aic-ta', 'я'.repeat(2600));
  await page.waitForTimeout(450);
  const typed = await ev(() => ({ txt: document.getElementById('aic-size').textContent, now: aiReqSize(aiApiMessages([{ id: 0, role: 'user', text: 'я'.repeat(2600) }], window.__p ? [] : []), aiSystem()).tokens }));
  ok(typed.txt !== first, 'при вводе вопроса строка пересчитывается', [first, typed.txt]);
  // большой файл
  await ev(() => { window.__file = { name: 'big.rpy', lang: 'renpy', text: 'Привет, мир. '.repeat(5000) }; window.__p.touch(); });
  await page.fill('#aic-ta', '');
  await page.waitForTimeout(400);
  await ev(() => document.getElementById('aic-ta').focus());          // фокус перерисовывает контекст
  await page.waitForTimeout(300);
  const big = await ev(() => ({ cls: document.getElementById('aic-size').className, txt: document.getElementById('aic-size').textContent, on: document.querySelector('.aic-c[data-id="file"]') && document.querySelector('.aic-c[data-id="file"] input').checked }));
  ok(big.on === true && /big|huge/.test(big.cls) && /Много|Очень много/.test(big.txt), 'большой файл в контексте: «Много», цвет предупреждения', big);
  // снять галочку: стало меньше
  await page.click('.aic-c[data-id="file"] input');
  await page.waitForTimeout(150);
  const off = await ev(() => ({ cls: document.getElementById('aic-size').className, txt: document.getElementById('aic-size').textContent }));
  ok(off.cls === 'aic-size ok' && !/Много/.test(off.txt), 'снял галочку у файла: предупреждение ушло', off);
  // огромный: выделение и файл
  await ev(() => { window.__file = { name: 'big.rpy', lang: 'renpy', text: 'я'.repeat(60000) }; window.__sel = { text: 'я'.repeat(60000), from: 0, to: 1, tabId: 1 }; window.__p.touch(); document.getElementById('aic-ta').blur(); document.getElementById('aic-ta').focus(); });
  await page.waitForTimeout(400);
  await page.click('.aic-c[data-id="file"] input:not(:checked)').catch(() => { });
  await page.waitForTimeout(150);
  const huge = await ev(() => ({ cls: document.getElementById('aic-size').className, txt: document.getElementById('aic-size').textContent }));
  ok(huge.cls === 'aic-size huge' && /Очень много/.test(huge.txt), 'файл и выделение вместе: «Очень много», красный', huge);
  // длинная переписка: совет «Очистить»
  await ev(() => { window.__file = { name: 'a.rpy', lang: 'renpy', text: '' }; window.__sel = null; for (let i = 0; i < 4; i++) { AICH.msgs.push({ id: 100 + i * 2, role: 'user', text: 'я'.repeat(2000) }, { id: 101 + i * 2, role: 'assistant', text: 'я'.repeat(2000) }); } document.getElementById('aic-ta').blur(); document.getElementById('aic-ta').focus(); });
  await page.waitForTimeout(400);
  const hist = await ev(() => document.getElementById('aic-size').textContent);
  ok(/Очистить/.test(hist) && /прежняя переписка \d/.test(hist) && !/прежняя переписка 0/.test(hist), 'длинная переписка: совет «Очистить»', hist);
  // английский
  await ev(() => { setLang('en'); document.getElementById('aic-ta').blur(); document.getElementById('aic-ta').focus(); });
  await page.waitForTimeout(400);
  const en = await ev(() => document.getElementById('aic-size').textContent);
  ok(/^About \d.*tokens will be sent/.test(en) && !/[А-Яа-я]/.test(en), 'по-английски без русских слов', en);
  await ev(() => { setLang('ru'); document.getElementById('sz-w').remove(); AICH.msgs.length = 0; });

  console.log('— ИИ-исполнитель: токены в итогах');
  const tx = await ev(() => ({
    a: axuTokText({ stats: { rounds: 3, tin: 12400, tout: 800 } }),
    b: axuTokText({ stats: { rounds: 2, sent: 28000, got: 2800 } }),
    c: axuTokText({ stats: { rounds: 0, tin: 5 } }), d: axuTokText(null),
  }));
  ok(tx.a === 'Отправлено примерно 12 тыс. токенов, получено примерно 800', 'итог в токенах', tx.a);
  ok(tx.b === 'Отправлено примерно 10 тыс. токенов, получено примерно 1 тыс.', 'у старого запуска токены берутся из знаков', tx.b);
  ok(tx.c === '' && tx.d === '', 'без запросов или без запуска строки нет');
  // настоящий круг исполнителя с подставной моделью
  const run = await ev(async () => {
    AX.run = null; AX.subs.clear();
    P.nodes = []; P.edges = []; P.vars = []; P.assets = []; P.characters = []; P.members = []; P.cmts = []; P.bible = []; P.startId = '';
    reindex(); commit(true);
    aiCfg().prov = 'groq'; aiCfg().model.groq = 'test-model';
    window.__script = ['Работа закончена: всё в порядке.', 'Ещё одна строка.'];
    AX.chat = async o => { const s = window.__script.shift(); return { ok: true, text: s || 'Конец.' }; };
    const r = await axStart('Проверь проект');
    return { rounds: r.stats.rounds, tin: r.stats.tin, tout: r.stats.tout, sent: r.stats.sent, got: r.stats.got, txt: axuTokText(r) };
  });
  ok(run.rounds >= 1 && run.tin > 100 && run.tout > 0 && run.tin >= Math.round(run.sent / 4.5), 'за запрос к модели прибавляются отправленные и полученные токены', run);
  ok(/^Отправлено примерно \S+ (тыс\. )?токенов, получено примерно/.test(run.txt), 'строка итогов собирается', run.txt);
  // окно показывает строку
  await ev(() => { openAiExec(); });
  await page.waitForTimeout(500);
  const shown = await ev(() => { const el = document.querySelector('#axu-tok, #axu-tok-busy'); return el ? el.textContent : null; });
  ok(shown && /токенов/.test(shown), 'окно исполнителя показывает строку про токены', shown);

  done(errors);
  await close();
})().catch(e => { console.error('Сбой проверки:', e); process.exit(1); });
