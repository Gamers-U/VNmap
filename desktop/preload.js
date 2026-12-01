'use strict';
/* Мост между страницей и оболочкой. Страница получает только этот набор функций; путей для записи она не задаёт:
   пути возвращают системные диалоги, а запись в привязанный файл main.js делает сам. */
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const call = (ch, ...a) => ipcRenderer.invoke(ch, ...a);
const listeners = { cmd: new Set(), open: new Set(), rp: new Set(), su: new Set(), ai: new Set(), win: new Set(), sat: new Set() };
ipcRenderer.on('desk:cmd', (e, cmd, arg) => listeners.cmd.forEach(fn => { try { fn(cmd, arg); } catch (x) { console.error(x); } }));
ipcRenderer.on('desk:open', (e, file) => listeners.open.forEach(fn => { try { fn(file); } catch (x) { console.error(x); } }));
ipcRenderer.on('rp:evt', (e, ev) => listeners.rp.forEach(fn => { try { fn(ev); } catch (x) { console.error(x); } }));
ipcRenderer.on('desk:winState', (e, st) => listeners.win.forEach(fn => { try { fn(st); } catch (x) { console.error(x); } }));
ipcRenderer.on('desk:sat:msg', (e, m) => listeners.sat.forEach(fn => { try { fn(m); } catch (x) { console.error(x); } }));
ipcRenderer.on('ai:evt', (e, ev) => listeners.ai.forEach(fn => { try { fn(ev); } catch (x) { console.error(x); } }));
ipcRenderer.on('su:evt', (e, ev) => listeners.su.forEach(fn => { try { fn(ev); } catch (x) { console.error(x); } }));
const sub = (set, fn) => { set.add(fn); return () => set.delete(fn); };

