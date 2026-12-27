// 在主检出目录运行 node --test scripts/prototype.test.cjs，离线验证界面渲染与交互状态。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.resolve(__dirname, '..');
const INDEX = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const scripts = [...INDEX.matchAll(/<script\s+src="([^"]+)"/g)].map((m) => m[1]);

function boot() {
  const nodes = new Map(), events = new Map(), timers = new Map(), storage = new Map();
  let sequence = 0;
  const tokenList = () => ({ add() {}, remove() {}, toggle() {}, contains() { return false; } });
  function element(id = '') {
    let html = '';
    const el = {
      id, dataset: {}, style: { setProperty() {} }, classList: tokenList(), children: [],
      scrollTop: 0, offsetWidth: 1200, offsetHeight: 760, clientWidth: 1440, clientHeight: 900,
      isConnected: true, textContent: '',
      get innerHTML() { return html; },
      set innerHTML(value) {
        html = String(value);
        if (id === 'fit') {
          ['page','nav','psess','tb-acts','session-slot','overlay-slot','toast'].forEach((key) => nodes.delete(key));
          for (const match of html.matchAll(/\bid="([^"]+)"/g)) nodes.set(match[1], element(match[1]));
          nodes.set('screen', element('screen'));
        }
      },
      get outerHTML() { return html; }, set outerHTML(value) { html = String(value); },
      get firstElementChild() { return html ? element() : null; },
      // 只模拟键盘页签测试需要的面板节点。
      querySelector(selector) { return selector === '.ps-kb-body' && /class="[^"]*\bps-kb-body\b/.test(html) ? element() : null; },
      querySelectorAll() { return []; },
      closest(selector) { return selector === '.screen' ? nodes.get('screen') : null; },
      getBoundingClientRect() { return { left: 0, top: 0, bottom: 40, right: 1200, width: 1200, height: 760 }; },
      matches() { return false; }, hasAttribute() { return false; }, removeAttribute() {},
      remove() { this.isConnected = false; }, addEventListener() {}, append() {}, appendChild() {}, prepend() {},
    };
    return el;
  }
  ['stage','fit','review','screen'].forEach((id) => nodes.set(id,element(id)));
  const document = {
    documentElement: element('html'), body: element('body'),
    getElementById: (id) => nodes.get(id) || null,
    querySelector: (selector) => selector.startsWith('#') && !selector.includes(' ') ? nodes.get(selector.slice(1)) || null : selector === '.screen' || selector === '#fit .screen' ? nodes.get('screen') : null,
    querySelectorAll: () => [], createElement: () => element(),
    addEventListener: (name, callback) => { if (!events.has(name)) events.set(name,[]); events.get(name).push(callback); },
  };
  const window = { addEventListener() {} };
  const context = vm.createContext({
    window, document, console, URL, TextEncoder, TextDecoder, Blob,
    location: { hash: '' }, navigator: {},
    localStorage: { getItem: (key) => storage.get(key) ?? null, setItem: (key,value) => storage.set(key,String(value)) },
    setTimeout: (callback) => { const id=++sequence; timers.set(id,callback); return id; },
    clearTimeout: (id) => timers.delete(id), setInterval: () => ++sequence, clearInterval() {},
    requestAnimationFrame: () => 0, matchMedia: () => ({ matches: true }),
    getComputedStyle: () => ({ getPropertyValue: () => '', overflowY: 'auto', borderTopLeftRadius: '0px' }),
    MutationObserver: class { observe() {} takeRecords() { return []; } },
    fetch() { throw new Error('Network is forbidden in this offline prototype test'); },
  });
  // 浏览器中的普通脚本共享同一个全局 window 对象。
  context.window = context;
  context.addEventListener = window.addEventListener;
  for (const script of scripts) vm.runInContext(fs.readFileSync(path.join(ROOT,script),'utf8'),context,{filename:script});
  const MF = context.MF;
  return {
    MF, S: MF.state, nodes, storage,
    action(name,dataset={}) { assert.equal(typeof MF.actions[name],'function',`missing action ${name}`); MF.actions[name]({dataset}); },
    flush() { let count=0; while(timers.size) { if(++count>80) throw new Error('Unexpected timer loop'); const [id,callback]=timers.entries().next().value; timers.delete(id); callback(); } },
    html() { return [...nodes].filter(([id])=>['fit','page','nav','overlay-slot','session-slot','psess','review'].includes(id)).map(([,el])=>el.innerHTML).join('\n'); },
    emit(name,target) { for(const callback of events.get(name)||[]) callback({target}); },
  };
}
function markupIsWired(MF, html) {
  assert.equal(typeof html,'string');
  assert.doesNotMatch(html, /\b(?:undefined|null)\s+(?:ms|fps|Mbps)|\[object Object\]/);
  for (const match of html.matchAll(/<[^>]*\sdata-act="([^"]+)"[^>]*>/g)) {
    if (/\sdisabled(?:\s|>|=)/.test(match[0])) continue;
    assert.equal(typeof MF.actions[match[1]],'function',`unregistered enabled action ${match[1]}`);
  }
  for (const match of html.matchAll(/\s(?:src|href)="([^"#]+)"/g)) {
    const asset=match[1]; if (/^(?:https?:|data:|blob:)/.test(asset)) continue;
    assert.ok(fs.existsSync(path.resolve(ROOT,asset)),`missing asset ${asset}`);
  }
}
function previewSession(env, device='phone', scenario='current') {
  env.action('rv-device',{key:device});
  const target=env.MF.DEVICES.find((d)=>d.id==='d1');
  const line=env.MF.lines().find((l)=>l.ok && target.via.includes(l.srcKey));
  env.MF.openSession({name:target.name,deviceId:target.id,path:env.MF.pathOf(line),lineId:line.id,relay:false},{streamScenario:scenario});
}

