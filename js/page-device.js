// 设备详情：对照当前 PhoneDevicePage / DeviceInfo 界面，全部连接仅为离线场景演示。
window.MF = window.MF || {};
MF.pages = MF.pages || {};
MF.modals = MF.modals || {};

(function (MF) {
  const S = MF.state;
  const esc = MF.esc;
  const ic = MF.ic;
  const A = MF.actions;

  MF.MODES = {
    control: { label: '远程控制', last: '进入远控画面' },
    files: { label: '文件传输', last: '打开文件传输' },
    view: { label: '观看模式', last: '进入观看模式' },
    term: { label: '终端', last: '打开终端' },
  };

  const device = (id) => MF.deviceById(id);
  const order = (k) => (k === 'official' ? 0 : k === 'ts' ? 2 : 1);
  const boundKeys = (d) => [...d.via].sort((a, b) => order(a) - order(b));
  const reachable = (d) => MF.lines().filter((l) => l.ok && d.via.includes(l.srcKey));
  const fastest = (d) => reachable(d).sort((a, b) => a.base - b.base)[0] || null;

  // 默认选中：设备的下次线路优先，其次手动默认线路；不把未测速值标为“最快”。
  function defaultPick(d) {
    const remembered = S.nextDeviceLines && MF.line(S.nextDeviceLines[d.id]);
    if (remembered && remembered.ok && d.via.includes(remembered.srcKey)) return remembered.id;
    const cur = MF.isAuto() ? null : MF.currentLine();
    if (cur && d.via.includes(cur.srcKey)) return cur.id;
    const f = fastest(d);
    return f ? f.id : null;
  }

  function accountName(key) {
    if (key === 'official') return S.auth.official.account;
    if (key === 'ts') return S.auth.ts.name;
    const s = S.auth.servers.find((x) => 'server:' + x.id === key);
    return s ? s.account || s.name : '';
  }

  const keyLabel = (key) => (key === 'official' ? '官方服务器' : key === 'ts' ? 'Tailscale' : '自有服务器');
  const keyLogin = (key) => (key === 'official' ? 'login-official' : key === 'ts' ? 'login-ts' : 'add-server');

  /* —— 详情页 —— */
  MF.pages.deviceDetail = function () {
    const d = device(S.detail);
    if (!d) return '<div class="footnote">设备不可用，请返回设备列表。</div>';
    const on = d.online;
    // 本机正在远控它（小窗在后台）：画面上提示“已建立远程连接”，点一下回到远控
    const mine = MF.controllers(d).some((c) => c.local);
    const head = `<div class="dd-head">
      <button class="icon-btn dd-back" data-act="dd-back" aria-label="返回">${ic('chev-l', 26, 2)}</button>
      <span class="dd-pill${on ? ' on' : ''}">${on ? '在线' : '离线'}</span>
      <h2 class="dd-name">${esc(d.name)}</h2>
      ${MF.streamSettingsButton(d)}
      <button class="icon-btn" data-act="dd-info" aria-label="更多">${ic('more', 22)}</button>
    </div>`;
    if (d.local) return MF.pages.devices();
    const connectionBar = MF.ctlBar(d);
    const readiness = d.assistanceUnknown ? '<p class="device-readiness">TS 组网在线。同账号设备打开应用后可直接连接。</p>' : '';
    const power = mine ? MF.ctlCover('ss-restore', '回到远控') : `<span class="dd-power${on ? '' : ' off'}">${ic('power', 34, 2.2)}</span>`;
    const screen = (cls) =>
      `<div class="dd-screen${cls}" role="button" tabindex="0" data-act="${mine ? 'ss-restore' : 'dd-connect'}" data-mode="control" aria-label="${mine ? '回到远控' : '连接'}">${MF.thumbHtml(d)}${power}</div>`;

    if (d.os === 'win') {
      const acts = [
        ['files', 'folder', '文件传输'],
        ['view', 'play', '观看模式'],
        ['term', 'terminal', '终端'],
      ];
      return `${head}${connectionBar}${readiness}
        <div class="dd-card${on ? '' : ' offline'}">
          ${screen('')}
          <div class="dd-actions">
            ${acts.map(([mode, icon, label]) => `<button class="dd-act" data-act="${mode === 'view' ? 'dd-connect' : 'page-unavailable'}" data-title="${label}" data-mode="${mode}"${on ? '' : ' disabled'}>${ic(icon, 26, 1.6)}<span>${label}</span></button>`).join('')}
            <button class="dd-act" data-act="dd-info">${ic('grid', 26, 1.6)}<span>更多</span></button>
          </div>
        </div>
        <div class="small-title dd-sub"><span>快速启动</span></div>
        <button class="dd-quick" data-act="page-unavailable" data-title="添加应用"><span class="dd-plus">${ic('plus', 26, 1.8)}</span>添加应用</button>`;
    }

    return `${head}${connectionBar}${readiness}
      <div class="dd-card dd-portrait${on ? '' : ' offline'}">
        ${screen(' tall')}
        <button class="dd-foot" data-act="dd-info">${ic('info', 24, 1.6)}<span>设备详情</span></button>
      </div>`;
  };

  /* —— 连接前选线路 —— */
  MF.optRow = function (l, pick, fast, act = 'cr-pick') {
    const src = MF.SOURCES[l.src];
    const tag = fast && fast.id === l.id && MF.latOf(l) != null ? ' <span class="tag" style="--c:var(--good)">最快</span>' : '';
    return `<button class="opt${l.id === pick ? ' sel' : ''}${l.ok ? '' : ' dis'}" data-act="${l.ok ? act : 'noop'}" data-id="${l.id}">
      <span class="sq ${l.ok ? src.cls : 'c-off'}">${ic(src.icon, 14, 2.2)}</span>
      <span class="opt-main"><span class="opt-title">${esc(l.name)}${tag}</span><span class="opt-sub">${esc(l.offline ? '服务器离线' : l.sub)}</span></span>
      ${MF.latHtml(l)}
      <span class="ck">${ic('check', 20, 2.2)}</span>
    </button>`;
  };

  // 协助伙伴通过验证码确认身份，线路来自本机当前可用的登录来源。
  function routeTarget(m) {
    if (!m.target) return device(m.id);
    const via = MF.assistanceProfiles().map((profile) => profile.key);
    if (S.auth.ts.loggedIn && S.auth.ts.ready && !S.auth.ts.reconnecting) via.push('ts');
    return { ...m.target, via };
  }

  MF.modals['connect-route'] = (m) => {
    const d = routeTarget(m);
    if (!d || d.local) return '<div class="dlg-title">设备不可连接</div><div class="dlg-desc">请在另一台设备上发起远程协助。</div><div class="btn-row"><button class="btn btn-secondary" data-act="close">关闭</button></div>';
    const fast = fastest(d);
    const selected = MF.line(m.pick);
    if (!selected || !selected.ok || !d.via.includes(selected.srcKey)) m.pick = defaultPick(d);
    const groups = boundKeys(d)
      .map((key) => {
        const ok = MF.srcOk(key);
        const lines = MF.lines().filter((l) => l.srcKey === key);
        const rows =
          ok && lines.length
            ? lines.map((l) => MF.optRow(l, m.pick, fast)).join('')
            : `<button class="opt" data-act="${keyLogin(key)}">
                <span class="sq c-off">${ic(MF.SOURCES[key.startsWith('server:') ? 'server' : key].icon, 14, 2.2)}</span>
                <span class="opt-main"><span class="opt-title">未登录</span><span class="opt-sub">这台设备也绑定了${keyLabel(key)}，登录后可多一条路</span></span>
                <span class="link" style="font-size:14px;flex:none">去登录</span></button>`;
        return `<div class="opt-group"><span>${keyLabel(key)}</span><span>${ok ? esc(accountName(key)) : '未登录'}</span></div>${rows}`;
      })
      .join('');
    const description = m.target ? `设备 ID · ${d.partnerId}` : `${d.name} 绑定了 ${d.via.length} 个账号，下面是你已登录的线路`;
    return `<div class="dlg-title">${MF.MODES[m.mode].label} · 选择线路</div>
      <div class="dlg-desc" style="padding-bottom:4px">${esc(description)}</div>
      <div class="dialog-body">${groups}</div>
      <div class="btn-row">
        <button class="btn btn-secondary" data-act="close">取消</button>
        <button class="btn btn-primary" data-act="cr-go"${m.pick ? '' : ' disabled'}>连接</button>
      </div>`;
  };

  /* —— 设备信息 —— */
  MF.modals['device-info'] = (m) => {
    const d = device(m.id);
    if (!d) return '<div class="dlg-title">设备不可用</div><div class="btn-row"><button class="btn btn-secondary" data-act="close">关闭</button></div>';
    const rows = boundKeys(d)
      .map((key) => {
        const ok = MF.srcOk(key);
        return `<div class="dlg-row">${MF.srcTag(key)}<span class="v">${ok ? esc(accountName(key)) : '<span style="color:var(--on-surface-2)">未登录</span>'}</span></div>`;
      })
      .join('');
    return `<div class="dlg-title">${esc(d.name)}</div>
      <div class="dlg-desc">${d.os === 'win' ? 'Windows' : d.os === 'android' ? 'Android' : '系统未提供'} · ${d.online ? '在线' : esc(d.seen || '离线')}${d.local ? ' · 本机' : ''}</div>
      <div class="dialog-body">
        <div class="dlg-row"><span class="k">${String(d.did || '').includes('.') ? 'Tailnet IP' : '设备 ID'}</span><span class="v num">${esc(d.local ? MF.fmtId(d.did) : d.did || d.id)}</span></div>
        ${!d.local && d.tsNode ? `<div class="dlg-row"><span class="k">TS 节点</span><span class="v">${esc(d.tsNode)}</span></div>` : ''}
        ${d.local ? MF.localDeviceHtml(d, S.device === 'desktop') : ''}
        <div class="dlg-section">绑定账号 ${d.via.length}</div>
        ${rows}
        ${MF.deviceAccountKey(d) ? `<button class="row danger device-revoke-row" data-act="device-revoke" data-id="${esc(d.id)}"><span class="row-main"><span class="row-title">删除设备</span><span class="row-sub">撤销该账号下的设备注册</span></span>${ic('chev-r', 18)}</button>` : ''}
      </div>
      <div class="btn-row">${S.device === 'phone' || MF.deviceAccountKey(d) ? `<button class="btn btn-secondary" data-act="device-rename" data-id="${esc(d.id)}">重命名</button>` : ''}<button class="btn btn-primary" data-act="close">完成</button></div>`;
  };

  /* —— 动作 —— */
  A['open-device'] = (el) => {
    S.detail = el.dataset.id;
    MF.renderPage();
  };
  A['dd-back'] = () => {
    S.detail = null;
    MF.renderPage();
  };
  A['dd-info'] = () => MF.open({ type: 'device-info', id: S.detail });
  A['dd-connect'] = (el) => {
    const d = device(S.detail);
    if (!d) return MF.toast('设备不可用');
    if (d.local) return MF.toast('这是本机，请在另一台设备上发起远程协助');
    if (!d.online) return MF.toast('设备离线，暂时连不上');
    const mode = el.dataset.mode || 'control';
    if (mode !== 'control' && mode !== 'view') return MF.toast(`「${MF.MODES[mode]?.label || '此功能'}」当前尚未接入`);
    S.routeDiscovered = true;
    MF.open({ type: 'connect-route', id: d.id, mode, pick: null });
  };
  A['cr-pick'] = (el) => MF.update({ pick: el.dataset.id });
  A['cr-go'] = () => {
    const m = MF.top();
    const d = routeTarget(m);
    const line = MF.line(m.pick);
    if (!d || d.local || !line || !line.ok || !d.via.includes(line.srcKey)) return MF.toast('当前没有可连接的设备线路');
    MF.close();
    MF.startConnect(m.target || d, line, m.mode);
  };
})(window.MF);
