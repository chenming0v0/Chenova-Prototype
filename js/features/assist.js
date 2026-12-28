// 远程协助、最近连接与收藏设备。
window.MF = window.MF || {};
MF.pages = MF.pages || {};
MF.modals = MF.modals || {};

(function (MF) {
  const S = MF.state, A = MF.actions, esc = MF.esc, ic = MF.ic;
  const profiles = () => MF.assistanceProfiles();
  const owner = () => profiles()[0] || null;
  MF.assistReady = () => !!owner() && /^\d{3} \d{3} \d{3}$/.test(S.partnerId) && !S.assistanceBusy;
  const partnerField = () => `<div class="field"><label for="partner-id">伙伴的设备 ID</label>
      <input id="partner-id" class="input num" data-bind="partnerId" value="${esc(S.partnerId)}" inputmode="numeric" placeholder="请输入设备 ID" autocomplete="off"></div>`;
  const connectButton = (desktop) => {
    if (!MF.identities().length) return `<button class="btn btn-primary" data-act="login-pick">${desktop ? '登录后连接' : '登录后开始远控'}</button>`;
    if (!owner()) return desktop ? '<button class="btn btn-primary" data-act="dview" data-view="all">去全部设备</button>' : '<div class="footnote">请先登录伙伴所在的服务器</div>';
    return `<button class="btn btn-primary" data-act="assist-start" data-ready-btn${MF.assistReady() ? '' : ' disabled'}>${desktop ? '连接' : '开始远控'}</button>`;
  };
  const emptyHost = () => !MF.identities().length ? '登录后，同账号设备可直接连接本机。' : S.auth.ts.loggedIn && !profiles().length ? '同账号设备可从设备列表通过 Tailscale 连接本机。' : '本机尚未登记，请查看服务器状态。';
  const hostBody = () => owner() ? MF.assistHost() : `<div class="host-empty">${emptyHost()}</div>`;
  const hostSwitch = () => owner() ? MF.assistSwitch() : '';
  const error = () => S.assistError ? `<div class="field-err assist-error" role="status">${esc(S.assistError)}</div>` : '';

  MF.pages.assist = () => {
    return `<div class="large-title"><h2>远程协助</h2></div>
      <div class="assist-card"><h3><span class="assist-title">本设备</span>${hostSwitch()}</h3>${hostBody()}</div>
      <div class="assist-card current-assist"><h3>远控伙伴设备</h3>${partnerField()}${connectButton(false)}${error()}
      <div class="assist-links"><button class="link" data-act="recent">最近连接</button><span class="sep"></span><button class="link" data-act="favorites">收藏设备</button></div></div>`;
  };

  MF.assistDesktopHtml = () => {
    const recent = S.recent.map((entry, i) => {
      if (!MF.isPartnerEntry(entry)) return '';
      const favorite = S.favorites.find((f) => f.id === entry.id);
      return `<span class="dk-chip">
        <button class="dk-chip-star${favorite ? ' on' : ''}" data-act="chip-fav" data-i="${i}" aria-label="${favorite ? '取消收藏' : '收藏'}">${ic('star', 15)}</button>
        <button data-act="chip-use" data-i="${i}">${esc(favorite?.name || entry.name || entry.id)}</button>
        <button class="dk-chip-x" data-act="chip-del" data-i="${i}" aria-label="删除">${ic('close', 13)}</button>
      </span>`;
    }).join('');
    return `<div class="large-title dk-title"><h2>远程协助</h2></div>
      <div class="dk-panel"><div class="dk-panel-head"><h3 class="assist-title">本设备</h3>${hostSwitch()}</div><div class="dk-panel-body">${hostBody()}</div></div>
      <div class="dk-panel"><div class="dk-panel-head"><h3>远控伙伴设备</h3></div>
      <div class="dk-panel-body current-assist">
      <div class="assist-desktop-fields">${partnerField()}${connectButton(true)}</div>${error()}
      <div class="dk-recent-head"><span>最近连接</span>${recent ? `<button class="link" data-act="recent-clear">${ic('trash',15)}清除记录</button>` : ''}</div><div class="dk-chips">${recent || '<span class="si-muted">还没有记录</span>'}</div></div></div>`;
  };

  MF.modals.recent = () => {
    const rows = S.recent.map((entry, i) => {
      if (!MF.isPartnerEntry(entry)) return '';
      return `<button class="row" data-act="recent-open" data-i="${i}">
        <span class="src-sq" style="--c:var(--surface-3);color:var(--on-surface)">${ic('assist', 18)}</span>
        <span class="row-main"><span class="row-title">${esc(entry.name)}</span><span class="row-sub">${esc(entry.id)} · ${esc(entry.path || MF.profileLabel(entry.profileId))}</span></span>
        <span class="row-end">${esc(entry.when)}</span></button>`;
    }).join('');
    return `<div class="dlg-title">最近连接</div><div class="dialog-body">${rows || '<div class="footnote">还没有连接记录</div>'}</div>
      <div class="btn-row"><button class="btn btn-secondary" data-act="recent-clear">清除最近</button><button class="btn btn-secondary" data-act="close">关闭</button></div>`;
  };

  A['assist-start'] = () => {
    S.assistError = '';
    if (!MF.assistReady()) { S.assistError = '请输入九位设备 ID'; MF.renderPage(); return; }
    if (MF.isOwnDevice(S.partnerId)) {
      S.assistError = MF.ownDeviceMessage;
      MF.renderPage();
      return;
    }
    const peer = MF.PARTNERS.find((p) => p.id === S.partnerId);
    const profileId = peer?.profileId || S.assistProfileId || owner().key;
    if (!profiles().some((p) => p.key === profileId)) {
      S.assistError = '请登录伙伴所在的服务器';
      MF.renderPage();
      return;
    }
    if (peer?.offline) {
      S.assistError = '伙伴设备当前离线';
      MF.renderPage();
      return;
    }
    const favorite = S.favorites.find((f) => f.id === S.partnerId && f.profileId === profileId);
    const target = { name: favorite?.name || peer?.name || S.partnerId, profileId, partnerId: S.partnerId };
    MF.renderPage();
    MF.open({ type: 'assist-code', target, code: MF.favoriteCode(favorite) });
    document.querySelector('#partner-device-code')?.focus();
  };
  MF.modals['assist-code'] = (m) => `<div class="dlg-title">输入设备验证码</div>
    <div class="dlg-desc">设备 ID · ${esc(m.target.partnerId)}</div>
    <div class="field assist-custom">
      <input id="partner-device-code" class="input num" data-mbind="code" value="${esc(m.code)}" maxlength="16" aria-label="设备验证码" placeholder="请输入设备验证码" autocomplete="off" autocapitalize="off" spellcheck="false">
      ${m.err ? `<div class="field-err" role="alert">${esc(m.err)}</div>` : ''}
    </div>
    <div class="btn-row">
      <button class="btn btn-secondary" data-act="close">取消</button>
      <button class="btn btn-primary" data-act="assist-confirm">下一步</button>
    </div>`;
  A['assist-confirm'] = () => {
    const { target, code } = MF.top();
    const peer = MF.PARTNERS.find((p) => p.id === target.partnerId && p.profileId === target.profileId);
    if (!MF.validAssistCode(code) || (peer && peer.code !== code && peer.customCode !== code)) {
      MF.update({ err: '验证码无效或已过期，请重新输入', code: '' });
      document.querySelector('#partner-device-code')?.focus();
      return;
    }
    MF.close();
    S.routeDiscovered = true;
    MF.open({ type: 'connect-route', target, mode: 'control', pick: null });
  };
  A.recent = () => MF.open({type:'recent'});
  A['recent-open'] = (el) => {
    const entry = S.recent[el.dataset.i];
    if (!MF.isPartnerEntry(entry)) return;
    MF.closeAll();
    S.assistProfileId = entry.profileId;
    S.partnerId = MF.fmtId(entry.id);
    S.assistError = '';
    MF.setTab('assist');
  };
  A['recent-clear'] = () => { S.recent = []; MF.refresh(); };
  A['chip-use'] = A['recent-open'];
  A['chip-del'] = (el) => { S.recent.splice(Number(el.dataset.i),1); MF.renderPage(); };
})(window.MF);
