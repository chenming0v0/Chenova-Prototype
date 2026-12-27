// 外壳渲染、事件分发、延迟刷新、评审面板、缩放适配
window.MF = window.MF || {};

(function (MF) {
  const S = MF.state;
  const ic = MF.ic;
  const A = MF.actions;
  const $ = (sel) => document.querySelector(sel);

  const TABS = [
    { key: 'devices', label: '我的设备', icon: 'devices' },
    { key: 'assist', label: '远程协助', icon: 'assist' },
    { key: 'servers', label: '服务器', icon: 'server' },
    { key: 'me', label: '我的', icon: 'me' },
  ];
  const scrollMemo = {};

  /* —— 外壳 —— */
  // 手机远控时整机横过来，只显示远控画面；小窗时回到竖屏应用
  MF.renderShell = function () {
    const phone = S.device === 'phone';
    const land = phone && !S.hostProtected && S.session && !S.session.min;
    const now = new Date();
    const time = `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`;
    const top = phone ? `<div class="statusbar"><span class="num">${time}</span><span class="sb-icons">${MF.statusIcons()}</span></div>` : MF.desk.titlebar();
    const app = phone ? '<div class="page" id="page"></div><nav class="navbar" id="nav"></nav>' : '<nav class="side" id="nav"></nav><div class="page" id="page"></div>';
    $('#fit').innerHTML = `<div class="${phone ? 'phone' : 'desktop'}${land ? ' land' : ''}"><div class="screen" data-motion="${S.motion ? 'on' : 'off'}">
      ${S.hostProtected ? MF.hostProtectionHtml() : land ? '<div class="psess" id="psess"></div>' : `${top}<div class="app">${app}</div>${phone ? '<div class="home-indicator"></div>' : ''}`}
      <div id="session-slot"></div><div id="overlay-slot"></div><div id="toast"></div>
    </div></div>`;
    if (!S.hostProtected) {
      MF.renderNav();
      MF.renderPage();
      MF.renderSession();
      MF.renderOverlay();
    }
    fit();
  };

  let navTab = null; // 上次渲染时的 Tab，切换时图标弹一下
  MF.renderNav = function () {
    if (!$('#nav')) return;
    if (S.device === 'desktop') {
      $('#nav').innerHTML = MF.desk.sidebar();
      $('#tb-acts').innerHTML = MF.desk.titleActs();
      return;
    }
    const bump = navTab !== S.tab;
    navTab = S.tab;
    $('#nav').innerHTML = TABS.map(
      (t) =>
        `<button class="nav-item${S.tab === t.key ? ' active' + (bump ? ' bump' : '') : ''}" data-act="tab" data-tab="${t.key}">${ic(t.icon, 26, S.tab === t.key ? 2 : 1.7)}<span>${t.label}</span></button>`,
    ).join('');
  };

  MF.renderPage = function () {
    const page = $('#page');
    if (!page) return;
    let view;
    let html;
    let detail = false;
    if (S.device === 'desktop') {
      view = 'd:' + MF.desk.view();
      html = MF.desk.page();
    } else {
      detail = S.tab === 'devices' && S.detail && MF.visibleDevices().some((d) => !d.local && d.id === S.detail);
      if (!detail) S.detail = null;
      view = detail ? 'device:' + S.detail : S.tab;
      html = detail ? MF.pages.deviceDetail() : MF.pages[S.tab]();
    }
    const prev = page.dataset.view;
    if (prev && prev !== view) scrollMemo[prev] = page.scrollTop;
    const keep = prev === view ? page.scrollTop : scrollMemo[view] || 0;
    page.innerHTML = `<div class="page-inner">${html}</div>`;
    page.dataset.view = view;
    page.scrollTop = keep;
    // 换页时内容依次升起；手机进设备页从右推入，返回从左滑回
    if (prev !== view) {
      const inner = page.firstElementChild;
      const into = view.startsWith('device:');
      const from = (prev || '').startsWith('device:');
      inner.classList.add(S.device === 'phone' && into && !from ? 'push' : S.device === 'phone' && from && !into ? 'back' : 'enter');
      [...inner.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 8)));
    }
    // 手机上设备详情是推入的二级页，隐藏底部导航
    page.closest('.screen').classList.toggle('in-detail', !!detail);
  };

  let lastModal = null;
  let lastPrivOpen = false;
  MF.renderOverlay = function () {
    const slot = $('#overlay-slot');
    if (!slot) return;
    const top = S.hostProtected ? null : MF.top();
    const parent = S.modals.at(-2);
    const favoriteMenu = top?.name === 'favorite' && parent?.type === 'favorites' ? MF.desk.popHtml(top) : '';
    const m = favoriteMenu ? parent : top;
    const privilege = S.modals.find((item) => item.type === 'privileges');
    const settingsModal = S.modals.find((item) => item.type === 'settings');
    const prevFull = [...S.modals.slice(0, -1)].reverse().find((item) => item.type === 'privileges' || item.type === 'settings');
    const currentFull = slot.querySelector('.privilege-screen');
    const previousScroll = slot.querySelector('.privilege-scroll') || currentFull;
    if (previousScroll && currentFull) {
      const targetModal = currentFull.classList.contains('settings-screen') ? settingsModal : privilege;
      if (targetModal) targetModal.scrollTop = previousScroll.scrollTop;
    }
    const privOpen = !S.hostProtected && !!privilege;
    const syncPrivReview = () => {
      if (privOpen !== lastPrivOpen) {
        lastPrivOpen = privOpen;
        renderReview();
      }
    };
    if (!m) {
      // 关掉时先播下沉淡出，再移除
      const ov = slot.querySelector('.overlay');
      if (ov && !ov.classList.contains('leaving')) {
        ov.classList.add('leaving');
        ov.removeAttribute('data-scrim');
        setTimeout(() => !MF.top() && ov.isConnected && ov.remove(), 260);
      } else if (!ov) slot.innerHTML = '';
      lastModal = null;
      syncPrivReview();
      return;
    }
    if (m.type === 'pop') {
      slot.innerHTML = MF.desk.popHtml(m);
      if (m.name === 'cc') MF.bindControlMenu(slot);
      lastModal = m;
      syncPrivReview();
      return;
    }
    // 扫一扫、特权管理、设置是整屏二级页，不套弹窗外壳
    if (m.type === 'privileges' || m.type === 'settings') {
      slot.innerHTML = m.type === 'privileges' ? MF.privilegeHtml(m, m === lastModal) : MF.settingsScreenHtml(m, m === lastModal);
      const panel = slot.querySelector('.privilege-scroll') || slot.querySelector('.privilege-screen');
      if (panel) panel.scrollTop = m.scrollTop || 0;
      lastModal = m;
      syncPrivReview();
      return;
    }
    if (m.type === 'scan') {
      slot.innerHTML = MF.scanHtml(m, m === lastModal);
      lastModal = m;
      syncPrivReview();
      return;
    }
    const same = m === lastModal;
    const body = slot.querySelector('.dialog-body');
    const keep = same && body ? body.scrollTop : 0;
    const wide = m.type === 'route' || m.type === 'connect-route' || m.type === 'assist' || m.type === 'fav-new';
    const backgroundPage = !prevFull
      ? ''
      : prevFull.type === 'privileges'
        ? MF.privilegeHtml(prevFull, true)
        : MF.settingsScreenHtml(prevFull, true);
    slot.innerHTML = `${backgroundPage}<div class="overlay" data-scrim style="${same ? 'animation:none' : ''}">
      <div class="dialog${wide ? ' wide' : ''}${same ? ' still' : ''}" role="dialog" aria-modal="true" style="${same ? 'animation:none' : ''}">${MF.modals[m.type](m)}</div></div>${favoriteMenu}`;
    const backgroundScroll = slot.querySelector('.privilege-scroll') || slot.querySelector('.privilege-screen');
    if (backgroundScroll && prevFull) backgroundScroll.scrollTop = prevFull.scrollTop || 0;
    const nb = slot.querySelector('.dialog-body');
    if (nb) nb.scrollTop = keep;
    lastModal = m;
    syncPrivReview();
  };

  MF.refresh = function () {
    MF.renderNav();
    MF.renderPage();
    MF.renderOverlay();
  };

  // 手机的 Tab 在桌面端对应侧栏里的页面
  MF.setTab = function (tab) {
    if (S.device === 'desktop') {
      const cur = MF.desk.view();
      return MF.setView(tab === 'devices' ? (cur.startsWith('device:') ? cur : 'all') : tab === 'me' ? 'settings' : tab);
    }
    S.tab = tab;
    S.detail = null;
    MF.renderNav();
    MF.renderPage();
  };

  MF.setTheme = function (t) {
    S.theme = t;
    document.documentElement.dataset.theme = t;
    savePrefs();
    MF.renderReview();
    MF.renderNav();
    MF.renderPage();
    MF.renderSession();
    MF.renderOverlay();
  };

  // 应用里登录/退出后，评审面板的预设不再准确，标成“自定义”
  MF.authChanged = function () {
    S.preset = 'custom';
    MF.renderReview();
  };

  /* —— 测量场景：静态原型只在显式操作后展示固定样例，不伪装为后台实时测速 —— */
  function sample() {
    MF.lines().forEach((l) => {
      if (l.base == null) return;
      const v = l.base;
      MF.cur[l.id] = v;
      const h = (MF.hist[l.id] = MF.hist[l.id] || []);
      h.push(v);
      if (h.length > 24) h.shift();
    });
  }

  function patchLatency() {
    document.querySelectorAll('[data-lat]').forEach((el) => {
      const l = MF.line(el.dataset.lat);
      if (!l) return;
      el.className = MF.latClass(l);
      el.innerHTML = MF.latInner(l);
    });
    const hero = document.querySelector('[data-hero-lat]');
    if (hero) {
      const l = MF.line(hero.dataset.heroLat);
      if (l) {
        hero.className = `rc-lat lv-${MF.level(MF.latOf(l))}${MF.measuring ? ' measuring' : ''}`;
        hero.innerHTML = MF.heroLatInner(l);
      }
    }
    const spark = document.querySelector('[data-spark]');
    if (spark) spark.innerHTML = MF.sparkPaths(spark.dataset.spark);
  }

  MF.remeasure = function () {
    if (MF.measuring) return;
    MF.measuring = true;
    MF.renderOverlay();
    patchLatency();
    setTimeout(() => {
      S.latencyState = 'ready';
      sample();
      MF.measuring = false;
      MF.refresh();
      MF.toast('已显示测速结果示例；原型没有请求服务器');
    }, 1300);
  };

  /* —— 评审面板 —— */
  function seg(act, options, value) {
    return `<div class="seg">${options.map(([k, label]) => `<button class="${k === value ? 'on' : ''}" data-act="${act}" data-key="${k}">${label}</button>`).join('')}</div>`;
  }

  function renderReview() {
    const signedIn = MF.identities().length > 0;
    const presets = MF.PRESETS.filter((p) => p.key !== 'none');
    const ctl = S.session ? 'local' : Object.values(S.ctlBy).some((l) => l.length) ? 'other' : 'none';
    const privOpen = !S.hostProtected && S.modals.some((item) => item.type === 'privileges');
    const priv = S.systemSync?.privilege;
    const privStatus = priv ? (priv.busy ? 'busy' : priv.ready[priv.selected] ? 'ready' : priv.message ? 'denied' : 'waiting') : 'waiting';
    const privBg = priv && priv.backgroundEnabled ? (priv.backgroundBusy ? 'busy' : priv.backgroundRunning ? 'running' : 'stopped') : '';
    $('#review').innerHTML = `
      <img class="rv-brand" src="${MF.IMG.logo}" alt="辰夕易达 Logo">
      <nav class="rv-group" aria-label="其他原型">
        <span>其他原型</span>
        <div class="rv-scenes">
          <a href="installer/download.html" target="_blank" rel="noopener">下载中心</a>
          <a href="installer/index.html" target="_blank" rel="noopener">安装程序</a>
          <a href="installer/wizard.html" target="_blank" rel="noopener">简版向导</a>
          <a href="icons/index.html" target="_blank" rel="noopener">图标预览</a>
        </div>
      </nav>
      <div class="rv-group"><span>场景直达</span><div class="rv-scenes">${reviewScenes().map(([key,label]) => `<button class="${S.scene === key ? 'on' : ''}" data-act="rv-scene" data-key="${key}">${label}</button>`).join('')}</div></div>
      <div class="rv-group"><span>账号状态</span>${seg('rv-login', [['out', '未登录'], ['in', '已登录']], signedIn ? 'in' : 'out')}</div>
      <div class="rv-group${signedIn ? '' : ' rv-dim'}"><span>已登录哪些${S.preset === 'custom' ? '（已在应用里改过）' : ''}</span>${seg('rv-preset', presets.map((p) => [p.key, p.label]), S.preset)}</div>
      <div class="rv-group"><span>设备形态</span>${seg('rv-device', [['phone', '手机'], ['desktop', '桌面（Windows）']], S.device)}</div>
      <div class="rv-group"><span>外观</span>${seg('rv-theme', [['dark', '深色'], ['light', '浅色']], S.theme)}</div>
      <div class="rv-group"><span>动态背景</span>${seg('rv-motion', [['on', '开'], ['off', '关']], S.motion ? 'on' : 'off')}</div>
      <div class="rv-group"><span>远程协助示例</span>${seg('rv-partner', MF.PARTNERS.map((p) => [p.id, p.label]), S.partnerId || '')}</div>
      <div class="rv-group"><span>远控状态（${MF.DEVICES[0].name}）</span>${seg('rv-ctl', [['none', '无'], ['local', '本机正在远控'], ['other', '别的设备在控']], ctl)}</div>
      ${S.device === 'phone' ? `<div class="rv-group"><span>扫一扫：扫到什么</span>${seg('rv-scan', MF.SCAN_KINDS.map((k) => [k.key, k.label]), S.scanKind)}</div>` : ''}
      ${privOpen ? `<div class="rv-group"><span>特权授权状态示例</span>${seg('privilege-status-scene', [['waiting', '等待授权'], ['busy', '处理中'], ['ready', '已授权'], ['denied', '被拒绝']], privStatus)}</div>
      <div class="rv-group"><span>安全设置权限示例</span>${seg('privilege-recovery-perm-scene', [['none', '未授权'], ['granted', '已授权']], priv?.recoveryPermission ? 'granted' : 'none')}</div>
      <div class="rv-group"><span>后台场景示例</span>${seg('privilege-background-scene', [['running', '运行中'], ['stopped', '已停止'], ['busy', '启动中']], privBg)}</div>` : ''}
      <div class="rv-group"><span>当前流能力示例</span>${seg('rv-stream', [['current', '可应用'], ['next-only', '仅下次'], ['waiting', '等首帧'], ['limited', '受限'], ['unsupported', '不支持']], S.session?.stream?.scenario || S.streamScenario)}</div>
      ${S.device === 'desktop' ? `<div class="rv-group"><span>Windows 系统状态示例</span>${seg('desktop-system-state', [['known', '已读取'], ['unknown', '未确认'], ['busy', '处理中'], ['unavailable', '不可用']], S.systemSync.desktop.status)}</div>` : ''}
      <div class="rv-group"><span>首次引导</span><button class="mini-btn" data-act="rv-guide">重看引导</button></div>
      <div class="rv-group"><button class="mini-btn" data-act="rv-reset">重置示例状态</button></div>`;
  }
  MF.renderReview = renderReview;

  function applyPreset(key) {
    S.preset = key;
    S.auth = MF.seed(key);
    S.route = { mode: 'auto', id: null };
    S.display = 'auto';
    S.filter = 'all';
    S.detail = null;
    S.modals = [];
    S.session = null;
    S.ctlBy = {};
    S.hostProtected = false;
    S.routeDiscovered = false;
    S.latencyState = 'waiting';
    S.screenDevice = null;
    MF.resetAssistCodes();
    S.assistProfileId = null;
    S.assistError = '';
    S.partnerId = '';
    S.connectionScenario = 'ready';
    S.scene = 'default';
    renderReview();
    MF.renderShell();
  }

  MF.REVIEW_SCENES = [
    ['default', '设备列表'], ['local', '本机详情'], ['assist', '远程协助'], ['device', '设备详情'],
    ['servers', '服务器'], ['measured', '测速结果'], ['login', '登录方式'], ['register', '注册账号'],
    ['official-error', '登录失败'], ['ts-waiting', 'TS 授权'], ['ts-failure', 'TS 失败'], ['qr-expired', '扫码过期'],
    ['settings', '设置'], ['diagnostics', '诊断日志'], ['privileges', '特权管理'], ['protection', '被控保护'],
    ['protection-error', '保护错误'], ['remote', '远控界面'], ['connecting', '连接中'], ['failed', '连接失败'],
  ];
  function reviewScenes() {
    return MF.REVIEW_SCENES.filter(([id]) => id !== 'local' || S.device === 'desktop');
  }
  function openReviewScene(key) {
    if (!reviewScenes().some(([id]) => id === key)) return;
    if (key === 'privileges') S.device = 'phone';
    if (key === 'qr-expired') S.device = 'desktop';
    if (key === 'login' || key === 'register' || key === 'official-error') applyPreset('none');
    else if (!MF.identities().length) applyPreset('all');
    S.hostProtected = false;
    S.session = null;
    S.modals = [];
    S.ctlBy = {};
    S.scene = key;
    S.connectionScenario = 'ready';
    MF.renderShell();
    const target = MF.visibleDevices().find((d) => !d.local && d.online) || MF.visibleDevices().find((d) => !d.local);
    const showDevice = (id) => {
      S.tab = 'devices'; S.detail = id;
      if (S.device === 'desktop') MF.setView('device:' + id); else MF.refresh();
    };
    if (key === 'default') {
      S.tab = 'devices'; S.detail = null; S.dview = 'all'; MF.renderShell();
    } else if (key === 'local') {
      S.filter = 'all';
      S.detail = null;
      S.dview = 'all';
      MF.setTab('devices');
      MF.open({ type: 'device-info', id: MF.currentLocalDevice().id });
    } else if (key === 'assist') {
      MF.setTab('assist');
    } else if (key === 'servers' || key === 'measured') {
      S.routeDiscovered = key === 'measured';
      S.latencyState = key === 'measured' ? 'ready' : 'waiting';
      if (key === 'measured') sample();
      MF.setTab('servers');
    } else if (key === 'login') {
      A['login-pick']();
    } else if (['register', 'official-error', 'ts-waiting', 'ts-failure', 'qr-expired'].includes(key)) {
      A['auth-scene']({dataset:{key}});
    } else if (['diagnostics', 'privileges', 'protection', 'protection-error'].includes(key)) {
      A['system-scene']({dataset:{key}});
    } else if (key === 'settings') {
      if (S.device === 'desktop') MF.setView('settings'); else { MF.setTab('me'); A.settings(); }
    } else if (target) {
      showDevice(target.id);
      if (key !== 'device') {
        S.routeDiscovered = true;
        const line = MF.lines().find((l) => l.ok && target.via.includes(l.srcKey));
        if (!line) return MF.toast('请先登录这台设备所属的账号');
        if (key === 'remote') MF.openSession({name:target.name,deviceId:target.id,path:MF.pathOf(line),lineId:line.id,relay:false}, {streamScenario:S.streamScenario});
        else { S.connectionScenario = key === 'failed' ? 'fail' : 'connecting'; MF.startConnect(target,line,'control'); }
      }
    }
    renderReview();
    savePrefs();
  }
  MF.openReviewScene = openReviewScene;

  function savePrefs() {
    try {
      localStorage.setItem('mofo-proto-3', JSON.stringify({ device: S.device, theme: S.theme, motion: S.motion }));
    } catch (e) {
      /* 无痕模式等场景存不了，忽略 */
    }
  }

  function loadPrefs() {
    try {
      const p = JSON.parse(localStorage.getItem('mofo-proto-3') || '{}');
      if (p.device === 'phone' || p.device === 'desktop') S.device = p.device;
      if (p.theme === 'dark' || p.theme === 'light') S.theme = p.theme;
      if (typeof p.motion === 'boolean') S.motion = p.motion;
    } catch (e) {
      /* 忽略损坏的本地记录 */
    }
  }

  A['rv-login'] = (el) => applyPreset(el.dataset.key === 'out' ? 'none' : 'all');
  A['rv-preset'] = (el) => applyPreset(el.dataset.key);
  A['rv-device'] = (el) => {
    S.device = el.dataset.key;
    if (S.device === 'phone' && S.scene === 'local') S.scene = 'default';
    S.hostProtected = false;
    S.session = null;
    S.ctlBy = {};
    S.modals = [];
    savePrefs();
    renderReview();
    MF.renderShell();
  };
  // 直接造出“被控中”：本机远控着第一台设备（窗口在后台），或别的设备正在远控它
  A['rv-ctl'] = (el) => {
    const k = el.dataset.key;
    let d = MF.visibleDevices().find((device) => !device.local && device.online);
    if (k !== 'none' && !d) {
      applyPreset('all');
      d = MF.visibleDevices().find((device) => !device.local && device.online);
    }
    if (k !== 'none' && !d) return MF.toast('暂无可预览的远端设备');
    S.hostProtected = false;
    S.modals = [];
    S.session = null;
    S.ctlBy = {};
    S.ctlOpen = k !== 'none';
    if (k === 'other') S.ctlBy[d.id] = [{ name: S.device === 'phone' ? MF.LOCAL.name : 'Redmi K60', path: 'Tailscale 直连', start: Date.now() - 12 * 60e3 - 8e3 }];
    if (k !== 'none') {
      if (S.device === 'desktop') S.dview = 'device:' + d.id;
      else {
        S.tab = 'devices';
        S.detail = d.id;
      }
    }
    if (k === 'local') {
      const l = MF.lines().filter((x) => x.ok && !x.offline && d.via.includes(x.srcKey)).sort((a, b) => a.base - b.base)[0];
      if (!l) return MF.toast('当前设备暂无可用线路');
      MF.openSession({ name: d.name, deviceId: d.id, path: MF.pathOf(l), lineId: l.id, relay: false, lat: l.base }, { min: true, ago: 3 * 60e3 + 26e3 });
    }
    renderReview();
    MF.renderShell();
  };
  A['rv-theme'] = (el) => MF.setTheme(el.dataset.key);
  A['rv-motion'] = (el) => {
    S.motion = el.dataset.key === 'on';
    savePrefs();
    renderReview();
    $('.screen').dataset.motion = el.dataset.key;
  };
  A['rv-partner'] = (el) => {
    const peer = MF.PARTNERS.find((p) => p.id === el.dataset.key);
    if (!peer) return;
    if (!MF.assistanceProfiles().some((p) => p.key === peer.profileId)) applyPreset('all');
    S.partnerId = peer.id;
    S.assistProfileId = peer.profileId;
    S.assistError = '';
    S.hostProtected = false;
    S.session = null;
    S.scene = 'assist';
    MF.closeAll();
    MF.renderShell();
    MF.setTab('assist');
    renderReview();
  };
  // 选好这次扫到哪种码，直接打开扫一扫（手机横屏远控时没有这个入口，只记下选择）
  A['rv-scan'] = (el) => {
    S.scanKind = el.dataset.key;
    renderReview();
    if (S.session && !S.session.min) return;
    MF.closeAll();
    A.scan();
  };
  A['rv-scene'] = (el) => openReviewScene(el.dataset.key);
  A['rv-stream'] = (el) => {
    S.streamScenario = el.dataset.key;
    if (!S.session) openReviewScene('remote');
    MF.setStreamScenario(el.dataset.key);
    renderReview();
  };
  A['rv-reset'] = () => {
    MF.resetSystemScenes();
    S.streamPrefs = {};
    S.streamCards = {};
    S.streamCapabilities = {};
    S.keymapProfiles = {};
    S.nextDeviceLines = {};
    S.recent = MF.SEED_RECENT.map((r) => ({...r}));
    S.favorites = MF.SEED_FAVORITES.map((f) => ({...f}));
    S.host.allow = true; S.host.ready = true;
    S.screenDirection = '右侧';
    S.streamScenario = 'current';
    S.stab = 'general';
    S.collapsed = {}; S.dcol = {}; S.filter = 'all';
    S.statsOpacity = {};
    S.dview = 'all'; S.tab = 'devices';
    applyPreset('all');
  };
  A['rv-guide'] = () => { S.guidesEnabled = true; MF.guide.reset(); };
  A.tab = (el) => MF.setTab(el.dataset.tab);

  /* —— 事件 —— */
  document.addEventListener('click', (e) => {
    const scrim = e.target.closest('[data-scrim]');
    if (scrim && e.target === scrim) return MF.close();
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const fn = A[el.dataset.act];
    // 弹出菜单里的项：先收起菜单再执行（标了 data-keep 的除外）
    if (el.closest('.popover') && !el.hasAttribute('data-keep') && MF.top() && MF.top().type === 'pop') MF.close();
    if (fn) fn(el, e);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && e.target.id === 'partner-device-code' && MF.top()?.type === 'assist-code') return A['assist-confirm']();
    if (e.key === 'Escape' && MF.top()) return MF.close();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role="button"][data-act]')) {
      e.preventDefault();
      e.target.click();
    }
  });

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.bind) {
      const field = t.dataset.bind;
      if (field === 'partnerId') {
        t.value = MF.fmtId(t.value);
        if (t.value !== S.partnerId) S.assistProfileId = null;
      }
      S[field] = t.value;
      document.querySelectorAll('[data-ready-btn]').forEach((btn) => { btn.disabled = !MF.assistReady(); });
    } else if (t.dataset.mbind && MF.top()) {
      MF.top()[t.dataset.mbind] = t.value;
      if (t.dataset.mbind === 'customCode') MF.updateCodeRules(t);
    }
  });

  /* —— 按视口等比缩放外框 —— */
  function fit() {
    const stage = $('#stage');
    const frame = $('#fit').firstElementChild;
    if (!frame) return;
    const pad = 48;
    const k = Math.min(1, (stage.clientWidth - pad) / frame.offsetWidth, (stage.clientHeight - pad) / frame.offsetHeight);
    $('#fit').style.transform = `translate(-50%, -50%) scale(${Math.max(0.3, k)})`;
  }

  window.addEventListener('resize', fit);

  /* —— 启动 —— */
  loadPrefs();
  const fromHash = location.hash.slice(1);
  if (TABS.some((t) => t.key === fromHash)) S.tab = fromHash;
  else S.tab = 'devices';
  document.documentElement.dataset.theme = S.theme;
  renderReview();
  MF.renderShell();
})(window.MF);
