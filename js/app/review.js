// 评审面板和评审场景快捷入口。
window.MF = window.MF || {};

(function (MF) {
  const S = MF.state;
  const ic = MF.ic;
  const A = MF.actions;
  const $ = (sel) => document.querySelector(sel);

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
    const privTarget = priv ? (priv.draft || priv.selected) : 'accessibility';
    const privStatus = priv ? (priv.busy ? 'busy' : priv.ready[privTarget] ? 'ready' : priv.message ? 'denied' : 'waiting') : 'waiting';
    const privBg = priv && priv.backgroundEnabled ? (priv.backgroundBusy ? 'busy' : priv.backgroundRunning ? 'running' : 'stopped') : '';
    $('#review').innerHTML = `
      <img class="rv-brand" src="${MF.IMG.logo}" alt="辰夕易达 Logo">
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
      if (key === 'measured') MF.sample();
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
    MF.savePrefs();
  }
  MF.openReviewScene = openReviewScene;

  A['rv-login'] = (el) => applyPreset(el.dataset.key === 'out' ? 'none' : 'all');
  A['rv-preset'] = (el) => applyPreset(el.dataset.key);
  A['rv-device'] = (el) => {
    S.device = el.dataset.key;
    if (S.device === 'phone' && S.scene === 'local') S.scene = 'default';
    S.hostProtected = false;
    S.session = null;
    S.ctlBy = {};
    S.modals = [];
    MF.savePrefs();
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
    MF.savePrefs();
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


})(window.MF);
