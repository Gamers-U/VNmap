'use strict';
/* Одна отметка сборки на весь выпуск (1.7.40). Запуск: node tests/upd3.js (сборку страницы запускает сам, во временной копии).
   Раньше у каждого задания GitHub (страница, Windows, Linux, macOS) была своя отметка по часам, и у одной версии они расходились.
   Теперь план выпуска задаёт её один раз (VNMAP_BUILD_ID), а build.py и проверка пакета принимают именно её. */
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, name, extra) => { if (c) { pass++; console.log('  ok  ', name); } else { fail++; console.log('  FAIL', name, extra !== undefined ? '→ ' + JSON.stringify(extra) : ''); } };
const STAMP = /<meta\s+name="vnmap-build"[^>]*?content="([^"]*)"/i;
const stampOfText = t => { const m = STAMP.exec(t.slice(0, 4096)); return m ? m[1] : ''; };

/* ---------- временная копия репозитория (без .git, dist, node_modules): сборка не трогает рабочие файлы ---------- */
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'vnmap-bld-'));
const COPY = path.join(TMP, 'repo');
fs.cpSync(ROOT, COPY, { recursive: true, filter: s => !/[\\/](\.git|dist|node_modules|release|release-portable|\.cache)([\\/]|$)/.test(path.relative(ROOT, s)) });
const build = env => cp.spawnSync('python3', ['-I', 'build.py'], { cwd: COPY, env: Object.assign({}, process.env, { PYTHONUTF8: '1', VNMAP_BUILD_ID: '' }, env), encoding: 'utf8' });

console.log('— сборка с отметкой от плана выпуска');
const ID = '20270102.0304';
let r = build({ VNMAP_BUILD_ID: ID });
ok(r.status === 0, 'build.py с VNMAP_BUILD_ID собирается', (r.stderr || '').slice(-300));
const rd = f => fs.readFileSync(path.join(COPY, f), 'utf8');
ok(stampOfText(rd('dist/vnmap.html')) === ID, 'отметка в vnmap.html', stampOfText(rd('dist/vnmap.html')));
ok(stampOfText(rd('desktop/app/index.html')) === ID, 'отметка страницы внутри установщика (desktop/app/index.html)', stampOfText(rd('desktop/app/index.html')));
const { readZip, parseStamp } = require(path.join(ROOT, 'desktop', 'updater.js'));
const zipName = fs.readdirSync(path.join(COPY, 'dist')).filter(f => /^vnmap-update-.*\.zip$/.test(f));
ok(zipName.length === 1 && zipName[0] === 'vnmap-update-' + ID + '.zip', 'в имени архива обновления та же отметка', zipName);
const z = readZip(fs.readFileSync(path.join(COPY, 'dist', zipName[0])));
const zf = n => { const e = z.find(x => x.name === n); return e ? e.data.toString('utf8') : ''; };
const zi = zf('index.html');
const zm = zf('update.json') ? JSON.parse(zf('update.json')) : {};
ok(stampOfText(zi) === ID && zm.build === ID, 'в архиве обновления: страница и update.json с той же отметкой', [stampOfText(zi), zm.build]);
ok(rd('desktop/app/index.html') === zi, 'страница в установщике и страница в архиве одинаковы до байта (одна отметка и одна сборка)');
const ps = parseStamp(zi);
ok(ps && ps.build === ID && /^\d+\.\d+\.\d+$/.test(ps.version || ''), 'программа разбирает отметку: сборка и номер версии', ps);
const js = rd('dist/bundle.js');
ok(js.includes(JSON.stringify(ID)), 'страница знает свою сборку (APP_BUILD)');

console.log('— сборка без отметки (на своём компьютере): по часам');
const t0 = Date.now();
r = build({});
const got = stampOfText(rd('dist/vnmap.html'));
const m = /^(\d{4})(\d{2})(\d{2})\.(\d{2})(\d{2})$/.exec(got);
const dt = m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : 0;
ok(r.status === 0 && !!m && Math.abs(dt - t0) < 5 * 60e3, 'без VNMAP_BUILD_ID отметка берётся по часам (UTC)', got);

console.log('— неверная отметка не принимается');
for (const bad of ['abc', '20270102.03', '2027-01-02.0304', '20270102.030400', '20270102 0304']) {
  r = build({ VNMAP_BUILD_ID: bad });
  ok(r.status !== 0 && /VNMAP_BUILD_ID/.test(r.stderr || ''), 'сборка с отметкой «' + bad + '» останавливается с понятной ошибкой', [r.status, (r.stderr || '').slice(0, 120)]);
}
r = build({ VNMAP_BUILD_ID: '  ' + ID + '  ' });
ok(r.status === 0 && stampOfText(rd('dist/vnmap.html')) === ID, 'пробелы вокруг отметки отбрасываются');