test('all entry resources exist and the copied logo path and file size match', () => {
  const env=boot();
  for(const match of INDEX.matchAll(/(?:src|href)="([^"]+)"/g)) assert.ok(fs.existsSync(path.join(ROOT,match[1])),match[1]);
  assert.equal(env.MF.IMG.logo,'assets/oreach-logo.png');
  const png=fs.readFileSync(path.join(ROOT,env.MF.IMG.logo));
  assert.equal(png.length,12659);
  assert.equal(png.toString('ascii',1,4),'PNG');
  assert.match(env.MF.desk.titlebar(),/<img[^>]+src="assets\/oreach-logo\.png"/);
  assert.doesNotMatch(env.nodes.get('review').innerHTML,/当前软件原型|已同步实际|同步范围|构建版本/);
});

test('评审面板可离线打开下载页、两版安装器和图标预览', () => {
  const review = boot().nodes.get('review').innerHTML;
  const pages = ['installer/download.html', 'installer/index.html', 'installer/wizard.html', 'icons/index.html'];
  for (const page of pages) {
    assert.ok(review.includes(`href="${page}"`), `评审面板缺少 ${page}`);
    const file = path.join(ROOT, page);
    const html = fs.readFileSync(file, 'utf8');
    for (const [, ref] of html.matchAll(/\b(?:src|href)="([^"#]+)"/g)) {
      assert.doesNotMatch(ref, /^(?:[a-z]+:|\/)/i);
      assert.ok(fs.existsSync(path.join(path.dirname(file), ref)), `${page} 缺少 ${ref}`);
    }
  }
});

test('all page/preset/theme combinations render with registered actions and local assets', () => {
  const e=boot();
  for(const device of ['phone','desktop']) for(const theme of ['dark','light']) for(const preset of e.MF.PRESETS) {
    e.S.device=device; e.S.theme=theme; e.S.auth=e.MF.seed(preset.key); e.S.detail=null; e.S.dview='all'; e.S.modals=[];
    for(const page of ['devices','assist','servers','me']) markupIsWired(e.MF,e.MF.pages[page]());
    for(const page of ['all','assist','favorites','servers','settings']) {
      if(page==='servers') markupIsWired(e.MF,e.MF.pages.servers()); else markupIsWired(e.MF,e.MF.desk.pages[page]());
    }
    for(const tab of ['general','route','safe','about']) { e.S.stab=tab; markupIsWired(e.MF,e.MF.desk.pages.settings()); }
    for(const d of e.MF.visibleDevices()) { e.S.detail=d.id; markupIsWired(e.MF,e.MF.pages.deviceDetail()); markupIsWired(e.MF,e.MF.desk.devicePage(d)); }
  }
});

test('every review shortcut executes in both form factors without missing renderers', () => {
  for(const device of ['phone','desktop']) for(const [key] of boot().MF.REVIEW_SCENES) {
    const e=boot(); e.S.device=device; e.MF.openReviewScene(key); e.flush(); markupIsWired(e.MF,e.html());
    if (key === 'local' && device === 'desktop') assert.match(e.html(), /本机连接/);
    if (key === 'local' && device === 'phone') {
      assert.equal(e.MF.top(), null);
      assert.doesNotMatch(e.nodes.get('review').innerHTML, /本机详情/);
      const card = e.MF.pages.devices().match(/<div class="dev-card[^>]*data-id="local-device"[^>]*>/);
      assert.ok(card);
      assert.doesNotMatch(card[0], /data-act|tabindex|role="button"/);
    }
    if (key === 'device') {
      assert.doesNotMatch(e.html(), /连接前画质设置|这是下次连接的偏好/);
      assert.match(e.nodes.get('page').innerHTML, /data-act="stream-settings"/);
      e.action('stream-settings', {id: e.S.detail});
      const dialog = e.nodes.get('overlay-slot').innerHTML;
      markupIsWired(e.MF, dialog);
      assert.match(dialog, /自定义码率/);
    }
    if(key==='failed') assert.match(e.html(),/连接失败/);
    if(key==='connecting') assert.match(e.html(),/正在连接/);
    if(key==='protection') assert.match(e.html(),/客户端保护已开启/);
  }
});

test('assistance verifies the code before selecting a connection route', () => {
  const e=boot(); const peer=e.MF.PARTNERS[0];
  assert.equal(e.MF.assistReady(), false);
  e.S.partnerId = peer.id;
  assert.equal(e.MF.assistReady(), true);
  for (const html of [e.MF.pages.assist(), e.MF.assistDesktopHtml()]) {
    assert.doesNotMatch(html, /partner-device-code|assist-sources|assist-tailnet-status|assist-profile|assist-route/);
    assert.match(html, /id="partner-id"/);
  }
  e.action('assist-start');
  assert.equal(e.MF.top().type, 'assist-code');
  e.MF.top().code = 'Wrong123';
  e.action('assist-confirm');
  assert.match(e.MF.top().err, /无效/);
  e.MF.top().code = peer.code;
  e.action('assist-confirm');
  assert.equal(e.MF.top().type, 'connect-route');
  assert.equal(e.S.session, null);
  assert.ok(!JSON.stringify(e.MF.top()).includes(peer.code));
  e.action('cr-pick', {id: 'srv-nas'});
  e.action('cr-go');
  assert.equal(e.MF.top().type, 'connect');
  e.flush();
  assert.ok(e.S.session);
  assert.match(e.MF.pages.assist(),/伙伴的设备 ID/);
  assert.equal(e.S.session.lineId, 'srv-nas');
  assert.equal(e.S.recent[0].profileId, peer.profileId);
  assert.equal(e.S.recent[0].path, 'chen-nas');
  assert.ok(e.S.recent.every((entry)=>!Object.hasOwn(entry,'code') && !Object.hasOwn(entry,'password')));
});

test('dual mode shares a temporary code and refresh preserves the custom code', () => {
  const e = boot();
  const host = e.S.host;
  e.action('assist-mode', {key: 'both'});
  assert.equal(e.MF.top().type, 'custom-code');
  e.MF.top().customCode = '12345678';
  e.action('save-code');
  assert.equal(host.mode, 'temporary');
  e.MF.top().customCode = 'Mixed123';
  e.action('save-code');
  assert.equal(host.mode, 'both');
  e.action('share-id');
  assert.equal(e.MF.top().text, `使用 网易UU远程 即可对我发起远程协助\n设备ID：${host.id}\n设备验证码：${host.code}`);
  e.MF.close();
  const old = host.code;
  e.action('refresh-code');
  assert.notEqual(host.code, old);
  e.action('assist-mode', {key: 'custom'});
  e.action('share-id');
  assert.match(e.MF.top().text, /设备验证码：Mixed123$/);
});

test('desktop only lists local device under all devices with an info button', () => {
  const e = boot();
  e.action('rv-device', {key: 'desktop'});
  e.MF.setView('device:local-device');
  assert.doesNotMatch(e.MF.desk.sidebar(), /CHEN-LAPTOP|device:local-device/);
  assert.notEqual(e.S.detail, 'local-device');
  const all = e.MF.desk.pages.all();
  assert.match(all, /CHEN-LAPTOP.*本机/s);
  assert.match(all, /data-act="dk-info" data-id="local-device"/);
  assert.doesNotMatch(all, /data-view="device:local-device"/);
});

test('favorite edits keep the partner ID fixed and the optional code out of saved data', () => {
  const e = boot();
  e.action('fav-new');
  Object.assign(e.MF.top(), {id: '715203846', name: '我的收藏', verification: 'GH67JK89'});
  e.action('fav-save');
  const entry = e.S.favorites.at(-1);
  assert.equal(entry.id, '715 203 846');
  assert.equal(entry.profileId, 'server:nas');
  assert.equal(e.MF.favoriteCode(entry), 'GH67JK89');
  assert.doesNotMatch(JSON.stringify(e.S.favorites), /GH67JK89/);
  assert.doesNotMatch(e.MF.favoriteRows(), /715 203 846|482 913 557/);
  e.action('fav-edit', {i: e.S.favorites.length - 1});
  assert.equal(e.MF.top().verification, 'GH67JK89');
  Object.assign(e.MF.top(), {id: '999999999', name: '新备注', verification: ''});
  e.action('fav-save');
  assert.equal(entry.id, '715 203 846');
  assert.equal(entry.name, '新备注');
  assert.equal(e.MF.favoriteCode(entry), '');
  e.action('fav-new');
  e.MF.top().id = '715 203 846';
  e.action('fav-save');
  assert.match(e.MF.top().err, /已收藏/);
});

test('owned devices cannot enter partner connections, favorites or history', () => {
  const e = boot();
  const initialCount = e.S.favorites.length;
  for (const id of [e.S.host.id, '214556803', '388 102 947', '507331218']) {
    e.action('fav-new');
    e.MF.top().id = id;
    e.action('fav-save');
    assert.match(e.MF.top().err, /名下/);
    e.MF.close();
    e.S.partnerId = e.MF.fmtId(id);
    e.action('assist-start');
    assert.match(e.S.assistError, /名下/);
    assert.equal(e.MF.top(), null);
  }
  const recentCount = e.S.recent.length;
  e.MF.addRecent({device: 'd1', name: 'CHENGMING'});
  assert.equal(e.S.recent.length, recentCount);
  e.S.recent.unshift({id: '214 556 803', name: '旧记录', profileId: 'official'});
  e.action('chip-fav', {i: 0});
  assert.equal(e.S.favorites.length, initialCount);
  assert.doesNotMatch(e.MF.assistDesktopHtml(), /旧记录/);
});

test('local device cannot initiate a self-control session', () => {
  const e=boot(); e.S.detail=e.MF.currentLocalDevice().id; e.action('dd-connect',{mode:'control'});
  assert.equal(e.S.session,null); assert.equal(e.MF.top(),null);
  assert.doesNotMatch(e.MF.pages.deviceDetail(),/data-act="dd-connect"/);
});

test('device rename and revoke update the source-specific rendered catalog', () => {
  const e=boot(); e.action('device-rename',{id:'d1'}); e.MF.top().name='<renamed & safe>'; e.action('device-rename-save');
  assert.equal(e.MF.deviceById('d1').name,'<renamed & safe>');
  assert.match(e.MF.pages.devices(),/&lt;renamed &amp; safe&gt;/);
  e.action('device-revoke',{id:'d1',source:'official'}); e.action('device-revoke-confirm');
  assert.ok(!e.MF.deviceById('d1').via.includes('official'));
  assert.ok(e.MF.deviceById('d1').via.includes('ts'));
  e.action('rv-reset'); assert.ok(e.MF.deviceById('d1').via.includes('official'));
});

test('official login needs explicit demo outcome and registration returns to password login', () => {
  const e=boot(); e.S.auth=e.MF.seed('none'); e.action('login-official');
  Object.assign(e.MF.top(),{account:'demo_user',password:'Demo.password!'}); e.action('do-login-official');
  assert.equal(e.S.auth.official.loggedIn,false); assert.equal(e.MF.top().pending,true);
  e.action('auth-result',{result:'failure'}); assert.equal(e.MF.top().password,'');
  e.action('register-account',{profile:'official'}); Object.assign(e.MF.top(),{username:'new_user',password:'weak'}); e.action('register-submit'); assert.ok(e.MF.top().err);
  Object.assign(e.MF.top(),{password:'Valid.Password!',err:''}); e.action('register-submit'); assert.equal(e.MF.top().pending,true);
  e.action('auth-result',{result:'success'}); assert.equal(e.MF.top().type,'login-official'); assert.equal(e.MF.top().account,'new_user'); assert.equal(e.MF.top().password,''); assert.equal(e.S.auth.official.loggedIn,false);
});

test('Tailscale waiting does not silently log in and rename keeps the suffix', () => {
  const e=boot(); e.S.auth.ts.loggedIn=false; e.action('login-ts'); e.action('ts-browser'); e.flush();
  assert.equal(e.S.auth.ts.loggedIn,false); assert.equal(e.MF.top().waiting,true);
  e.action('ts-phase',{key:'failure'}); assert.ok(e.MF.top().err);
  e.action('ts-phase',{key:'success'}); assert.equal(e.S.auth.ts.loggedIn,true);
  e.MF.top().hostname='my-device'; e.action('ts-rename'); assert.equal(e.S.auth.ts.machine,'my-device-mofo');
});

test('server login keeps account distinct from instance name', () => {
  const e=boot(); e.S.device='phone'; e.action('add-server'); e.action('paste-cred'); e.action('server-next'); assert.equal(e.MF.top().step,2);
  e.action('server-next'); assert.equal(e.MF.top().step,3); Object.assign(e.MF.top(),{username:'server_user',pwd:'Demo.password!'});
  e.action('server-next'); assert.equal(e.MF.top().pending,true); e.action('auth-result',{result:'success'});
  const server=e.S.auth.servers.find((s)=>s.account==='server_user'); assert.ok(server); assert.notEqual(server.name,server.account);
});

test('scan remains explicit and official desktop confirmation requires the official identity', () => {
  const e=boot(); e.S.auth=e.MF.seed('ts'); e.S.scanKind='desktop'; e.action('scan'); e.flush(); assert.equal(e.MF.top().found,null);
  e.action('scan-example'); assert.match(e.MF.scanHtml(e.MF.top(),false),/请先登录官方账号/);
  e.action('scan-go'); assert.equal(e.MF.top().type,'login-official');
});

test('Windows system demo controls stay outside the application settings page', () => {
  const e=boot(); e.action('rv-device',{key:'desktop'}); e.S.stab='general'; e.MF.setView('settings');
  for (const key of ['known','unknown','busy','unavailable']) {
    e.action('desktop-system-state',{key});
    const page=e.MF.desk.pages.settings(), review=e.nodes.get('review').innerHTML;
    markupIsWired(e.MF,page); markupIsWired(e.MF,review);
    assert.doesNotMatch(page,/系统状态示例|data-act="desktop-system-state"|sync-demo-controls/);
    assert.doesNotMatch(e.nodes.get('page').innerHTML,/系统状态示例|data-act="desktop-system-state"/);
    assert.match(review,/Windows 系统状态示例/);
    assert.match(review,new RegExp(`class="on" data-act="desktop-system-state" data-key="${key}"`));
    assert.equal(e.S.systemSync.desktop.status,key);
    if (key==='known') {
      assert.equal(e.S.systemSync.desktop.autoStart,false); assert.equal(e.S.systemSync.desktop.preventSleep,true);
      assert.equal([...page.matchAll(/data-act="desktop-system-toggle"/g)].length,2);
    } else {
      assert.equal(e.S.systemSync.desktop.autoStart,null); assert.equal(e.S.systemSync.desktop.preventSleep,null);
      assert.doesNotMatch(page,/data-act="desktop-system-toggle"/);
      if (key==='busy') assert.match(page,/处理中…/);
      if (key==='unavailable') assert.match(page,/不可用/);
    }
  }
  e.action('desktop-system-state',{key:'known'}); e.action('desktop-system-refresh');
  assert.match(e.nodes.get('review').innerHTML,/class="on" data-act="desktop-system-state" data-key="unknown"/);
  e.action('desktop-system-state',{key:'known'}); e.action('rv-reset');
  assert.equal(e.S.systemSync.desktop.status,'unknown');
  assert.match(e.nodes.get('review').innerHTML,/class="on" data-act="desktop-system-state" data-key="unknown"/);
  e.action('rv-device',{key:'phone'});
  assert.doesNotMatch(e.nodes.get('review').innerHTML,/data-act="desktop-system-state"/);
});

test('protection and privilege actions stay inside preview state', () => {
  const e=boot(); e.action('system-scene',{key:'protection'}); assert.equal(e.S.hostProtected,true);
  assert.match(e.nodes.get('fit').innerHTML,/oreach-logo\.png/); e.action('host-disconnect'); assert.equal(e.S.systemSync.protectionPhase,'stopping');
  e.action('host-disconnect-result',{key:'failure'}); assert.equal(e.S.hostProtected,true);
  e.action('host-disconnect-result',{key:'success'}); assert.equal(e.S.hostProtected,false);
  e.action('privileges'); e.action('privilege-action'); e.action('privilege-grant-result',{key:'granted'}); assert.equal(e.MF.top().type,'privileges');
  assert.equal(e.S.systemSync.privilege.ready.accessibility,true);
});

test('stream preferences and defaults remain available', () => {
  const e=boot(); const p=e.MF.streamPreference('d1'); assert.equal(p.fps,30); assert.equal(p.bitrateKbps,8000);
  e.action('stream-fps',{streamId:'d1',streamScope:'pre',value:'60'}); assert.equal(e.MF.streamPreference('d1').fps,60);
  e.action('stream-quality',{streamId:'d1',streamScope:'pre',value:'超清'}); assert.equal(e.MF.streamPreference('d1').bitrateKbps,14000);
  e.action('stream-default',{streamId:'d1',streamScope:'pre'}); assert.equal(e.MF.streamPreference('d1').fps,30);
});

test('current and next stream configurations stay separate until explicit acknowledgment', () => {
  const e=boot(); previewSession(e);
  const original=e.S.session.stream.current.fps;
  e.action('stream-fps',{streamId:'d1',streamScope:'session',value:'60'});
  assert.equal(e.S.session.stream.current.fps,original); assert.equal(e.MF.streamPreference('d1').fps,60);
  assert.equal(e.S.session.stream.change.pending,true);
  for(let n=0;n<4;n++) e.action('stream-ack');
  assert.equal(e.S.session.stream.current.fps,60); assert.equal(e.S.session.stats.fps,null);
  e.MF.setStreamScenario('next-only'); const current=e.S.session.stream.current.fps;
  e.action('stream-fps',{streamId:'d1',streamScope:'session',value:'90'});
  assert.equal(e.S.session.stream.current.fps,current); assert.equal(e.MF.streamPreference('d1').fps,90);
});

test('route changes affect only the next connection and control honors watch mode', () => {
  const e=boot(); previewSession(e,'desktop'); const current=e.S.session.lineId;
  const line=e.MF.sessionLines().find((l)=>l.ok && l.id!==current); assert.ok(line);
  e.action('ss-line',{id:line.id}); assert.equal(e.S.session.lineId,current); assert.equal(e.S.nextDeviceLines.d1,line.id);
  e.action('ss-watch'); assert.equal(e.MF.canControlSession(),false); e.action('ss-watch'); assert.equal(e.MF.canControlSession(),true);
});

test('all streaming capability scenarios and remote operation pages produce wired markup', () => {
  const e=boot();
  for(const device of ['phone','desktop']) for(const scenario of Object.keys(e.MF.stream.scenarios)) {
    previewSession(e,device,scenario); markupIsWired(e.MF,e.MF.stream.controls(e.S.session));
    if(device==='desktop') markupIsWired(e.MF,e.MF.pops.cc.html());
    else { e.MF.ps.ui().panel=true; for(const page of ['main','line','display','periph','more']) { e.MF.ps.ui().page=page; e.MF.ps.render(); markupIsWired(e.MF,e.nodes.get('psess').innerHTML); } }
  }
});

test('keyboard tabs, modifiers, drafts, and watch-mode input gates stay consistent', () => {
  for (const device of ['phone','desktop']) {
    const e=boot(); previewSession(e,device); e.action('ps-open-keyboard');
    const ui=e.MF.ps.ui(); assert.equal(ui.kb,'pc');
    for (const tab of ['ime','keys','pc']) {
      e.action('ps-kbtab',{tab}); assert.equal(ui.kb,tab);
      markupIsWired(e.MF,e.MF.ps.keyboard());
    }
    for (const i of ['0','1']) { e.action('ps-kpage',{i}); markupIsWired(e.MF,e.MF.ps.keyboard()); }
    e.action('ps-mod',{k:'Ctrl'}); e.action('ps-key',{k:'C'});
    assert.match(ui.echo,/Ctrl \+ C/); assert.equal(ui.mods.length,0);
    e.action('ps-combo'); e.action('ps-mod',{k:'Shift'}); e.action('ps-key',{k:'A'});
    assert.equal(ui.mods.join(','),'Shift');
    e.action('ps-kbtab',{tab:'ime'}); assert.equal(ui.mods.length,0);
    e.emit('input',{dataset:{},value:'只在本地的草稿',matches:(selector)=>selector==='[data-ime-draft]'});
    e.action('ps-ime-send'); assert.equal(ui.imeDraft,'只在本地的草稿');
    e.action('ss-watch'); assert.equal(ui.kb,null); assert.equal(e.S.session.keyboard,false);
    const echo=ui.echo; e.action('ps-key',{k:'X'}); assert.equal(ui.echo,echo);
    e.action('ps-open-keyboard'); assert.equal(ui.kb,null);
  }
});

test('keymap picker, cancellation, save, and reset preserve the intended scheme', () => {
  for (const device of ['phone','desktop']) {
    const e=boot(); previewSession(e,device);
    const count=()=>[...e.MF.km.layer().matchAll(/class="km km-/g)].length;
    const initial=count(); e.action('km-edit'); markupIsWired(e.MF,e.MF.km.over());
    e.action('km-pick',{p:'single'});
    for (const tab of ['main','mouse','fn']) { e.action('km-tab',{tab}); markupIsWired(e.MF,e.MF.km.over()); }
    e.action('km-tab',{tab:'main'}); e.action('km-side',{side:'num'}); markupIsWired(e.MF,e.MF.km.over());
    e.action('km-add',{k:'F12'}); assert.equal(count(),initial+1);
    e.action('km-cancel'); assert.equal(count(),initial); assert.equal(e.MF.km.over(),'');
    e.action('km-edit'); e.action('km-pick',{p:'combo'});
    for (const k of ['Ctrl','Alt','Del','Space','Enter']) e.action('km-add',{k});
    markupIsWired(e.MF,e.MF.km.over()); e.action('km-combo-save'); assert.equal(count(),initial+1);
    e.action('km-pick',{p:'view3d'}); markupIsWired(e.MF,e.MF.km.over());
    e.action('km-v3d-seg',{key:'area',val:'right'});
    e.emit('input',{dataset:{kmRange:'alpha'},value:'45'});
    e.action('km-save');
    const saved=e.S.keymapProfiles.d1;
    assert.equal(saved.alpha,45); assert.equal(saved.v3d.area,'right');
    assert.ok(saved.keys.some((key)=>key.k==='Ctrl+Alt+Del+Space'));
    previewSession(e,device); assert.equal(count(),initial+1); assert.match(e.MF.km.layer(),/--km-alpha:0\.45/);
    e.action('rv-reset'); assert.equal(Object.keys(e.S.keymapProfiles).length,0);
    previewSession(e,device); assert.equal(count(),initial); assert.match(e.MF.km.layer(),/--km-alpha:0\.85/);
  }
});

test('bitrate slider drafts commit on change, enforce bounds, and keep failed switches explicit', () => {
  const e=boot();
  function slider(scope,value,maximum=500) {
    const labels=new Map();
    const box={querySelector(selector) { if(!labels.has(selector)) labels.set(selector,{textContent:''}); return labels.get(selector); }};
    return {dataset:{streamId:'d1',streamScope:scope,streamMaximum:String(maximum)},value:String(value),disabled:false,
      matches:(selector)=>selector==='[data-stream-range]',closest:(selector)=>selector==='.stream-range'?box:null};
  }
  const pre=slider('pre',22); e.emit('input',pre);
  assert.equal(e.MF.streamPreference('d1').bitrateKbps,8000);
  assert.equal(pre.closest('.stream-range').querySelector('[data-stream-output]').textContent,'22 Mbps（草稿）');
  e.emit('change',pre); assert.equal(e.MF.streamPreference('d1').bitrateKbps,22000);
  pre.value='1'; e.emit('change',pre); assert.equal(e.MF.streamPreference('d1').bitrateKbps,22000); assert.match(e.S.streamCards.d1.error,/2–500/);
  pre.value='500'; e.emit('change',pre); assert.equal(e.MF.streamPreference('d1').bitrateKbps,500000);
  e.action('stream-default',{streamId:'d1',streamScope:'pre'}); previewSession(e);
  const current=slider('session',50); e.emit('input',current); assert.equal(e.MF.streamPreference('d1').bitrateKbps,8000);
  e.emit('change',current); assert.equal(e.MF.streamPreference('d1').bitrateKbps,32000);
  assert.equal(e.S.session.stream.current.bitrateKbps,8000); assert.equal(e.MF.canControlSession(),false);
  e.action('stream-reject'); assert.equal(e.S.session.stream.retired,false); assert.equal(e.MF.canControlSession(),true);
  e.action('stream-apply',{streamId:'d1'}); e.action('stream-ack'); e.action('stream-reject');
  assert.equal(e.S.session.stream.retired,true); assert.equal(e.MF.canControlSession(),false);
  assert.match(e.MF.stream.controls(e.S.session),/旧流已释放/);
});

test('statistics opacity is a live draft until committed and is separated by form factor', () => {
  const e=boot(); previewSession(e);
  const input={dataset:{},value:'25',matches:(selector)=>selector==='[data-stats-opacity]'};
  e.emit('input',input); assert.equal(e.S.session.statsOpacity,25); assert.equal(e.S.statsOpacity.phone,undefined);
  e.emit('change',input); assert.equal(e.S.statsOpacity.phone,25);
  previewSession(e,'desktop'); assert.equal(e.S.session.statsOpacity,100);
  previewSession(e,'phone'); assert.equal(e.S.session.statsOpacity,25);
});

test('revoked device sources cannot reappear as next-session routes', () => {
  const e=boot(); previewSession(e,'desktop');
  const official=e.MF.sessionLines().find((line)=>line.srcKey==='official' && line.ok); assert.ok(official);
  e.action('device-revoke',{id:'d1',source:'official'}); e.action('device-revoke-confirm');
  assert.ok(e.MF.sessionLines().every((line)=>line.srcKey!=='official'));
  assert.ok(e.MF.sessionLines().some((line)=>line.srcKey==='ts'));
  const next=e.S.session.nextLineId; e.action('ss-line',{id:official.id}); assert.equal(e.S.session.nextLineId,next);
});

test('controlled-device previews preserve the selected login combination and leave protection', () => {
  const e=boot(); e.action('rv-preset',{key:'ts'}); e.S.hostProtected=true;
  e.action('rv-ctl',{key:'other'}); assert.equal(e.S.auth.official.loggedIn,false); assert.equal(e.S.hostProtected,false);
  e.action('rv-ctl',{key:'local'}); assert.equal(e.S.auth.official.loggedIn,false); assert.ok(e.S.session);
  assert.equal(e.MF.line(e.S.session.lineId).srcKey,'ts');
});

test('credentials are never persisted and resource references use local paths', () => {
  const e=boot(); e.action('rv-theme',{key:'light'}); e.action('rv-device',{key:'desktop'});
  for(const value of e.storage.values()) assert.doesNotMatch(value,/password|deviceCode|credential|authKey|partnerUsername/);
  for(const script of scripts) assert.doesNotMatch(fs.readFileSync(path.join(ROOT,script),'utf8'),/\bfetch\s*\(|new\s+(?:XMLHttpRequest|WebSocket)\s*\(/);
});
