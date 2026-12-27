// 桌面页面：同步当前软件设备/设置与已接入能力，协助/收藏动作由 assist.js 统一维护。
window.MF = window.MF || {};
MF.desk = MF.desk || {};
MF.desk.pages = MF.desk.pages || {};
MF.modals = MF.modals || {};

(function (MF) {
  const S = MF.state;
  const esc = MF.esc;
  const ic = MF.ic;
  const A = MF.actions;
  const D = MF.desk;

  S.stab = 'general';

  const title = (t, right = '') => `<div class="large-title dk-title"><h2>${t}</h2>${right}</div>`;

  /* —— 设备详情 —— */
  D.devicePage = function (d) {
    if (!d) return '<div class="footnote">设备不可用</div>';
    const on = d.online;
    const phone = d.os === 'android';
    // 本机正在远控它（远控窗口在后台）：画面上提示“已建立远程连接”，观看模式换成重启
    const mine = MF.controllers(d).some((c) => c.local);
    const tags = MF.deviceTagsHtml(d);
    const head = `<div class="dk-head">
        <span class="dd-pill${on ? ' on' : ''}">${on ? '<i></i>在线' : '离线'}</span>
        <h2 class="dk-name">${esc(d.name)}</h2>
        <button class="icon-btn dk-more" data-act="pop" data-pop="devmenu" aria-label="更多">${ic('more', 22)}</button>
        ${MF.streamSettingsButton(d)}
      </div><div class="dk-bound">绑定了 ${d.via.length} 个账号 ${tags}</div>`;
    if (d.local) return head + MF.localDeviceHtml(d, true);
    let hover = `<span class="dk-hover">进入桌面 ${ic('chev-r', 18, 2)}</span>`;
    if (!on) hover = '<span class="dk-hover static">设备离线</span>';
    if (mine) hover = MF.ctlCover('ss-restore', '显示远控窗口');
    const tools = phone
      ? [['files', 'folder', '文件传输'], ['view', 'play', '观看模式']]
      : mine
        ? [['files', 'folder', '文件传输'], ['term', 'terminal', '终端'], ['restart', 'restart', '重启'], ['port', 'port', '端口映射']]
        : [['files', 'folder', '文件传输'], ['view', 'play', '观看模式'], ['term', 'terminal', '终端'], ['port', 'port', '端口映射']];
    const bar =
      tools.map(([k, i, t]) => `<button class="dk-tool" data-act="dk-tool" data-tool="${k}"${on ? '' : ' disabled'}>${ic(i, 19, 1.7)}<span>${t}</span></button>`).join('') +
      `<button class="dk-tool more" data-act="dk-more" aria-label="更多工具">${ic('grid', 19, 1.7)}</button>`;
    const quick = phone ? '' : `<div class="dk-sec"><span>快速启动</span></div>
      <button class="dd-quick" data-act="dk-apps"><span class="dd-plus">${ic('plus', 26, 1.8)}</span>添加应用</button>`;
    return `${head}
      ${d.assistanceUnknown ? '<p class="device-readiness">TS 组网在线。同账号设备打开应用后可直接连接。</p>' : ''}
      ${MF.ctlBar(d)}
      <div class="dk-card${on ? '' : ' offline'}">
        <div class="dk-screen" role="button" tabindex="0" data-act="${mine ? 'ss-restore' : 'dd-connect'}" data-mode="control">${MF.thumbHtml(d)}${hover}</div>
        <div class="dk-tools">${bar}</div>
      </div>
      ${quick}`;
  };

  /* —— 全部设备 —— */
  function row(d) {
    const tags = MF.deviceTagsHtml(d);
    const ctl = MF.controllers(d).length;
    const state = ctl ? '被控中' : d.online ? '在线' : esc(d.seen || '离线');
    const action = d.local ? '' : ` role="button" tabindex="0" data-act="dview" data-view="device:${d.id}"`;
    return `<div class="dk-row${d.local ? ' local' : ''}"${action}>
      <span class="os-sq lg ${d.os}${d.online ? ' on' : ''}">${ic(['win', 'android'].includes(d.os) ? d.os : 'devices', 16)}</span>
      <span class="dk-row-main"><span class="dk-row-name">${esc(d.name)}</span><span class="dk-row-tags">${tags}</span></span>
      <span class="dk-row-state${ctl ? ' ctl' : d.online ? ' on' : ''}">${state}</span>
      <button class="icon-btn" data-act="dk-info" data-id="${d.id}" aria-label="设备详情">${ic('info', 20, 1.7)}</button>
      ${d.local ? '' : `<span class="chev">${ic('chev-r', 18)}</span>`}
    </div>`;
  }

  function group(key, label, rows) {
    const col = !!S.collapsed[key];
    return `<button class="dev-sec dk-group${col ? ' collapsed' : ''}" data-act="toggle-sec" data-key="${key}"><span class="arr">${ic('chev-u', 16, 2)}</span>${label}</button>
      ${col ? '' : `<div class="dk-list">${rows}</div>`}`;
  }

  D.pages.all = function () {
    const devs = MF.visibleDevices();
    if (!devs.length) {
      return `${title('全部设备')}
        <div class="empty-hero"><img src="${MF.IMG.landscape}" alt="" draggable="false">
          <div class="empty-glass"><b>还没有可控设备</b>
            <p>登录后，你名下的设备会出现在这里。</p>
            <button class="btn" data-act="login-pick">去登录</button></div></div>`;
    }
    const banner = S.banner
      ? `<div class="dk-banner"><span class="dk-banner-i">${ic('info', 20, 2)}</span>
          <div><b>添加你的其他设备</b><p>在另一台设备上安装辰夕易达并登录同一个账号，就能在这里远控它。</p>
          <button class="btn btn-secondary dk-sm" data-act="how-add">如何添加设备</button></div>
          <button class="icon-btn" data-act="banner-close" aria-label="关闭">${ic('close', 18)}</button></div>`
      : '';
    const pcs = devs.filter((d) => d.os === 'win');
    pcs.sort((a, b) => Number(!!b.local) - Number(!!a.local));
    const phones = devs.filter((d) => d.os === 'android');
    const other = devs.filter((d) => !['win', 'android'].includes(d.os));
    return `${title('全部设备')}${banner}
      ${pcs.length ? group('all-pc', `电脑 ${pcs.length}`, pcs.map(row).join('')) : ''}
      ${phones.length ? group('all-phone', `手机与平板 ${phones.length}`, phones.map(row).join('')) : ''}
      ${other.length ? group('all-other', `其他设备 ${other.length}`, other.map(row).join('')) : ''}`;
  };

  /* —— 开始协助 —— */
  D.pages.assist = () => MF.assistDesktopHtml();

  /* —— 收藏设备 —— */
  D.pages.favorites = function () {
    const rows = MF.favoriteRows();
    return `${title('收藏设备', `<button class="btn btn-secondary dk-sm" data-act="fav-new">${ic('plus', 16, 2)}添加收藏设备</button>`)}
      ${rows ? `<div class="dk-list">${rows}</div>` : '<div class="footnote" style="text-align:center;padding-top:60px">还没有收藏设备</div>'}`;
  };

  /* —— 设置 —— */
  const TABS = [['general', '常规'], ['route', '线路'], ['safe', '安全'], ['about', '关于']];
  const setRow = (icon, t, desc, end) => `<div class="set-row">${icon ? `<span class="set-ic">${ic(icon, 22, 1.7)}</span>` : '<span class="set-ic"></span>'}
    <div class="set-main"><b>${t}</b>${desc ? `<small>${desc}</small>` : ''}</div><div class="set-end">${end}</div></div>`;
  const unavailable = '<span class="set-unavailable">当前不可用</span>';
  const go = (act, label, extra = '') => `<button class="btn btn-secondary dk-sm" data-act="${act}"${extra}>${label}</button>`;

  D.pages.settings = function () {
    const cur = MF.currentLine();
    const shown = MF.shownIdentity();
    const auto = S.display === 'auto' || !MF.identities().some((i) => i.key === S.display);
    let body;
    if (S.stab === 'general') {
      body = MF.systemSettingsHtml('general', true) +
        setRow('refresh', '自动更新', '空闲时自动更新，不打扰正在进行的远控', unavailable) +
        setRow('image', '外观', '', `<div class="seg dk-seg">${[['light', '浅色'], ['dark', '深色']].map(([k, l]) => `<button class="${S.theme === k ? 'on' : ''}" data-act="set-theme" data-key="${k}">${l}</button>`).join('')}</div>`) +
        setRow('me', '显示哪个身份', '默认按 官方服务器 > 自有服务器 > Tailscale', go('display-pick', auto ? '自动' : esc(shown.name)));
    } else if (S.stab === 'route') {
      body =
        setRow('route', '默认线路', cur ? `${esc(cur.name)} · ${MF.SOURCES[cur.src].label}${MF.isAuto() ? '（自动）' : ''}` : MF.identities().length ? '连接设备前，可在设备页查询并选择线路' : '登录官方账号、添加自己的服务器或登录 Tailscale 后即可选择', go('open-route', '选择')) +
        setRow('bolt', '自动测速', '目前可按需手动测速', unavailable) +
        setRow('server', '打洞失败时自动改走中继', '只对支持中继的线路生效，官方线路除外', unavailable) +
        setRow('shield', '处理官方转交', '此功能当前不可用，可查看自有服务器详情', go('dview', '线路与登录', ' data-view="servers"'));
    } else if (S.stab === 'safe') {
      body = MF.systemSettingsHtml('safe', true) +
        setRow('lock', '远控结束后被控端自动锁屏', '', unavailable) +
        setRow('volume', '被控端静音运行', '被控端设为静音，控制端仍能听到声音', unavailable) +
        setRow('eye-off', '防窥模式', '远控时关闭被控端显示屏', unavailable) +
        setRow('key', '证书指纹变化时提醒', '防止服务器被静默替换', '<span class="set-state">始终开启</span>');
    } else {
      body =
        setRow('info', '版本', `辰夕易达 ${esc(MF.APP_VERSION)} · AGPL-3.0`, go('page-unavailable', '检查更新', ' data-title="检查更新"')) +
        setRow('code', '开源与许可', 'Moonlight、Sunshine、miuix、Tailscale 等上游声明', go('licenses', '查看'));
    }
    return `${title('设置')}
      <div class="dk-tabs">${TABS.map(([k, l]) => `<button class="${S.stab === k ? 'on' : ''}" data-act="set-tab" data-key="${k}">${l}</button>`).join('')}</div>
      <div class="dk-list">${body}</div>`;
  };

  /* —— 弹窗：更多工具 / 快速启动应用 / 添加收藏 / 如何添加设备 —— */
  MF.modals.tools = () => {
    const d = MF.deviceById(S.detail);
    if (!d || d.local) return '<div class="dlg-title">更多工具</div><div class="dlg-desc">本机没有远控工具入口，请在另一台设备发起连接。</div><div class="btn-row"><button class="btn btn-secondary" data-act="close">关闭</button></div>';
    const list = [
      ['files', 'folder', '文件传输'],
      ['term', 'terminal', '终端'],
      ['restart', 'restart', '重启'],
      ['port', 'port', '端口映射'],
      ['view', 'play', '观看模式'],
      ['wake', 'power', '远程开机'],
      ['shutdown', 'power', '关机'],
    ];
    return `<div class="dlg-title">更多工具</div><div class="dlg-desc">${esc(d.name)}</div>
      <div class="dialog-body">${list
        .map(([k, i, t]) => {
          const dis = k === 'wake' ? d.online : !d.online;
          return `<button class="row plain${dis ? ' dis' : ''}" data-act="${dis ? 'noop' : 'dk-tool'}" data-tool="${k}"${dis ? ' disabled' : ''} style="padding-left:24px">
            <span class="row-ic">${ic(i, 22, 1.7)}</span><span class="row-main"><span class="row-title">${t}</span></span><span class="row-end"><span class="chev">${ic('chev-r', 18)}</span></span></button>`;
        })
        .join('')}</div>
      <div class="btn-row"><button class="btn btn-secondary" data-act="close">关闭</button></div>`;
  };

  MF.modals.apps = () => `<div class="dlg-title">选择要添加的快速启动应用</div>
    <div class="dlg-desc">远程应用列表与启动接口当前尚未接入</div>
    <div class="btn-row"><button class="btn btn-secondary" data-act="close">关闭</button></div>`;

  MF.modals['how-add'] = () => `<div class="dlg-title">如何添加设备</div><div style="height:8px"></div>
    <div class="stages">${[
      '在另一台电脑或手机上安装辰夕易达',
      '登录同一个账号：官方账号、你自己的服务器或 Tailscale 都可以',
      '保持应用运行；Android 按提示启用屏幕共享与输入权限',
    ]
      .map((t, i) => `<div class="stage done"><span class="dot">${i + 1}</span>${t}</div>`)
      .join('')}</div>
    <div class="notice">登录同一账号即可控制，不需要配对码或 PIN。协助他人时，输入对方的设备 ID 和验证码。</div>
    <div class="btn-row"><button class="btn btn-primary" data-act="close">知道了</button></div>`;

  /* —— 动作 —— */
  A['dk-tool'] = (el) => {
    const t = el.dataset.tool;
    if (t === 'view') {
      MF.closeAll();
      return A['dd-connect']({ dataset: { mode: t } });
    }
    MF.toast(`「${{ files: '文件传输', term: '终端', restart: '重启', port: '端口映射', wake: '远程开机', shutdown: '关机' }[t] || '此功能'}」当前尚未接入`);
  };
  A['dk-more'] = () => MF.open({ type: 'tools' });
  A['dk-info'] = (el) => MF.open({ type: 'device-info', id: el.dataset.id });
  A['dk-apps'] = () => MF.open({ type: 'apps', sel: [] });
  A['banner-close'] = () => {
    S.banner = false;
    MF.renderPage();
  };
  A['how-add'] = () => MF.open({ type: 'how-add' });
  A['set-tab'] = (el) => {
    S.stab = el.dataset.key;
    MF.renderPage();
  };
})(window.MF);
