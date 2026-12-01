'use strict';
/* ====== Сколько уйдёт нейросети ======
   Помощник по коду и ИИ-исполнитель отправляют модели текст: вопрос, выбранный контекст, прежнюю переписку и служебную инструкцию.
   Платный ключ списывает за каждый токен, а у части бесплатных моделей окно небольшое. Раньше размера не было видно.
   Теперь перед отправкой помощник показывает «Уйдёт примерно N токенов» (вопрос и контекст, переписка, инструкция) с советом, когда много,
   а ИИ-исполнитель в строке итогов пишет, сколько отправлено и получено за поручение.
   Это оценка, а не счётчик модели: у каждой модели свой словарь, поэтому везде «примерно». Ничего не отправляется ради подсчёта. */

Object.assign(D, {
  'aic.size': ['Уйдёт примерно {0} токенов: вопрос и контекст {1}, прежняя переписка {2}, служебная инструкция {3}.', 'About {0} tokens will be sent: question and context {1}, earlier chat {2}, built-in instructions {3}.'],
  'aic.size.big': ['Много: платный ключ спишет больше, а у части бесплатных моделей окно меньше. Снимите лишние галочки выше.', 'A lot: a paid key will be charged more, and some free models have a smaller window. Untick what you do not need above.'],
  'aic.size.huge': ['Очень много: многие модели откажутся или обрежут начало. Оставьте только нужное.', 'Very much: many models will refuse or cut off the beginning. Keep only what you need.'],
  'aic.size.hist': ['Переписка уходит заново с каждым вопросом: «Очистить» сделает запрос короче.', 'The earlier chat is sent again with every question: “Clear” makes the request shorter.'],
  'axu.tok': ['Отправлено примерно {0} токенов, получено примерно {1}', 'Sent about {0} tokens, received about {1}'],
  'axu.tok.tip': ['Каждый запрос отправляет модели всю прежнюю переписку заново, поэтому сумма растёт быстрее, чем число запросов. Это оценка, у модели свой счёт.', 'Every request sends the whole earlier conversation to the model again, so the total grows faster than the number of requests. This is an estimate: the model has its own count.'],
});

const AI_TOK_BIG = 8000, AI_TOK_HUGE = 24000;
/** Примерное число токенов: кириллица плотнее (около 2,6 знака на токен), латиница и код реже (около 3,6). */
function aiTokEst(s) {
  const str = String(s == null ? '' : s); let cyr = 0;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); if (c >= 0x400 && c <= 0x4FF) cyr++; }
  return Math.ceil(cyr / 2.6 + (str.length - cyr) / 3.6);
}
const aiTokLevel = n => (n >= AI_TOK_HUGE ? 'huge' : n >= AI_TOK_BIG ? 'big' : 'ok');
function aiTokFmt(n) {
  n = Math.max(0, Math.round(n));
  if (n < 1000) return String(n);
  const k = (n / 1000).toFixed(n < 10000 ? 1 : 0).replace(/\.0$/, '');
  return (S && S.lang === 'en' ? k + 'k' : k.replace('.', ',') + ' тыс.');
}
/** Размер запроса: api — сообщения, как они уйдут по API (последнее это новый вопрос), sys — служебная инструкция. */
function aiReqSize(api, sys) {
  const list = api || [], last = list.length ? list[list.length - 1] : null;
  const ctx = last ? aiTokEst(last.content) : 0, hist = list.slice(0, -1).reduce((s, m) => s + aiTokEst(m.content), 0), ins = aiTokEst(sys);
  const tokens = ctx + hist + ins;
  return { tokens, ctx, hist, ins, level: aiTokLevel(tokens) };
}
/** Строка под «Что уйдёт помощнику»: сколько всего и что делать, если много. */
function aiSizeText(z) {
  let s = t('aic.size', aiTokFmt(z.tokens), aiTokFmt(z.ctx), aiTokFmt(z.hist), aiTokFmt(z.ins));
  if (z.level === 'huge') s += ' ' + t('aic.size.huge');
  else if (z.level === 'big') s += ' ' + t('aic.size.big');
  else if (z.hist >= 1500 && z.hist > z.tokens / 2) s += ' ' + t('aic.size.hist');
  return s;
}
/** Итог по ИИ-исполнителю: что отправлено и получено за поручение (у старых сохранённых запусков токенов нет, берётся из знаков). */
function axuTokText(run) {
  const s = run && run.stats; if (!s || !(s.rounds > 0)) return '';
  const tin = s.tin != null ? s.tin : Math.round((s.sent || 0) / 2.8), tout = s.tout != null ? s.tout : Math.round((s.got || 0) / 2.8);
  return t('axu.tok', aiTokFmt(tin), aiTokFmt(tout));
}