contextBridge.exposeInMainWorld('vnDesktop', {
  isDesktop: true,
  platform: process.platform,
  frameless: process.argv.includes('--vn-frameless=1'),
  win: {
    info: () => call('desk:winInfo'),
    action: a => ipcRenderer.send('desk:win', String(a)),
    chrome: c => ipcRenderer.send('desk:chrome', { color: String((c && c.color) || ''), symbolColor: String((c && c.symbolColor) || '') }),
    onState: fn => sub(listeners.win, fn),
  },
  sat: {                       // отдельные окна: имя своего окна, открыть инструмент в новом окне, обмен сообщениями с другими окнами
    me: () => call('desk:sat:me'),
    open: (tool, init) => call('desk:sat:open', String(tool || ''), init || null),
    send: msg => ipcRenderer.send('desk:sat:msg', msg),
    focusMain: () => ipcRenderer.send('desk:sat:focusMain'),
    closeAll: () => call('desk:sat:closeAll'),         // закрыть вынесенные окна и дождаться (перед обновлением страницы)
    onMsg: fn => sub(listeners.sat, fn),
    tool: ((process.argv.find(a => a.startsWith('--vn-sat=')) || '').slice(9)) || '',
    tools: ['texted', 'code', 'ide', 'player', 'node'],      // какие инструменты оболочка умеет выносить (страница по этому списку решает, показывать ли кнопку)
  },
  ready: () => call('desk:ready'),
  setLang: l => call('desk:setLang', l),
  setState: st => call('desk:setState', st),
  saveFile: (name, data) => call('desk:saveFile', name, data),
  saveProject: (name, data, saveAs) => call('desk:saveProject', name, data, !!saveAs),
  bind: p => call('desk:bind', p),
  unbind: () => call('desk:unbind'),
  stat: () => call('desk:stat'),
  openDialog: () => call('desk:openDialog'),
  readPath: p => call('desk:readPath', p),
  writeBuild: entries => call('desk:writeBuild', entries),
  showInFolder: p => call('desk:showInFolder', p),
  openExternal: u => call('desk:openExternal', u),
  closeNow: () => ipcRenderer.send('desk:closeNow'),
  recent: () => call('desk:recent'),
  recentForget: p => call('desk:recentForget', p),
  recentClear: () => call('desk:recentClear'),
  update: {
    info: () => call('upd:info'),
    pickFile: () => call('upd:pickFile'),
    fromUrl: (url, sha) => call('upd:fromUrl', url, sha || ''),
    apply: token => call('upd:apply', token),
    reset: () => call('upd:reset'),
    rollback: () => call('upd:rollback'),               // вернуться на прошлое рабочее обновление (1.7.41)
  },
  pathForFile: f => { try { return webUtils.getPathForFile(f) || ''; } catch (e) { return ''; } },
  gd: {
    status: () => call('gd:status'),
    getConfig: () => call('gd:getConfig'),
    setConfig: c => call('gd:setConfig', c),
    signIn: () => call('gd:signIn'),
    cancelSignIn: () => call('gd:cancelSignIn'),
    signOut: () => call('gd:signOut'),
    about: () => call('gd:about'),
    find: f => call('gd:find', f),
    folder: (name, parentId, props) => call('gd:folder', name, parentId, props),
    update: (id, patch) => call('gd:update', id, patch),
    get: id => call('gd:get', id),
    trash: id => call('gd:trash', id),
    upload: o => call('gd:upload', o),
    download: id => call('gd:download', id),
  },
  gh: {
    status: () => call('gh:status'),
    setToken: tok => call('gh:setToken', tok),
    clearToken: () => call('gh:clearToken'),
    request: o => call('gh:request', o),
    loginStart: scope => call('gh:loginStart', scope),
    loginStatus: () => call('gh:loginStatus'),
    loginCancel: () => call('gh:loginCancel'),
  },
  notify: {
    status: () => call('nt:status'),
    setTelegram: o => call('nt:setTelegram', o),
    setDiscord: o => call('nt:setDiscord', o),
    clear: which => call('nt:clear', which),
    find: () => call('nt:find'),
    send: (text, only) => call('nt:send', text, only),
    mine: memberId => call('nt:mine', memberId),
    farewell: f => call('nt:farewell', f),
  },
  ai: {                        // ИИ-помощник: ключи и сеть живут в оболочке, страница получает только ответ
    status: () => call('ai:status'),
    setKey: (id, key) => call('ai:setKey', id, key),
    clearKey: id => call('ai:clearKey', id),
    setBase: (id, url) => call('ai:setBase', id, url),
    request: o => call('ai:request', o),
    abort: id => call('ai:abort', id),
    onEvent: fn => sub(listeners.ai, fn),
  },
  hw: { info: () => call('hw:info') },                                  // железо компьютера для подбора локальной модели (с 1.7.19)
  ol: {                                                                 // Ollama: что запущено, какие модели скачаны, скачать модель
    status: () => call('ol:status'),
    pullStart: model => call('ol:pullStart', model),
    pullStatus: () => call('ol:pullStatus'),
    pullCancel: () => call('ol:pullCancel'),
  },
  snap: {
    info: () => call('sn:info'),
    save: o => call('sn:save', o),
    read: file => call('sn:read', file),
    remove: file => call('sn:remove', file),
  },
  shellUpdate: {
    check: () => call('su:check'),
    download: () => call('su:download'),
    apply: () => call('su:apply'),
    onProgress: fn => sub(listeners.su, fn),
  },
  renpy: {
    status: key => call('rp:status', key),
    pickSdk: () => call('rp:pickSdk'),
    clearSdk: () => call('rp:clearSdk'),
    pickProject: key => call('rp:pickProject', key),
    clearProject: key => call('rp:clearProject', key),
    write: (key, entries) => call('rp:write', key, entries),
    start: (key, kind, opts) => call('rp:start', key, kind, opts || {}),
    stop: id => call('rp:stop', id),
    onEvent: fn => sub(listeners.rp, fn),
  },
  pf: {                        // файлы внутри папки проекта Ren'Py (окно «Редактор кода»)
    info: key => call('pf:info', key),
    list: (key, rel) => call('pf:list', key, rel),
    files: key => call('pf:files', key),
    read: (key, rel) => call('pf:read', key, rel),
    write: (key, rel, o) => call('pf:write', key, rel, o),
    create: (key, rel, kind) => call('pf:create', key, rel, kind),
    rename: (key, from, to) => call('pf:rename', key, from, to),
    remove: (key, rel) => call('pf:remove', key, rel),
    stat: (key, rels) => call('pf:stat', key, rels),
    reveal: (key, rel) => call('pf:reveal', key, rel),
  },
  onCommand: fn => sub(listeners.cmd, fn),
  onOpenFile: fn => sub(listeners.open, fn),
});