console.log('— проверка пакета (checkpkg) знает ожидаемую отметку');
const ck = require(path.join(ROOT, 'desktop', 'tools', 'checkpkg.js'));
const pad4 = n => (n + 3) & ~3;
/** Минимальный app.asar: тот же формат, что у electron-builder (проверяем на настоящем asar при выпуске, здесь на своём). */
function writeAsar(file, files) {
  const tree = { files: {} }; let off = 0; const parts = [];
  for (const [name, buf] of Object.entries(files)) {
    let node = tree; const segs = name.split('/');
    for (const s of segs.slice(0, -1)) node = node.files[s] = node.files[s] || { files: {} };
    node.files[segs[segs.length - 1]] = { size: buf.length, offset: String(off) };
    parts.push(buf); off += buf.length;
  }
  const json = Buffer.from(JSON.stringify(tree), 'utf8'), n = json.length;
  const head = Buffer.alloc(16 + pad4(n));
  head.writeUInt32LE(4, 0); head.writeUInt32LE(8 + pad4(n), 4); head.writeUInt32LE(4 + pad4(n), 8); head.writeUInt32LE(n, 12); json.copy(head, 16);
  fs.writeFileSync(file, Buffer.concat([head, ...parts]));
}
const mkRel = (name, pageText, drop) => {
  const rel = path.join(TMP, name), res = path.join(rel, 'linux-unpacked', 'resources');
  fs.mkdirSync(res, { recursive: true });
  const files = {};
  for (const f of ck.needed()) files[f] = Buffer.from(f === 'app/index.html' ? pageText : 'x');
  if (drop) delete files[drop];
  writeAsar(path.join(res, 'app.asar'), files);
  return rel;
};
const page = id => '<!doctype html><meta charset="utf-8">\n<meta name="vnmap-build" content="' + id + '" data-version="1.7.40" data-needs="1">\n<title>x</title>' + 'я'.repeat(50);
const a = ck.readAsarFile(path.join(mkRel('r0', page(ID)), 'linux-unpacked', 'resources', 'app.asar'), 'app/index.html');
ok(a && ck.stampOf(a) === ID, 'readAsarFile читает файл из asar, stampOf достаёт отметку', a && ck.stampOf(a));
ok(ck.readAsarFile(path.join(TMP, 'r0', 'linux-unpacked', 'resources', 'app.asar'), 'нет/такого.js') === null, 'нет такого файла: null');
let c = ck.check(mkRel('r1', page(ID)), ID);
ok(c.ok && c.text.includes(ID), 'отметка страницы совпала с ожидаемой: пакет принят', c.text);
c = ck.check(mkRel('r2', page('20270102.0305')), ID);
ok(!c.ok && /отметка сборки страницы/.test(c.text) && c.text.includes('20270102.0305') && c.text.includes(ID), 'отметка не совпала: пакет отклонён, видно обе отметки', c.text);
c = ck.check(mkRel('r3', '<html>без отметки</html>'), ID);
ok(!c.ok && /отметка сборки страницы «»/.test(c.text), 'в странице нет отметки: пакет отклонён', c.text);
c = ck.check(mkRel('r4', page('20270102.0305')));
ok(c.ok, 'ожидаемой отметки нет (сборка на своём компьютере): проверяется только полнота', c.text);
c = ck.check(mkRel('r5', page(ID), 'package.json'), ID);
ok(!c.ok && /не хватает package\.json/.test(c.text), 'не хватает файла оболочки: пакет отклонён', c.text);

console.log('— файл выпуска GitHub');
const wf = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'release.yml'), 'utf8');
const py = cp.spawnSync('python3', ['-I', '-c', `
import sys, json, yaml
d = yaml.safe_load(open(sys.argv[1], encoding='utf-8'))
J = d['jobs']
def steps(j): return J[j].get('steps', [])
out = {}
out['planOut'] = J['plan']['outputs'].get('buildid', '')
out['planGen'] = any('date -u +%Y%m%d.%H%M' in (s.get('run') or '') and 'buildid=' in (s.get('run') or '') for s in steps('plan'))
EXP = '\${{ needs.plan.outputs.buildid }}'
def has_env(j, needle):
    return [ (s.get('env') or {}).get('VNMAP_BUILD_ID') == EXP for s in steps(j) if needle in (s.get('run') or '') ]
out['page'] = has_env('page', 'python build.py')
out['shell'] = has_env('shell', 'python build.py')
out['check'] = has_env('shell', 'checkpkg')
out['needs'] = [J[j].get('needs') for j in ('page', 'shell')]
bad = []
for j in J:
    for s in steps(j):
        if 'build.py' in (s.get('run') or '') and (s.get('env') or {}).get('VNMAP_BUILD_ID') != EXP: bad.append(j + ': ' + (s.get('name') or ''))
out['bad'] = bad
print(json.dumps(out))
`, path.join(ROOT, '.github', 'workflows', 'release.yml')], { encoding: 'utf8' });
let w = {}; try { w = JSON.parse(py.stdout); } catch (e) { /* ниже будет видно */ }
ok(py.status === 0 && w.planOut === '${{ steps.v.outputs.buildid }}', 'план выпуска отдаёт отметку (buildid)', [py.status, (py.stderr || '').slice(-200), w.planOut]);
ok(w.planGen === true, 'план создаёт отметку один раз: date -u +%Y%m%d.%H%M');
ok(JSON.stringify(w.page) === '[true]' && JSON.stringify(w.shell) === '[true]', 'задания «страница» и «оболочка» собирают с отметкой плана', [w.page, w.shell]);
ok(JSON.stringify(w.check) === '[true]', 'проверка пакета тоже получает отметку плана', w.check);
ok(Array.isArray(w.bad) && w.bad.length === 0, 'нет ни одного шага выпуска, где build.py идёт без отметки плана', w.bad);
ok(JSON.stringify(w.needs) === '["plan","plan"]' || JSON.stringify(w.needs) === '[["plan"],["plan"]]' || w.needs.every(n => n === 'plan' || (Array.isArray(n) && n.includes('plan'))), 'оба задания ждут план', w.needs);
const pages = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'pages.yml'), 'utf8');
ok(/build\.py/.test(pages) && !/VNMAP_BUILD_ID/.test(pages), 'веб-версия (GitHub Pages) отметку обновления не использует и собирается как раньше');

fs.rmSync(TMP, { recursive: true, force: true });
console.log('\n' + pass + ' прошло, ' + fail + ' не прошло');
process.exit(fail ? 1 : 0);
