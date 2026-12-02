'use strict';
/* «Модели по задачам» (1.7.72): одна модель на всё или своя на каждую задачу (код, текст, исполнитель);
   режимы «Код» и «Текст» в окне помощника, исполнитель на своей модели, блок в настройках, справка.
   Нейросеть подменяется. Запуск: python3 build.py && node tests/ai2.js */
const fs = require('fs'), path = require('path');
const { launch, ok, done } = require('./lib.js');

(async () => {
  const { page: p, errors, close } = await launch();
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const reset = () => ev(() => {
    localStorage.removeItem('vnmap.ai.v1'); AI_CFG = null;
    const c = aiCfg(); c.keys.gemini = 'k-gemini-12345'; c.keys.groq = 'k-groq-1234567'; c.prov = 'gemini'; c.model.gemini = 'gemini-flash'; c.model.groq = 'qwen-coder'; aiSave();
  });

  console.log('— ядро: общий выбор и выбор по задачам');
  await reset();
  const a = await ev(() => {
    const o = {};
    o.def = [aiRole('code'), aiRole('text'), aiRole('exec')];
    aiSetRole('text', 'groq', 'llama-70b');
    o.offOne = aiRole('text');                                   // «одна на всё»: выбор по задаче не действует
    aiSetEach(true);
    o.text = aiRole('text'); o.code = aiRole('code');
    aiSetRole('exec', '', 'gemini-pro'); o.exec = aiRole('exec');
    o.rt = [aiReady('code'), aiReady('text'), aiReady('exec'), aiReady()];
    delete aiCfg().keys.groq; o.noKey = aiReady('text'); aiCfg().keys.groq = 'k-groq-1234567';
    aiSetRole('text', 'groq', ''); o.textNoModel = aiRole('text');
    aiSetRole('nope', 'groq', 'x'); o.bad = Object.keys(aiCfg().roles);
    return o;
  });
  ok(a.def.every(r => r.prov === 'gemini' && r.model === 'gemini-flash' && !r.own), 'по умолчанию все три задачи берут общий выбор', a.def);
  ok(a.offOne.prov === 'gemini' && a.offOne.model === 'gemini-flash', 'пока выбрано «одна модель на всё», выбор по задаче не действует', a.offOne);
  ok(a.text.prov === 'groq' && a.text.model === 'llama-70b' && a.text.own && a.code.prov === 'gemini' && !a.code.own, '«своя на каждую»: текст на другой модели, код как раньше', [a.text, a.code]);
  ok(a.exec.prov === 'gemini' && a.exec.model === 'gemini-pro', 'можно сменить только модель у того же поставщика', a.exec);
  ok(a.rt.every(Boolean), 'готовность считается по каждой задаче', a.rt);
  ok(a.noKey === false, 'у поставщика задачи нет ключа: задача не готова', a.noKey);
  ok(a.textNoModel.prov === 'groq' && a.textNoModel.model === 'qwen-coder', 'пустая модель задачи значит модель поставщика по умолчанию', a.textNoModel);
  ok(JSON.stringify(a.bad) === '["code","text","exec"]', 'неизвестная задача не записывается', a.bad);

  console.log('— сохранение');
  const s = await ev(() => {
    aiSetEach(true); aiSetRole('text', 'groq', 'llama-70b');
    const j = JSON.parse(localStorage.getItem('vnmap.ai.v1'));
    AI_CFG = null; const c = aiCfg();
    const out = { each: j.each, role: j.roles.text, back: [c.each, c.roles.text.prov, c.roles.text.model] };
    localStorage.setItem('vnmap.ai.v1', JSON.stringify({ prov: 'gemini', each: 'yes', roles: { text: { prov: 'нет-такого', model: 'm'.repeat(400) }, code: 5 } }));
    AI_CFG = null; const d = aiCfg();
    out.bad = { each: d.each, prov: d.roles.text.prov, len: d.roles.text.model.length, code: d.roles.code };
    return out;
  });
  ok(s.each === true && s.role.prov === 'groq' && s.role.model === 'llama-70b' && JSON.stringify(s.back) === '[true,"groq","llama-70b"]', 'выбор по задачам хранится в настройках и читается обратно', s);
  ok(s.bad.each === false && s.bad.prov === '' && s.bad.len === 200 && s.bad.code.prov === '', 'испорченная запись читается безопасно', s.bad);
  console.log('— подбор модели для текста');
  const pk = await ev(() => {
    const pol = aiProv('ollama');
    return { code: aiPickModel(pol, ['qwen2.5-coder-7b', 'llama3-8b']), text: aiPickModel(pol, ['qwen2.5-coder-7b', 'llama3-8b'], 'text'), only: aiPickModel(pol, ['qwen2.5-coder-7b'], 'text') };
  });
  ok(pk.code === 'qwen2.5-coder-7b' && pk.text === 'llama3-8b' && pk.only === 'qwen2.5-coder-7b', 'для текста берётся не «coder», если есть другая модель', pk);

  console.log('— окно помощника: режимы «Код» и «Текст»');
  await reset();
  await ev(() => {
    aiSetEach(true); aiSetRole('code', 'gemini', 'm-code'); aiSetRole('text', 'groq', 'm-text');
    AICH.mode = 'code'; AICH.hist.code.length = 0; AICH.hist.text.length = 0;
    window.__calls = [];
    window.aiChat = async o => { window.__calls.push({ provider: o.provider, model: o.model, system: o.system, last: o.messages[o.messages.length - 1].content }); return { ok: true, text: 'Ответ: ' + o.model }; };
    const host = { file: () => null, sel: () => null, project: () => '', line: () => 1, canInsert: () => false, canNew: () => false, apply: async () => '', onClose() { } };
    window.__p = aiPanel(host); const w = document.createElement('div'); w.id = 'ai2-w'; w.style.cssText = 'position:fixed;left:0;top:0;width:420px;height:700px;background:#222;z-index:9999;overflow:auto'; w.append(window.__p.el); document.body.append(w);
  });
  await p.waitForSelector('#aic-modes');
  const m0 = await ev(() => ({ prov: document.getElementById('aic-prov').textContent, on: document.querySelector('.aic-mode.on').id, ph: document.getElementById('aic-ta').placeholder }));
  ok(/m-code/.test(m0.prov) && m0.on === 'aic-mode-code' && /экран/.test(m0.ph), 'режим «Код»: модель задачи «Код», подсказка про код', m0);
  await p.fill('#aic-ta', 'сделай экран'); await p.click('#aic-send');
  await p.waitForFunction(() => window.__calls.length === 1 && /Ответ: m-code/.test(document.getElementById('aic-msgs').textContent), null, { timeout: 8000 });
  const c1 = await ev(() => window.__calls[0]);
  ok(c1.provider === 'gemini' && c1.model === 'm-code' && /помощник по коду/.test(c1.system) && /режим «Текст»/.test(c1.system), 'вопрос про код ушёл на модель «Код» с инструкцией для кода', { provider: c1.provider, model: c1.model });
  await p.click('#aic-mode-text');
  const m1 = await ev(() => ({ prov: document.getElementById('aic-prov').textContent, on: document.querySelector('.aic-mode.on').id, ph: document.getElementById('aic-ta').placeholder, note: document.getElementById('aic-note').textContent, msgs: document.querySelectorAll('#aic-msgs .aic-m').length }));
  ok(/m-text/.test(m1.prov) && /Groq/i.test(m1.prov) && m1.on === 'aic-mode-text' && /перепиши реплику/.test(m1.ph) && /ничего не добавляет/.test(m1.note) && m1.msgs === 0, 'режим «Текст»: своя модель, подсказка, пояснение, чистая переписка', m1);
  await p.fill('#aic-ta', 'перепиши реплику мягче'); await p.click('#aic-send');
  await p.waitForFunction(() => window.__calls.length === 2 && /Ответ: m-text/.test(document.getElementById('aic-msgs').textContent), null, { timeout: 8000 });
  const c2 = await ev(() => window.__calls[1]);
  ok(c2.provider === 'groq' && c2.model === 'm-text' && /помощник автора визуальной новеллы/.test(c2.system) && !/Не пиши и не переписывай текст новеллы/.test(c2.system), 'вопрос про текст ушёл на модель «Текст» с инструкцией для письма', { provider: c2.provider, model: c2.model });
  ok(!/NSFW|18\+|запрещ|нельзя|не разрешается/i.test(c2.system), 'в инструкции для текста нет собственных запретов программы');
  ok(!/Ответ: m-code/.test(await ev(() => document.getElementById('aic-msgs').textContent)), 'переписка «Кода» в «Тексте» не видна');
  await p.click('#aic-mode-code');
  const m2 = await ev(() => ({ prov: document.getElementById('aic-prov').textContent, msgs: document.querySelectorAll('#aic-msgs .aic-m').length, hist: [AICH.hist.code.length, AICH.hist.text.length] }));
  ok(/m-code/.test(m2.prov) && m2.msgs === 2 && JSON.stringify(m2.hist) === '[2,2]', 'обратно в «Код»: прежняя переписка на месте, у каждого режима своя', m2);
  await ev(() => aiSetEach(false));
  await ev(() => window.__p.refresh());
  await p.click('#aic-mode-text');
  const m3 = await ev(() => document.getElementById('aic-prov').textContent);
  ok(/Gemini/i.test(m3) && /gemini-flash/.test(m3), 'если вернуть «одну модель на всё», режим «Текст» тоже идёт на общую', m3);
  await ev(() => { document.getElementById('ai2-w').remove(); AICH.mode = 'code'; delete window.aiChat; });

  console.log('— ИИ-исполнитель на своей модели');
  const ex = await ev(async () => {
    aiSetEach(true); aiSetRole('exec', 'groq', 'm-exec'); aiSetRole('code', 'gemini', 'm-code');
    AX.run = null; AX.subs.clear(); P.nodes = []; P.edges = []; P.vars = []; P.assets = []; P.characters = []; P.members = []; P.cmts = []; P.bible = []; P.startId = ''; P.conv = { smart: true }; reindex(); commit(true);
    const calls = []; AX.chat = async o => { calls.push({ provider: o.provider, model: o.model }); return { ok: true, text: 'Нечего делать.' }; };
    const r = await axStart('проверь проект'); AX.chat = null;
    return { calls, label: r.model };
  });
  ok(ex.calls.length >= 1 && ex.calls.every(c => c.provider === 'groq' && c.model === 'm-exec') && /groq \/ m-exec/.test(ex.label), 'исполнитель работает на модели «Исполнитель», она же названа в запуске', ex);

  console.log('— настройки: блок «Модели по задачам»');
  await ev(() => { localStorage.removeItem('vnmap.ai.v1'); AI_CFG = null; AIS.models = {}; });
  await ev(() => openSettingsWindow('ai'));
  await p.waitForSelector('#ai-roles');
  const n0 = await ev(() => ({ none: !!document.getElementById('ai-rl-none'), rows: document.querySelectorAll('.ai-rl').length, mh: document.getElementById('ai-rl-mh').textContent }));
  ok(n0.none && n0.rows === 0 && /мощный/.test(n0.mh), 'без подключённых поставщиков блок просит их подключить; «одна на всё» честно говорит про мощный компьютер', n0);
  await ev(() => { const c = aiCfg(); c.keys.groq = 'k-groq-1234567'; c.keys.gemini = 'k-gemini-12345'; c.prov = 'groq'; c.model.groq = 'qwen-coder'; c.model.gemini = 'gemini-flash'; aiSave(); AIS.models.groq = ['qwen-coder', 'llama-70b']; AIHW.paint(); });
  const n1 = await ev(() => ({ all: (document.getElementById('ai-rl-all') || {}).textContent || '', rows: document.querySelectorAll('.ai-rl').length }));
  ok(/Groq/.test(n1.all) && /qwen-coder/.test(n1.all) && n1.rows === 0, 'в режиме «одна на всё» показана одна строка с общей моделью', n1);
  await p.click('#ai-rl-each');
  await p.waitForSelector('#ai-rl-row-text');
  const n2 = await ev(() => ({ rows: [...document.querySelectorAll('.ai-rl')].map(e => e.dataset.role), cfg: aiCfg().each, coder: !!document.getElementById('ai-rl-coder'), hint: document.getElementById('ai-rl-row-text').textContent, opts: [...document.querySelectorAll('#ai-rl-prov-text option')].map(o => o.value), dl: [...document.querySelectorAll('#ai-rl-models-text option')].map(o => o.value) }));
  ok(JSON.stringify(n2.rows) === '["code","text","exec"]' && n2.cfg === true, 'в режиме «своя на каждую» три строки: код, текст, исполнитель', n2);
  ok(n2.coder && /не «coder»/.test(n2.hint) && /ничего не добавляет и не запрещает/.test(n2.hint), 'у текста предупреждение «сейчас модель для кода» и пояснение про фильтры модели', n2.hint.slice(0, 120));
  ok(JSON.stringify(n2.opts) === '["","gemini","groq"]' && n2.dl.includes('llama-70b'), 'в выборе поставщика только подключённые, список моделей из поставщика', n2);
  await p.selectOption('#ai-rl-prov-text', 'gemini');
  await p.waitForFunction(() => aiCfg().roles.text.prov === 'gemini', null, { timeout: 4000 });
  await p.fill('#ai-rl-model-text', 'gemini-pro'); await p.dispatchEvent('#ai-rl-model-text', 'change');
  const n3 = await ev(() => ({ r: aiRole('text'), st: document.getElementById('ai-rl-st-text').textContent, coder: !!document.getElementById('ai-rl-coder') }));
  ok(n3.r.prov === 'gemini' && n3.r.model === 'gemini-pro' && /Будет работать: .*Gemini.*gemini-pro/.test(n3.st) && !n3.coder, 'выбор поставщика и модели записывается, строка состояния и предупреждение обновились', n3);
  await ev(() => { aiSetRole('text', '', ''); AIS.models.groq = ['qwen-coder', 'llama-70b']; AIHW.paint(); });
  await p.click('#ai-rl-pick-text');
  await p.waitForFunction(() => document.getElementById('ai-rl-err-text') || aiCfg().roles.text.model, null, { timeout: 8000 });
  const n4 = await ev(() => ({ err: !!document.getElementById('ai-rl-err-text'), model: aiCfg().roles.text.model }));
  ok(n4.err || n4.model === '' || n4.model === 'llama-70b', '«Подобрать» без связи показывает ошибку, не ломая строку', n4);
  await p.click('#ai-rl-one');
  ok(await ev(() => aiCfg().each === false && !document.querySelector('.ai-rl')), 'возврат к «одна модель на всё» убирает строки, выбор по задачам не стирается', await ev(() => aiCfg().roles.exec));
  await ev(() => MODALS.slice().forEach(m => m.close()));

  console.log('— диагностика, справка, «Что нового»');
  const help = await ev(() => document.documentElement.innerHTML.includes('С 1.7.72') && document.documentElement.innerHTML.includes('Since 1.7.72'));
  ok(help, 'в справке есть пояснение про модели по задачам (1.7.72), по-русски и по-английски');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c72 = cl.find(x => x.v === '1.7.72');
  ok(c72 && c72.fix.length === 3 && c72.fix.every(x => x.length === 2 && !/[А-Яа-яЁё]/.test(x[1])), 'в «Что нового» есть записи 1.7.72 (русский и английский текст)', c72 && c72.fix && c72.fix.length);
  const dgn = await ev(() => { aiSetEach(true); aiSetRole('text', 'groq', 'm-text'); return typeof t === 'function' && t('dgn.ai.roles') + '|' + t('dgn.ai.roles.one'); });
  ok(/Модели по задачам/.test(dgn) && /одна модель на всё/.test(dgn), 'строки «Диагностики» про модели по задачам на месте', dgn);
  done(errors);
})().catch(e => { console.error(e); process.exit(2); });
