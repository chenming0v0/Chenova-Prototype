// 外壳渲染、手机与 Windows 页面切换、弹层显示和视口缩放。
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
  MF.TABS = TABS;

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
    MF.fit();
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
        MF.renderReview();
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
    MF.savePrefs();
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


})(window.MF);
