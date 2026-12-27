// Windows 外壳：真实应用 Logo、设备树、本机详情与当前软件能力菜单。
window.MF = window.MF || {};
MF.desk = MF.desk || {};
MF.pops = MF.pops || {};

(function (MF) {
  const S = MF.state;
  const esc = MF.esc;
  const ic = MF.ic;
  const A = MF.actions;
  const D = MF.desk;

  S.dview = null; // 'device:<id>' | 'all' | 'assist' | 'favorites' | 'servers' | 'settings'
  S.dcol = {}; // 侧栏分组折叠
  S.banner = true; // 全部设备页顶部的引导条

  const remoteDevices = () => MF.visibleDevices().filter((d) => !d.local);

  // 当前视图；选中的设备不可见了（退出登录等）就回到全部设备
  D.view = function () {
    const devices = remoteDevices();
    let v = S.dview;
    if (v === 'device:' + MF.LOCAL.id) v = null;
    if (!v) {
      const d = devices.find((x) => x.online) || devices[0];
      v = d ? 'device:' + d.id : 'all';
    }
    if (v.startsWith('device:') && !devices.some((d) => 'device:' + d.id === v)) v = 'all';
    S.dview = v;
    S.detail = v.startsWith('device:') ? v.slice(7) : null;
    return v;
  };

  MF.setView = function (v) {
    S.dview = v;
    D.view();
    MF.renderNav();
    MF.renderPage();
  };

  /* —— 标题栏 —— */
  D.titleActs = function () {
    const id = MF.shownIdentity();
    const acc = id ? `<span class="tb-ava"><img src="${MF.IMG.avatar}" alt=""></span>` : ic('me', 20, 1.7);
    const notices = MF.pageNotices();
    return `<button class="tb-btn" data-act="pop" data-pop="screen" title="无线副屏" aria-label="无线副屏">${ic('screens', 20, 1.7)}</button>
      <button class="tb-btn" data-act="pop" data-pop="notice" title="通知">${ic('bell', 20, 1.7)}${notices.length ? '<i class="tb-dot"></i>' : ''}</button>
      <button class="tb-btn" data-act="pop" data-pop="account" title="账号">${acc}</button>
      <button class="tb-btn" data-act="pop" data-pop="menu" title="菜单">${ic('menu', 20, 1.7)}</button>`;
  };

  D.titlebar = () => `<div class="titlebar">
      <img class="tb-logo" src="${MF.IMG.logo}" alt="辰夕易达" draggable="false"><span class="tb-name">辰夕易达</span>
      <span class="tb-acts" id="tb-acts">${D.titleActs()}</span>
      <span class="tb-sep"></span>
      <span class="win-ctl"><span>${ic('min', 14)}</span><span>${ic('max', 13)}</span><span>${ic('close', 14)}</span></span>
    </div>`;

  /* —— 侧栏 —— */
  const item = (view, lead, label, end = '') =>
    `<button class="side-item${S.dview === view ? ' on' : ''}" data-act="dview" data-view="${view}">${lead}<span class="si-name">${label}</span>${end}</button>`;

  const section = (key, icon, label, body) => {
    const col = !!S.dcol[key];
    return `<button class="side-sec${col ? ' collapsed' : ''}" data-act="dsec" data-key="${key}">${ic(icon, 20, 1.7)}<span>${label}</span><span class="arr">${ic('chev-u', 15, 2)}</span></button>
      ${col ? '' : `<div class="side-group">${body}</div>`}`;
  };

  const lead = (inner, dot = '') => `<i class="si-dot${dot}"></i><span class="si-ic">${inner}</span>`;

  D.sidebar = function () {
    D.view();
    const devs = remoteDevices();
    // 正在被远控的设备在名字后面带个角标，数字是远控它的连接数
    const badge = (d) => {
      const n = MF.controllers(d).length;
      return n ? `<span class="si-badge" title="被控中">${ic('cast', 11, 2)}${n}</span>` : '';
    };
    const devItems =
      devs.map((d) => item('device:' + d.id, `<i class="si-dot${d.online ? ' on' : ''}"></i><span class="os-sq ${d.os}${d.online ? ' on' : ''}">${ic(['win', 'android'].includes(d.os) ? d.os : 'devices', 12)}</span>`, esc(d.name), badge(d))).join('') +
      item('all', lead(ic('grid', 17, 1.8)), '全部设备');
    const assist = item('assist', lead(ic('assist', 18, 1.7)), '开始协助') + item('favorites', lead(ic('star', 18, 1.7)), '收藏设备');
    const cur = MF.currentLine();
    const servers =
      item('servers', lead(ic('route', 18, 1.7)), '线路与登录', cur ? MF.latHtml(cur) : '<span class="si-muted">未登录</span>') +
      `<button class="side-item" data-act="add-server">${lead(ic('plus', 18, 1.8))}<span class="si-name">添加服务器</span></button>`;
    return `<div class="side-scroll">
        ${section('devices', 'devices', '我的设备', devItems)}
        ${section('assist', 'assist', '远程协助', assist)}
        ${section('servers', 'server', '服务器', servers)}
      </div>
      <div class="side-foot">${item('settings', `<span class="si-ic">${ic('gear', 20, 1.7)}</span>`, '设置')}</div>`;
  };

  D.page = function () {
    const v = D.view();
    if (v.startsWith('device:')) return D.devicePage(MF.deviceById(v.slice(7)));
    if (v === 'servers') return MF.pages.servers();
    return D.pages[v]();
  };

  /* —— 弹出菜单 —— */
  const pItem = (act, icon, label, extra = '') => `<button class="pop-item" data-act="${act}"${extra}>${ic(icon, 18, 1.7)}<span>${label}</span></button>`;

  S.screenDirection = '右侧';
  const directions = ['左侧', '右侧', '上方', '下方'];
  MF.pops.screen = {
    align: 'right',
    cls: 'wireless-screen',
    html(m = {}) {
      const phones = remoteDevices().filter((d) => d.os === 'android');
      const available = phones.filter((d) => d.online);
      const others = phones.filter((d) => !d.online);
      const row = (d) => `<button class="pop-item" data-act="as-screen" data-id="${esc(d.id)}" data-keep ${d.online ? '' : 'disabled'}>
        <span class="os-sq">${ic('android', 16)}</span><span class="screen-name">${esc(d.name)}</span>
        ${S.screenDevice === d.id ? '<span class="pop-end">断开</span>' : ''}</button>`;
      return `<div class="pop-head"><b>无线副屏</b><p>可将移动设备扩展为本机的可触控副屏。请在移动设备上启动辰夕易达并登录同一账号。</p></div>
        <div class="screen-group"><span>可连接设备</span><button class="icon-btn" data-act="screen-refresh" data-keep aria-label="刷新设备" ${m.refreshing ? 'disabled' : ''}>${ic('refresh', 16)}</button></div>
        ${available.map(row).join('') || (phones.length ? '' : '<div class="pop-empty">暂无移动设备</div>')}
        <button class="screen-group" data-act="screen-others" data-keep aria-expanded="${!m.folded}">其他设备${ic(m.folded ? 'chev-r' : 'chev-d', 15)}</button>
        ${m.folded ? '' : others.map(row).join('')}
        <button class="screen-group direction" data-act="screen-layout" data-keep aria-expanded="${!!m.layout}">布局方向<span>${S.screenDirection} ${ic(m.layout ? 'chev-u' : 'chev-d', 14)}</span></button>
        ${m.layout ? `<div class="seg">${directions.map((dir) => `<button class="${dir === S.screenDirection ? 'on' : ''}" data-act="screen-direction" data-key="${dir}" data-keep>${dir}</button>`).join('')}</div>` : ''}`;
    },
  };
  A['screen-others'] = () => MF.update({ folded: !MF.top().folded });
  A['screen-layout'] = () => MF.update({ layout: !MF.top().layout });
  A['screen-direction'] = (el) => {
    S.screenDirection = el.dataset.key;
    MF.update({ layout: false });
  };
  A['screen-refresh'] = () => {
    const menu = MF.top();
    MF.update({ refreshing: true });
    setTimeout(() => {
      if (MF.top() === menu) MF.update({ refreshing: false });
    }, 650);
  };
  A['as-screen'] = (el) => {
    const device = MF.deviceById(el.dataset.id);
    if (!device?.online) return;
    S.screenDevice = S.screenDevice === device.id ? null : device.id;
    MF.renderOverlay();
    MF.toast(S.screenDevice ? `${device.name} 已设为${S.screenDirection}副屏` : '已断开副屏');
  };

  MF.pageNotices = () => [
    S.auth.official.notice,
    S.auth.ts.notice,
    S.host.notice,
    ...S.auth.servers.map((server) => server.notice),
  ].filter((notice, i, all) => notice && all.indexOf(notice) === i);
  MF.pops.notice = {
    align: 'right',
    cls: 'wide',
    html: () => `<div class="pop-head"><b>通知</b></div>${MF.pageNotices().map((notice) => `<div class="pop-note">${ic('info', 18, 1.7)}<div><span>${esc(notice)}</span></div></div>`).join('') || '<div class="pop-empty">暂无新通知</div>'}`,
  };

  MF.pops.account = {
    align: 'right',
    cls: 'wide',
    html() {
      const id = MF.shownIdentity();
      if (!id) {
        return `<div class="pop-acc">${MF.avatarHtml(null, 'sm')}<div><b>未登录</b><small>登录后会列出你的设备</small></div></div>
          <div class="pop-pad"><button class="btn btn-primary" data-act="login-pick">登录</button></div>`;
      }
      const auto = S.display === 'auto' || !MF.identities().some((i) => i.key === S.display);
      return `<div class="pop-acc">${MF.avatarHtml(id, 'sm')}
          <div><b>${esc(id.name)}</b><small><span class="tag ${MF.SOURCES[id.kind].cls}">${id.label}</span></small></div></div>
        <div class="pop-sep"></div>
        <button class="pop-item" data-act="account">${ic('me', 18, 1.7)}<span>我的账号</span><span class="pop-end">已登录 ${MF.identities().length}</span></button>
        <button class="pop-item" data-act="display-pick">${ic('swap', 18, 1.7)}<span>显示哪个身份</span><span class="pop-end">${auto ? '自动' : esc(id.name)}</span></button>
        ${pItem('dview', 'route', '线路与登录', ' data-view="servers"')}
        <div class="pop-sep"></div>
        <button class="pop-item danger" data-act="logout-all">${ic('logout', 18, 1.7)}<span>退出全部登录</span></button>`;
    },
  };

  MF.pops.menu = {
    align: 'right',
    html: () =>
      [
        ['file', '已接收文件', 'page-unavailable'],
        ['mail', '消息中心', 'page-unavailable'],
        ['help', '帮助与反馈', 'page-unavailable'],
        ['hand', '新手引导', 'guide-replay'],
        ['devices', '如何添加设备', 'how-add'],
        ['code', '开源与许可', 'licenses'],
        ['refresh', '检查更新', 'page-unavailable'],
      ]
        .map(([i, t, a]) => pItem(a, i, t, ` data-title="${t}"`))
        .join(''),
  };

  MF.pops.devmenu = {
    align: 'left',
    html() {
      const d = MF.deviceById(S.detail);
      if (!d) return '<div class="pop-empty">设备不可用</div>';
      const editable = !!MF.deviceAccountKey(d);
      return pItem('dev-refresh', 'refresh', '刷新') +
        pItem('dd-info', 'info', '设备详情') +
        pItem('device-rename', 'window', '重命名', ` data-id="${esc(d.id)}"${editable ? '' : ' disabled'}`) +
        `<button class="pop-item danger" data-act="device-revoke" data-id="${esc(d.id)}"${editable ? '' : ' disabled'}>${ic('trash', 18, 1.7)}<span>删除设备</span></button>`;
    },
  };

  // 锚在点击的按钮下方；外框按视口缩放过，坐标要换算回未缩放的尺寸
  A.pop = (el) => {
    const screen = el.closest('.screen');
    const sr = screen.getBoundingClientRect();
    const k = sr.width / screen.offsetWidth;
    const r = el.getBoundingClientRect();
    MF.open({ type: 'pop', name: el.dataset.pop, index: el.dataset.i, pos: { top: (r.bottom - sr.top) / k + 6, left: (r.left - sr.left) / k, right: (sr.right - r.right) / k } });
  };

  D.popHtml = function (m) {
    const P = MF.pops[m.name];
    const side = P.align === 'left' ? `left:${m.pos.left}px` : `right:${m.pos.right}px`;
    const top = P.height ? `min(${m.pos.top}px, 100% - ${P.height + 8}px)` : `${m.pos.top}px`;
    return `<div class="pop-scrim" data-scrim></div><div class="popover ${P.cls || ''}" style="top:${top};${side}">${P.html(m)}</div>`;
  };

  A.dview = (el) => {
    MF.closeAll();
    MF.setView(el.dataset.view);
  };
  A.dsec = (el) => {
    S.dcol[el.dataset.key] = !S.dcol[el.dataset.key];
    MF.renderNav();
  };
  A['dev-refresh'] = () => { MF.refresh(); MF.toast('已刷新示例设备状态，未发送网络请求'); };
})(window.MF);
