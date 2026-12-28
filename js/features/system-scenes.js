// 当前软件的系统设置、Android 特权和被控保护场景。全部仅修改原型内存，不操作操作系统。
window.MF = window.MF || {};
MF.modals = MF.modals || {};

(function (MF) {
  const S = MF.state;
  const A = MF.actions;
  const esc = MF.esc;
  const ic = MF.ic;
  const fresh = () => ({
    protectionEnabled: true,
    protectionPhase: 'active',
    protectionPeer: '示例控制端',
    protectionError: '',
    diagnostics: { enabled: false, hasLogs: false, message: '' },
    desktop: { autoStart: null, preventSleep: null, status: 'unknown' },
    deviceNames: {},
    revokedSources: {},
    privilege: {
      selected: 'accessibility', draft: 'accessibility', showMissing: false, ready: {}, busy: false, message: '',
      backgroundEnabled: false, backgroundRunning: false, backgroundBusy: false,
      recoveryEnabled: false, recoveryPermission: false,
    },
  });
  S.systemSync = S.systemSync || fresh();
  const sys = () => S.systemSync;
  const redraw = () => MF.refresh();
  const renderShell = () => { MF.renderShell(); MF.renderReview(); };
  const button = (act, title, attrs = '', primary = false) => `<button class="btn ${primary ? 'btn-primary' : 'btn-secondary'}" data-act="${act}" ${attrs}>${title}</button>`;
  const toggle = (act, on, label, attrs = '') => `<button class="switch${on ? ' on' : ''}" data-act="${act}" role="switch" aria-checked="${on}" aria-label="${esc(label)}" ${attrs}></button>`;
  const settingRow = (icon, title, description, end, desktop) => `<div class="sync-setting-row${desktop ? ' desktop-setting' : ''}">${desktop ? `<span class="sync-setting-icon">${ic(icon, 22)}</span>` : ''}<span class="sync-setting-main"><span>${title}</span>${description ? `<small>${esc(description)}</small>` : ''}</span><span class="sync-setting-end">${end || ''}</span></div>`;
  const PRIVILEGES = [
    { id: 'root', title: 'Root', icon: 'key', detected: false, detail: '使用 Root 直接控制输入与特权截屏，并可用于授予无障碍自动恢复权限。', action: '申请 Root 授权' },
    { id: 'shizuku', title: 'Shizuku', icon: 'bolt', detected: true, detail: '使用 Shizuku 直接控制输入与特权截屏，并可用于授予无障碍自动恢复权限。', action: '请求 Shizuku 授权' },
    { id: 'accessibility', title: '普通无障碍', icon: 'me', detected: true, detail: '仅使用系统无障碍控制输入；连接时仍需系统录屏授权。', action: '打开无障碍设置' },
  ];
  const privilegeById = (id) => PRIVILEGES.find((p) => p.id === id) || PRIVILEGES[PRIVILEGES.length - 1];
  const selectedPrivilege = () => privilegeById(sys().privilege.selected);
  const draftPrivilege = () => privilegeById(sys().privilege.draft || sys().privilege.selected);

  MF.resetSystemScenes = () => { S.systemSync = fresh(); S.hostProtected = false; };
  MF.systemSettingsHtml = (section, desktop = false) => {
    const q = sys();
    if (section === 'general') {
      if (!desktop) return '';
      const systemRow = (key, icon, title, detail) => {
        const value = q.desktop[key];
        const unavailable = q.desktop.status === 'unavailable';
        const busy = q.desktop.status === 'busy';
        const end = busy ? '<span>处理中…</span>' : unavailable ? `<span>不可用</span><button class="sync-small-btn" data-act="desktop-system-refresh">刷新</button>` : value === null ? `<span>未确认</span><button class="sync-small-btn" data-act="desktop-system-refresh">刷新</button>` : `<span>${value ? '开' : '关'}</span>${toggle('desktop-system-toggle', value, title, `data-key="${key}"`)}`;
        return settingRow(icon, title, unavailable ? '此场景中系统能力不可用（示例）' : detail, end, true);
      };
      return `${systemRow('autoStart', 'power', '开机自动启动', '登录 Windows 后自动启动')}${systemRow('preventSleep', 'bolt', '防止电脑休眠', '休眠后无法被远控，建议开启')}${settingRow('image', '超级屏', '虚拟显示驱动状态由真实客户端提供；原型未检测本机', '未确认', true)}`;
    }
    if (section === 'safe') return `${settingRow('shield', '被控时保护应用配置', desktop ? '被远控时显示保护界面；关闭后允许远程操作本应用' : '被远控时显示保护界面，阻止修改应用设置', toggle('system-protection-toggle', q.protectionEnabled, '被控时保护应用配置'), desktop)}${!desktop ? `<button class="row plain sync-full-row" data-act="privileges"><span class="row-main"><span class="row-title">特权管理</span><span class="row-sub">${esc(selectedPrivilege().title)}</span></span><span class="chev">${ic('chev-r', 18)}</span></button>` : ''}`;
    if (section === 'about') {
      if (desktop) return '';
      return `${settingRow('code', '记录诊断日志', '', toggle('diagnostic-toggle', q.diagnostics.enabled, '记录诊断日志'), false)}<div class="sync-footnote">开启后复现问题；如果应用退出，重新打开后从这里导出日志。</div><div class="sync-padded">${button('diagnostic-export', '导出诊断日志', q.diagnostics.hasLogs ? '' : 'disabled')}</div>${q.diagnostics.message ? `<div class="sync-footnote" role="status">${esc(q.diagnostics.message)}</div>` : ''}<div class="sync-footnote">原型只导出带“示例”标识的文本，不读取本机日志。</div>`;
    }
    return '';
  };

  const isPrivilegedMode = (id = sys().privilege.selected) => id === 'root' || id === 'shizuku';
  // 对照 AndroidPrivilegeManager.kt：授权 WRITE_SECURE_SETTINGS 只走 Root 或 Shizuku。
  const canGrantRecovery = () => { const p = sys().privilege; return (!!p.ready.root || !!p.ready.shizuku) && !p.busy; };
  // 对照 AccessibilityRecovery.kt：开启自动恢复需 WRITE_SECURE_SETTINGS；关闭始终允许。
  const canToggleRecovery = () => { const p = sys().privilege; return (!!p.recoveryPermission || !!p.recoveryEnabled) && !p.busy; };

  MF.privilegeHtml = (m = null, still = false) => {
    const p = sys().privilege;
    const applied = selectedPrivilege();
    const draft = draftPrivilege();
    const appliedReady = !!p.ready[applied.id];
    const draftReady = !!p.ready[draft.id];
    const hasPendingChange = draft.id !== applied.id;
    const phone = S.device === 'phone';
    const privilegedCapture = isPrivilegedMode(applied.id) && appliedReady;
    const grantRecoveryEnabled = canGrantRecovery();
    const toggleRecoveryEnabled = canToggleRecovery();
    const bgToggleDisabled = p.backgroundBusy && !p.backgroundEnabled;
    const backgroundSub = p.backgroundBusy
      ? '启动中…'
      : !p.backgroundEnabled
        ? '未开启'
        : p.backgroundRunning
          ? (privilegedCapture ? '运行中 · 可特权共享' : '运行中 · 共享仍需录屏确认')
          : '已停止';
    const recoverySub = !p.recoveryPermission
      ? (p.recoveryEnabled ? '权限已失效，点开关可关闭' : '需先授予安全设置权限')
      : p.recoveryEnabled
        ? '已开启'
        : '未开启';
    const modes = PRIVILEGES.filter((item) => item.detected || item.id === applied.id || item.id === draft.id || p.showMissing);
    const modeRows = modes.map((item) => {
      const isSelected = item.id === draft.id;
      const isApplied = item.id === applied.id;
      const isReady = !!p.ready[item.id];
      const statusText = isSelected && p.busy
        ? '正在处理授权…'
        : isSelected && p.message
          ? '授权未完成，可重试'
          : isReady
            ? '已授权 · 可用'
            : item.detected
              ? '已检测到 · 等待授权'
              : '未检测到';
      const subCls = isSelected && p.message ? ' is-error' : !isSelected && isReady ? ' is-ready' : '';
      return `<button class="row priv-opt${isSelected ? ' sel' : ''}${!item.detected && !isReady ? ' is-dim' : ''}" data-act="privilege-select" data-key="${item.id}" role="radio" aria-checked="${isSelected}" ${p.busy ? 'disabled' : ''}>
        <span class="row-ic">${ic(item.icon, 22, 1.7)}</span>
        <span class="row-main"><span class="row-title priv-title-line"><span>${item.title}</span>${isApplied ? '<span class="priv-badge">当前应用</span>' : ''}</span><span class="row-sub${subCls}">${statusText}</span></span>
        <span class="priv-ck" aria-hidden="true">${ic('check', 20, 2.2)}</span>
      </button>`;
    }).join('');
    const actionTitle = p.busy ? '正在处理授权…' : draftReady ? `${draft.title} 授权管理` : draft.action;
    const actionState = p.busy
      ? '<span class="priv-state is-busy">处理中</span>'
      : draftReady
        ? '<span class="priv-state is-ready">已授权</span>'
        : p.message
          ? '<span class="priv-state is-error">未取得</span>'
          : '<span class="priv-state">未授权</span>';
    const applyLabel = hasPendingChange ? `应用「${draft.title}」` : `已应用 · ${applied.title}`;
    const applyHint = hasPendingChange
      ? (draftReady
        ? `点击应用后，新连接将切换为 ${draft.title} 控制输入`
        : `${draft.title}尚未授权，应用后可随时前往授权；未授权前仅观看`)
      : (appliedReady
        ? `当前使用 ${applied.title} 控制输入`
        : `当前已应用 ${applied.title}，完成授权后可控制输入`);
    return `<section class="privilege-screen${phone ? ' is-phone' : ''}${still ? ' still' : ''}" aria-label="可用特权">
      ${phone ? `<div class="statusbar"><span class="num">${MF.clock()}</span><span class="sb-icons">${MF.statusIcons()}</span></div>` : ''}
      <header class="dd-head priv-head">
        <button class="icon-btn dd-back" data-act="close" aria-label="返回">${ic('chev-l', 26, 2)}</button>
        <h2 class="priv-head-title">可用特权</h2>
      </header>
      <div class="privilege-scroll">
        <div class="priv-inner">
          <div class="card" role="radiogroup" aria-label="远程控制方式">
            ${modeRows}
            <button class="row priv-add" data-act="privilege-show-missing" ${p.busy ? 'disabled' : ''}>
              <span class="row-ic">${ic(p.showMissing ? 'chev-u' : 'plus', 20, 1.9)}</span>
              <span class="row-main"><span class="row-title">${p.showMissing ? '收起未检测到的方式' : '添加其他授权方式'}</span></span>
              <span class="row-end"><span class="chev">${ic('chev-r', 18)}</span></span>
            </button>
          </div>

          <div class="card">
            <button class="row plain" data-act="privilege-action" ${p.busy ? 'disabled' : ''}>
              <span class="row-main"><span class="row-title${!draftReady && !p.busy ? ' is-link' : ''}">${actionTitle}</span><span class="row-sub">${esc(draft.detail)}</span></span>
              <span class="row-end">${actionState}<span class="chev">${ic('chev-r', 18)}</span></span>
            </button>
            <div class="priv-apply-panel">
              <button class="btn btn-primary" data-act="privilege-apply" ${!hasPendingChange || p.busy ? 'disabled' : ''}>${applyLabel}</button>
              <div class="priv-apply-hint">${esc(applyHint)}</div>
            </div>
          </div>

          <div class="card">
            <div class="row plain priv-static${bgToggleDisabled ? ' is-disabled' : ''}" aria-disabled="${bgToggleDisabled}">
              <span class="row-main"><span class="row-title">后台接收连接 / 开机恢复</span><span class="row-sub${p.backgroundEnabled && p.backgroundRunning && !p.backgroundBusy ? ' is-ready' : ''}">${backgroundSub}</span></span>
              <span class="row-end">${toggle('privilege-background-toggle', p.backgroundEnabled, '后台接收连接和开机恢复', bgToggleDisabled ? 'disabled' : '')}</span>
            </div>
            ${p.backgroundEnabled && !p.backgroundRunning && !p.backgroundBusy ? `<button class="row plain" data-act="privilege-background-restore">
              <span class="row-main"><span class="row-title is-link">恢复后台接收</span></span>
              <span class="row-end"><span class="chev">${ic('chev-r', 18)}</span></span>
            </button>` : ''}
            <div class="row plain priv-static${toggleRecoveryEnabled ? '' : ' is-disabled'}" aria-disabled="${!toggleRecoveryEnabled}">
              <span class="row-main"><span class="row-title">无障碍自动恢复</span><span class="row-sub${p.recoveryPermission && p.recoveryEnabled ? ' is-ready' : ''}">${recoverySub}</span></span>
              <span class="row-end">${toggle('privilege-recovery-toggle', p.recoveryEnabled, '无障碍自动恢复', toggleRecoveryEnabled ? '' : 'disabled')}</span>
            </div>
            ${!p.recoveryPermission ? `<button class="row plain${grantRecoveryEnabled ? '' : ' is-disabled'}" data-act="privilege-recovery-grant" ${grantRecoveryEnabled ? '' : 'disabled'}>
              <span class="row-main"><span class="row-title">授权自动恢复</span></span>
              <span class="row-end"><span>${grantRecoveryEnabled ? '未授权' : '需 Root/Shizuku'}</span><span class="chev">${ic('chev-r', 18)}</span></span>
            </button>
            <button class="row plain" data-act="privilege-adb">
              <span class="row-main"><span class="row-title">复制 ADB 授权命令</span></span>
              <span class="row-end"><span class="chev">${ic('chev-r', 18)}</span></span>
            </button>` : ''}
            <button class="row plain" data-act="privilege-battery">
              <span class="row-main"><span class="row-title">后台与电池设置</span></span>
              <span class="row-end"><span class="chev">${ic('chev-r', 18)}</span></span>
            </button>
          </div>

          <div class="card priv-help-card">
            <div class="priv-help-title">如何选择？</div>
            <div class="priv-help-item"><strong>Root / Shizuku</strong><span>直接控制输入与特权截屏，可一键授予自动恢复权限</span></div>
            <div class="priv-help-item"><strong>普通无障碍</strong><span>仅用无障碍控制输入，仍需录屏授权</span></div>
          </div>
        </div>
      </div>
    </section>`;
  };

  MF.hostProtectionHtml = () => {
    const q = sys();
    const busy = q.protectionPhase === 'stopping';
    const preparing = q.protectionPhase === 'preparing';
    const failure = q.protectionPhase === 'error';
    return `<section class="host-protection-screen" aria-label="被控保护"><div class="host-protection-content"><div class="protection-emblem"><img src="${esc(MF.IMG.logo)}" alt="辰夕易达"><span>${ic('shield', 34, 1.6)}</span></div><h1>客户端保护已开启</h1><p>本机正在接受远程控制，应用配置已锁定</p><div class="protection-status">${busy ? '正在断开远控' : preparing ? '正在准备被控连接' : failure ? '正在断开远控' : '远程连接进行中'}</div><strong class="protection-peer">连接设备：${esc(q.protectionPeer)}</strong>${button('host-disconnect', busy ? '正在断开…' : failure ? '重试断开' : '断开远控', busy ? 'disabled' : '', true)}<small>断开连接后即可修改配置</small>${q.protectionError ? `<p class="sync-error" role="status">${esc(q.protectionError)}</p>` : ''}<div class="sync-screen-note">主机保护界面示例 · 当前没有真实远程连接</div>${busy ? `<div class="sync-demo-controls"><span>断开结果示例</span><button data-act="host-disconnect-result" data-key="success">已断开</button><button data-act="host-disconnect-result" data-key="failure">断开失败</button></div>` : ''}</div></section>`;
  };

  MF.modals['system-permission'] = (m) => {
    const selected = draftPrivilege();
    const content = {
      privilege: [selected.action, `${selected.detail} 真实客户端会打开相应授权入口；此原型不会打开系统设置。`],
      recovery: ['授权自动恢复', '真实客户端仅通过已授权的 Root 或 Shizuku 执行 pm grant android.permission.WRITE_SECURE_SETTINGS；普通无障碍无法授予此权限。此原型不会修改系统设置。'],
      battery: ['后台与电池设置', '真实客户端会打开 Android 后台与电池设置。请按系统说明允许必要的后台活动；此原型不会打开设置。'],
      adb: ['复制 ADB 授权命令', 'ADB 命令由真实 Android 客户端生成（pm grant <包名> android.permission.WRITE_SECURE_SETTINGS）。离线原型不执行或连接 ADB。'],
    }[m.kind] || ['系统操作', '原型展示'];
    const grantable = m.kind === 'privilege' || m.kind === 'recovery';
    return `<div class="dlg-title">${esc(content[0])}</div><div class="dlg-desc">${esc(content[1])}</div><div class="sync-demo-note">仅演示状态变化，不获得任何真实权限</div><div class="btn-row">${button('close', '返回')}${grantable ? `${button('privilege-grant-result', '演示拒绝', 'data-key="denied"')}${button('privilege-grant-result', '演示已授权', 'data-key="granted"', true)}` : ''}</div>`;
  };
  MF.modals.diagnostics = () => `<div class="dlg-title">诊断日志</div><div class="dlg-desc">手机设置中的诊断场景</div><div class="dialog-body">${MF.systemSettingsHtml('about', false)}</div><div class="btn-row">${button('close', '关闭')}</div>`;

  MF.deviceView = (device) => {
    if (!device) return device;
    const revoked = sys().revokedSources[device.id] || [];
    return { ...device, name: sys().deviceNames[device.id] || device.name, via: (device.via || []).filter((source) => !revoked.includes(source)) };
  };
  const rawDevice = (id) => {
    if (id === 'local-device') return MF.currentLocalDevice ? MF.currentLocalDevice() : { id, name: MF.LOCAL?.name || '本机', did: id, via: MF.identities().map((i) => i.key), local: true };
    return MF.DEVICES.find((d) => d.id === id);
  };
  function deviceTarget(id, preferred) {
    const d = MF.deviceView(rawDevice(id));
    if (!d) return null;
    const source = preferred || d.via.find((key) => key !== 'ts' && MF.srcOk(key));
    if (!source || source === 'ts' || !d.via.includes(source) || !MF.srcOk(source)) return null;
    const profile = source === 'official' ? { name: '官方服务器', url: '官方配置地址', account: S.auth.official.account } : S.auth.servers.find((s) => 'server:' + s.id === source);
    if (!profile) return null;
    return { id: d.id, name: d.name, did: d.did || d.id, source, profileName: profile.name, url: profile.url, account: profile.account || '示例账号', local: d.id === 'local-device' || !!d.local };
  }
  const deviceRow = (key, value) => `<div class="dlg-row"><span class="k">${key}</span><span class="v">${esc(value)}</span></div>`;
  MF.modals['device-rename'] = (m) => `<div class="dlg-title">重命名设备</div><div class="dlg-desc">${esc(m.target.profileName)} · 服务端设备名称</div><div class="dialog-body"><div class="field"><label>设备名称</label><input class="input" data-mbind="name" value="${esc(m.name)}" maxlength="64" placeholder="最多64个字符"></div>${m.err ? `<div class="sync-error" role="status">${esc(m.err)}</div>` : ''}<div class="sync-demo-note">只修改原型设备列表，不同步到真实服务器</div></div><div class="btn-row">${button('close', '取消')}${button('device-rename-save', '保存', '', true)}</div>`;
  MF.modals['device-revoke'] = (m) => `<div class="dlg-title">删除设备</div><div class="dlg-desc">将撤销此设备在该账号下的注册与授权会话，再次使用需要重新注册。${m.target.local ? '这是本机设备；撤销后将停止该来源的连接，并暂停自动注册。' : ''}</div><div class="dialog-body">${deviceRow('设备名称', m.target.name)}${deviceRow('设备 ID', m.target.did)}${deviceRow('来源服务器', `${m.target.profileName} · ${m.target.url}`)}${deviceRow('登录账号', m.target.account)}${m.err ? `<div class="sync-error" role="status">${esc(m.err)}</div>` : ''}<div class="sync-demo-note">仅撤销原型中选定来源的示例注册；不删除其他账号或 Tailnet 设备</div></div><div class="btn-row">${button('close', '取消')}<button class="btn btn-danger" data-act="device-revoke-confirm">确认撤销</button></div>`;
  function unchangedTarget(m) {
    const current = deviceTarget(m.target.id, m.target.source);
    return !!current && current.account === m.target.account && current.url === m.target.url && current.name === m.target.name;
  }
  A['device-rename'] = (el) => {
    const target = deviceTarget(el.dataset.id, el.dataset.source);
    if (!target) return MF.toast('请在设备或 Tailnet 管理端更改名称；当前没有可操作的账号来源');
    MF.open({ type: 'device-rename', target, name: target.name });
  };
  A['device-rename-save'] = () => {
    const m = MF.top(); const name = (m.name || '').trim();
    if (!unchangedTarget(m)) return MF.update({ err: '设备或来源账号已变化，请关闭后重新选择' });
    if (!name || Array.from(name).length > 64) return MF.update({ err: '请输入设备名称，最多64个字符' });
    sys().deviceNames[m.target.id] = name;
    MF.close(); redraw(); MF.toast('设备名称已更新（仅原型）');
  };
  A['device-revoke'] = (el) => {
    const target = deviceTarget(el.dataset.id, el.dataset.source);
    if (!target) return MF.toast('当前设备没有可撤销的账号注册，Tailnet 设备请在管理端操作');
    MF.open({ type: 'device-revoke', target });
  };
  A['device-revoke-confirm'] = () => {
    const m = MF.top();
    if (!unchangedTarget(m)) return MF.update({ err: '设备或来源账号已变化，请关闭后重新选择' });
    const revoked = sys().revokedSources[m.target.id] || [];
    sys().revokedSources[m.target.id] = [...new Set([...revoked, m.target.source])];
    S.detail = null;
    if (S.dview === 'device:' + m.target.id) S.dview = 'all';
    MF.closeAll(); redraw(); MF.toast('该来源的设备注册已撤销（仅原型）');
  };

  A.privileges = () => { sys().privilege.draft = sys().privilege.selected; MF.open({ type: 'privileges' }); };
  A['system-protection-toggle'] = () => { sys().protectionEnabled = !sys().protectionEnabled; redraw(); };
  A['host-protection-preview'] = () => { S.modals = []; S.hostProtected = true; sys().protectionPhase = 'active'; sys().protectionError = ''; renderShell(); };
  A['host-disconnect'] = () => { sys().protectionPhase = 'stopping'; sys().protectionError = ''; renderShell(); };
  A['host-disconnect-result'] = (el) => {
    if (el.dataset.key === 'failure') { sys().protectionPhase = 'error'; sys().protectionError = '断开请求未完成，请重试（失败场景示例）'; }
    else { MF.finishAssistSession(); S.hostProtected = false; sys().protectionPhase = 'active'; sys().protectionError = ''; }
    renderShell();
  };
  A['desktop-system-state'] = (el) => {
    const key = el.dataset.key; sys().desktop.status = key;
    sys().desktop.autoStart = key === 'known' ? false : null;
    sys().desktop.preventSleep = key === 'known' ? true : null;
    redraw(); MF.renderReview();
  };
  A['desktop-system-refresh'] = () => { sys().desktop.status = 'unknown'; sys().desktop.autoStart = null; sys().desktop.preventSleep = null; redraw(); MF.renderReview(); MF.toast('离线原型不检测系统，请在外侧评审面板的“Windows 系统状态示例”中预览读取结果'); };
  A['desktop-system-toggle'] = (el) => { const key = el.dataset.key; if (typeof sys().desktop[key] !== 'boolean') return; sys().desktop[key] = !sys().desktop[key]; redraw(); MF.toast('只切换原型开关，未更改 Windows 设置'); };
  A['diagnostic-toggle'] = () => { const d = sys().diagnostics; d.enabled = !d.enabled; d.hasLogs = d.hasLogs || d.enabled; d.message = d.enabled ? '诊断日志已开启（示例），不会读取本机日志' : '诊断记录已关闭（示例）'; redraw(); };
  A['diagnostic-export'] = () => {
    const d = sys().diagnostics; if (!d.hasLogs) return;
    const text = '辰夕易达 / MoFo-Remote — 原型诊断日志示例\n此文件不包含真实设备、登录、网络或系统日志。\n[demo] diagnostics.enabled\n[demo] interface.scene.preview\n';
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'oreach-prototype-diagnostics.txt'; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    d.message = '已导出原型诊断文本示例（不是实际日志）'; redraw();
  };
  A['privilege-select'] = (el) => { if (sys().privilege.busy) return; sys().privilege.draft = el.dataset.key; sys().privilege.message = ''; MF.renderOverlay(); MF.renderReview(); };
  A['privilege-apply'] = () => {
    const p = sys().privilege;
    if (p.busy) return;
    const next = draftPrivilege();
    if (next.id === p.selected) return;
    p.selected = next.id;
    MF.renderOverlay();
    MF.renderReview();
    MF.toast(p.ready[next.id] ? `已应用 ${next.title}` : `已应用 ${next.title}，完成授权后生效`);
  };
  A['privilege-show-missing'] = () => { sys().privilege.showMissing = !sys().privilege.showMissing; MF.renderOverlay(); };
  A['privilege-action'] = () => MF.open({ type: 'system-permission', kind: 'privilege' });
  A['privilege-recovery-grant'] = () => { if (!canGrantRecovery()) return; MF.open({ type: 'system-permission', kind: 'recovery' }); };
  A['privilege-battery'] = () => MF.open({ type: 'system-permission', kind: 'battery' });
  A['privilege-adb'] = () => MF.open({ type: 'system-permission', kind: 'adb' });
  A['privilege-grant-result'] = (el) => {
    const m = MF.top(); const granted = el.dataset.key === 'granted'; const p = sys().privilege;
    if (m.kind === 'recovery') p.recoveryPermission = granted;
    else p.ready[draftPrivilege().id] = granted;
    p.message = granted ? '' : '授权未完成，可再次请求';
    MF.close();
    MF.renderReview();
  };
  A['privilege-recovery-toggle'] = () => { const p = sys().privilege; if (!p.recoveryEnabled && (!p.recoveryPermission || p.busy)) return; p.recoveryEnabled = !p.recoveryEnabled; MF.renderOverlay(); };
  A['privilege-background-toggle'] = () => { const p = sys().privilege; if (p.backgroundBusy && !p.backgroundEnabled) return; p.backgroundEnabled = !p.backgroundEnabled; p.backgroundRunning = p.backgroundEnabled; p.backgroundBusy = false; MF.renderOverlay(); MF.renderReview(); };
  A['privilege-background-restore'] = () => { const p = sys().privilege; if (p.backgroundBusy) return; p.backgroundRunning = true; p.backgroundBusy = false; MF.renderOverlay(); MF.renderReview(); };
  A['privilege-status-scene'] = (el) => { const p = sys().privilege; const target = draftPrivilege().id; p.busy = el.dataset.key === 'busy'; p.ready[target] = el.dataset.key === 'ready'; p.message = el.dataset.key === 'denied' ? '授权未完成，可再次请求' : ''; MF.renderOverlay(); MF.renderReview(); };
  A['privilege-background-scene'] = (el) => { const p = sys().privilege; p.backgroundEnabled = true; p.backgroundRunning = el.dataset.key === 'running'; p.backgroundBusy = el.dataset.key === 'busy'; MF.renderOverlay(); MF.renderReview(); };
  A['privilege-recovery-perm-scene'] = (el) => { const p = sys().privilege; p.recoveryPermission = el.dataset.key === 'granted'; MF.renderOverlay(); MF.renderReview(); };
  A['system-scene'] = (el) => {
    const key = el.dataset.key;
    const needsShell = S.hostProtected || !!S.session;
    S.hostProtected = false; S.session = null; S.modals = [];
    if (needsShell) MF.renderShell();
    if (key === 'privileges') return A.privileges();
    if (key === 'diagnostics') { sys().diagnostics.hasLogs = true; return MF.open({ type: 'diagnostics' }); }
    S.modals = []; S.hostProtected = true; sys().protectionError = '';
    sys().protectionPhase = key === 'protection-stopping' ? 'stopping' : key === 'protection-error' ? 'error' : key === 'protection-preparing' ? 'preparing' : 'active';
    if (sys().protectionPhase === 'error') sys().protectionError = '断开请求未完成，请重试（失败场景示例）';
    renderShell();
  };
})(window.MF);
