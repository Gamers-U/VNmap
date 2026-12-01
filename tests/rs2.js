'use strict';
/* «Вернуть проект из резервной копии после сбоя» (1.7.48): окно «Непрочитанный проект» показывает копии программы и открывает их.
   Запуск: python3 build.py && node tests/rs2.js */
const fs = require('fs');
const { launch, ok, done } = require('./lib');

// общая подготовка: здоровый запуск, резервная копия, потом сохранённый текст портится и страница перезагружается
async function seed(page, breakBody) {
  // Перезагрузка в тестовом Chromium иногда сбрасывает хранилище целиком (бывает и на прежних версиях): тогда подготовку повторяем
  for (let k = 0; k < 6; k++) {
    const info = await page.evaluate(async () => {
      P.name = 'Моя новелла'; commit(true); saveNow();
      const m = await snTake('manual', 'Перед поломкой'); const all = await snList(null);
      return { uid: P.uid, nodes: P.nodes.length, taken: !!m, listed: (all || []).length };
    });
    await page.evaluate(breakBody);
    await page.reload();
    await page.waitForFunction(() => typeof P !== 'undefined' && P && P.nodes, null, { timeout: 15000 });
    try { await page.waitForSelector('.toast.act', { timeout: 4000 }); return info; } catch (e) { /* хранилище сбросилось: ещё раз */ }
  }
  throw new Error('seed: хранилище сбрасывается при каждой перезагрузке');
}

(async () => {
  console.log('— копия есть: сообщение, окно, открытие');
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    const info = await seed(page, () => { UI.holdSave = true; localStorage.setItem(LS_P, '{"nodes":[{"id":"n1","title":"Пролог'); });
    ok(info.taken && info.listed >= 1, 'копия в браузере сделана (подготовка)', info);
    const s = await ev(() => ({ toast: document.querySelector('.toast.act').textContent, uid: P.uid, copy: localStorage.getItem(LS_BAD) != null }));
    ok(s.uid !== info.uid && s.copy, 'после перезапуска открыт другой (демо) проект, копия непрочитанного лежит', s);
    ok(/нашлась резервная копия проекта от .*: её можно открыть\./.test(s.toast) && /Показать$/.test(s.toast), 'сообщение говорит про резервную копию, кнопка «Показать»', s.toast);
    await page.click('.toast.act .tlink');
    await page.waitForSelector('#rs-snaps .rs-snap');
    const w = await ev(() => ({ rows: [...document.querySelectorAll('.rs-snap')].map(r => r.textContent), dis: document.querySelector('.rs-snap [data-open]').disabled, lead: document.querySelector('#rs-snaps .hint').textContent }));
    ok(w.rows.length >= 1 && /Моя новелла · блоков: \d+ · слов: \d+/.test(w.rows[0]), 'в окне строка копии: дата, название, блоки, слова', w.rows);
    ok(w.dis === false && /заменит|Открыв копию, вы замените/.test(w.lead), 'кнопка «Открыть копию» доступна, подсказка про замену', w);
    await page.click('.rs-snap [data-open]');
    await page.waitForSelector('.dlg-actions .primary'); await page.click('.dlg-actions .primary');
    await page.waitForTimeout(600);
    const r = await ev(() => ({ uid: P.uid, name: P.name, n: P.nodes.length, saved: (() => { try { return JSON.parse(localStorage.getItem(LS_P)).uid; } catch (e) { return null; } })(), copy: localStorage.getItem(LS_BAD) != null, modal: !!document.querySelector('.rsc-m'), toast: (document.querySelector('.toast') || {}).textContent || '', state: UI.saveState }));
    ok(r.uid === info.uid && r.name === 'Моя новелла' && r.n === info.nodes, 'открыт тот самый проект из копии (тот же код и число блоков)', r);
    ok(r.saved === info.uid && r.state === 'saved', 'он записан в браузер как основной', r);
    ok(r.copy && !r.modal, 'копия непрочитанного проекта осталась, окно закрылось', r);
    ok(/Копия открыта/.test(r.toast), 'сообщение «Копия открыта»', r.toast);
    done_(errors); await close();
  }

  console.log('— места нет: открывать копию нельзя, пока не скачана копия непрочитанного');
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    const info = await seed(page, () => {
      UI.holdSave = true; localStorage.setItem(LS_P, '{"nodes":[' + 'я'.repeat(1300000));
      let tot = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); tot += k.length + localStorage.getItem(k).length; }
      localStorage.setItem('zz.junk', 'j'.repeat(5242880 - tot - 'zz.junk'.length - 4000));
    });
    const s = await ev(() => ({ hold: !!UI.holdSave, toast: document.querySelector('.toast.act').textContent }));
    ok(s.hold && /места для его копии нет/.test(s.toast) && /нашлась резервная копия/.test(s.toast), 'запись приостановлена, а сообщение всё равно говорит про резервную копию', s.toast);
    await page.click('.toast.act .tlink'); await page.waitForSelector('#rs-snaps .rs-snap');
    ok(await ev(() => document.querySelector('.rs-snap [data-open]').disabled === true), 'кнопка «Открыть копию» выключена');
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click('#rs-dl')]);
    const body = fs.readFileSync(await dl.path(), 'utf8');
    ok(body.length === 1300000 + '{"nodes":['.length, 'скачан исходный текст целиком', body.length);
    await page.waitForTimeout(700);
    ok(await ev(() => !UI.holdSave && document.querySelector('.rs-snap [data-open]') && document.querySelector('.rs-snap [data-open]').disabled === false), 'после скачивания запись включена, кнопка доступна');
    await ev(() => localStorage.removeItem('zz.junk'));
    await page.click('.rs-snap [data-open]'); await page.waitForSelector('.dlg-actions .primary'); await page.click('.dlg-actions .primary');
    await page.waitForTimeout(600);
    const r = await ev(() => ({ uid: P.uid, name: P.name, saved: (() => { try { return JSON.parse(localStorage.getItem(LS_P)).uid; } catch (e) { return null; } })() }));
    ok(r.uid === info.uid && r.saved === info.uid, 'копия открыта и записана как основной проект', r);
    done_(errors); await close();
  }

  console.log('— копий нет, английский, справка');
  {
    const { page, errors, close } = await launch({ init: { content: `(function(){ try { if (sessionStorage.getItem('rs2')) return; sessionStorage.setItem('rs2', '1'); localStorage.setItem('vnmap.project.v1', '{broken'); } catch (e) {} })();` } });
    const ev = (f, a) => page.evaluate(f, a);
    await page.waitForSelector('.toast.act', { timeout: 8000 });
    const s = await ev(() => ({ toast: document.querySelector('.toast.act').textContent }));
    ok(!/нашлась резервная копия/.test(s.toast) && /Скачать копию$/.test(s.toast), 'копий нет: сообщение прежнее, кнопка «Скачать копию»', s.toast);
    await ev(() => { document.querySelectorAll('.toast').forEach(x => x.remove()); openRescue(); });
    await page.waitForSelector('#rs-snap-none');
    ok(/не найдено/.test(await ev(() => document.getElementById('rs-snap-none').textContent)), 'в окне написано, что копий не найдено');
    const en = await ev(() => { setLang('en'); return [t('rsc.snap.h'), t('rsc.snap.lead'), t('rsc.snap.row', 'today', 'X', 3, 40), t('rsc.snap.open'), t('rsc.snap.q'), t('rsc.snap.t', 'today'), t('rsc.snap.done'), t('rsc.snap.has', 'today'), t('rsc.snap.wait'), t('rsc.snap.none'), t('rsc.show')].join(' | '); });
    ok(!/[А-Яа-я]/.test(en), 'английские тексты без русских слов', en);
    const hp = await ev(() => ({ ru: HELP.ru.some(g => g.items.some(x => /\(1\.7\.48\)/.test(x) && /Страховка при запуске/.test(x))), en: HELP.en.some(g => g.items.some(x => /\(1\.7\.48\)/.test(x) && /Startup safety net/.test(x))), cl: CHANGELOG.some(e => e.v === '1.7.48' && e.add.some(x => /резервной копи/.test(x[0]))) }));
    ok(hp.ru && hp.en && hp.cl, 'справка по-русски и по-английски, запись в «Что нового»', hp);
    done_(errors); await close();
  }
  done([]);
})().catch(e => { console.error('Сбой проверки:', e); process.exit(1); });

function done_(errors) { const bad = (errors || []).filter(e => !/favicon|net::ERR|Failed to load resource|ResizeObserver/.test(e)); ok(!bad.length, 'в консоли нет ошибок', bad.slice(0, 3)); }
