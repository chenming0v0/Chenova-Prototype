// 与当前 phone/desktop business UI 对齐；仅内存中的场景演示，不请求登录、授权或证书接口。
window.MF = window.MF || {};
MF.modals = MF.modals || {};

(function (MF) {
  const S = MF.state;
  const esc = MF.esc;
  const ic = MF.ic;
  const A = MF.actions;
  const chev = `<span class="chev">${ic('chev-r', 18)}</span>`;
  const note = '<div class="sync-demo-note">离线原型 · 请勿输入真实密码或密钥，不会发送网络请求</div>';
  const field = (label, key, value, attrs = '', cls = '') => `<div class="field"><label>${label}</label><input class="input ${cls}" data-mbind="${key}" value="${esc(value)}" autocomplete="off" ${attrs} ${MF.top()?.pending && !attrs.includes('disabled') ? 'disabled' : ''}></div>`;
  const row = (key, value) => `<div class="dlg-row"><span class="k">${key}</span><span class="v">${esc(value)}</span></div>`;
  const btn = (act, text, primary = false, attrs = '') => `<button class="btn ${primary ? 'btn-primary' : 'btn-secondary'}" data-act="${act}" ${attrs}>${text}</button>`;
  const err = (m) => m.err ? `<div class="field-err sync-error" role="status">${esc(m.err)}</div>` : '';
  const status = (m, message = '正在验证账号…') => `${err(m)}${m.pending ? `<div class="sync-pending" role="status"><span class="spin">${ic('refresh', 16)}</span>${message}</div><div class="sync-demo-controls"><span>原型结果</span><button data-act="auth-result" data-result="success">演示成功</button><button data-act="auth-result" data-result="failure">演示失败</button>${m.type === 'login-server' || m.type === 'add-server' || m.type === 'server-detail' ? '<button data-act="auth-result" data-result="certificate">证书不匹配</button>' : ''}</div>` : ''}`;
  const method = (act, kind, title, sub, icon) => `<button class="method sink" data-act="${act}"><span class="src-sq ${MF.SOURCES[kind].cls}">${ic(icon || MF.SOURCES[kind].icon, 18, 2)}</span><span class="row-main"><span class="row-title">${title}</span><span class="row-sub">${sub}</span></span>${chev}</button>`;
  const changed = (message) => { MF.refresh(); MF.authChanged(); if (message) MF.toast(message); };
  const closeLogin = () => { MF.close(); if (MF.top()?.type === 'login-pick') MF.close(); };
  const serverOf = (id) => S.auth.servers.find((s) => s.id === id);
  const regLabels = { open: '开放注册', invite: '需要有效邀请码', closed: '此服务器已关闭注册，请联系管理员。', unavailable: '此服务器未启用账号服务。', loading: '正在读取服务器注册策略。' };
  let nextServer = 1;

  MF.modals['login-pick'] = () => `<div class="dlg-title">登录</div><div class="dlg-desc">三种方式任选，也可以都登录。</div><div class="dialog-body">
    ${method('login-official', 'official', '官方账号', '永不收费，只做打洞')}
    ${method('add-server', 'server', '自己的服务器', '自建默认带中继')}
    ${method('login-ts', 'ts', 'Tailscale', '不用装客户端，不占系统 VPN')}</div><div class="btn-row">${btn('close', '稍后再说')}</div>`;

  MF.modals['login-official'] = (m) => `<div class="dlg-title">登录官方服务器</div><div class="dlg-desc">永不收费的公益后端，只做打洞，不提供中转。</div><div class="dialog-body">
    ${field('账号', 'account', m.account, `placeholder="用户名" ${m.pending ? 'disabled' : ''}`)}
    ${field('密码', 'password', m.password, `type="password" placeholder="密码" ${m.pending ? 'disabled' : ''}`)}
    ${m.unconfigured ? '<div class="field-err sync-error">当前构建未配置官方服务器</div>' : status(m)}
    ${S.device === 'desktop' && !m.unconfigured ? '<div class="sync-link"><button class="link" data-act="official-qr">手机扫码登录</button></div>' : ''}${note}</div>
    <div class="btn-row">${btn('close', '取消')}${btn('do-login-official', m.pending && S.device === 'desktop' ? '登录中…' : '登录', true, m.pending || m.unconfigured ? 'disabled' : '')}</div>
    ${!m.unconfigured ? '<div class="sync-link"><button class="link" data-act="register-account" data-profile="official">注册账号</button></div>' : ''}`;

  MF.modals['register-account'] = (m) => {
    const profile = m.profile === 'official' ? { name: '官方服务器', url: '当前官方账号服务' } : serverOf(m.profile);
    const available = m.mode === 'open' || m.mode === 'invite';
    return `<div class="dlg-title">注册账号</div><div class="dlg-desc">${esc(profile ? `${profile.name} · ${profile.url}` : '服务器配置已移除')}</div><div class="dialog-body">
      <div class="sync-policy ${available ? '' : 'muted'}">${esc(regLabels[m.mode])}</div>
      ${available ? `${field('用户名', 'username', m.username, 'placeholder="3–32位小写字母、数字或下划线" maxlength="32"')}${field('密码', 'password', m.password, 'type="password" placeholder="10–128位"')}<div class="sync-footnote">须含大写字母、小写字母和英文符号（如 .、!），不强制数字。</div>${m.mode === 'invite' ? field('邀请码', 'inviteCode', m.inviteCode, 'type="password" placeholder="请输入邀请码"') : ''}` : ''}
      ${status(m, '正在创建账号…')}${note}<div class="sync-demo-controls"><span>注册策略示例</span>${Object.entries(regLabels).map(([key]) => `<button data-act="registration-mode" data-key="${key}" class="${m.mode === key ? 'on' : ''}">${({ open: '开放', invite: '邀请码', closed: '关闭', unavailable: '未启用', loading: '读取中' })[key]}</button>`).join('')}</div></div>
      <div class="btn-row">${btn('close', '取消')}${available ? btn('register-submit', '创建账号', true, m.pending || !profile ? 'disabled' : '') : m.mode === 'loading' ? btn('registration-mode', '重新读取', false, 'data-key="open"') : ''}</div>`;
  };

  MF.modals['official-qr'] = (m) => {
    const phase = m.phase || 'waiting';
    const message = { generating: '正在生成二维码…', waiting: '等待手机确认 · 剩余时间由服务器返回', expired: '二维码已过期，请重新生成。', failure: '未能取得登录请求，请检查服务器状态。' }[phase];
    return `<div class="dlg-title">扫码登录官方服务器</div><div class="dlg-desc">用已登录官方账号的手机扫一扫，核对后确认。</div><div class="dialog-body"><div class="sync-qr-placeholder">${ic('scan', 44, 1.6)}<strong>二维码展示区域</strong><span>离线原型不生成可扫描登录码</span></div>
      ${phase === 'waiting' ? '<div class="sync-verify">核对码 <strong>DEMO-42</strong><small>仅示意真实账号核对流程，不是配对码</small></div>' : ''}
      <div class="sync-policy ${phase === 'expired' || phase === 'failure' ? 'error' : ''}" role="status">${esc(message)}</div>
      <div class="sync-demo-controls"><span>原型场景</span>${[['generating', '生成中'], ['waiting', '等待确认'], ['expired', '已过期'], ['failure', '失败'], ['success', '手机已确认']].map(([key, label]) => `<button data-act="qr-phase" data-key="${key}" class="${phase === key ? 'on' : ''}">${label}</button>`).join('')}</div></div>
      <div class="btn-row">${btn('close', '返回密码登录')}${phase === 'expired' || phase === 'failure' ? btn('qr-phase', '重新生成', true, 'data-key="waiting"') : ''}</div>`;
  };

  MF.modals['official-detail'] = () => `<div class="dlg-title">官方服务器</div><div class="dlg-desc">公益后端 · 永不收费</div><div class="dialog-body">
    ${row('账号', S.auth.official.account)}${row('状态', '已登录（示例）')}${row('线路', MF.officialLines.map((l) => l.name).join(' / ') || '选择设备后查询')}${row('提供', '账号、信令、打洞判定，不提供中继')}</div>
    <div class="btn-row"><button class="btn btn-danger" data-act="logout" data-kind="official">退出登录</button>${btn('close', '关闭')}</div>`;

  MF.modals['login-ts'] = (m) => {
    const waiting = !!m.waiting;
    return `<div class="dlg-title">${waiting ? '等待授权' : '登录 Tailscale'}</div><div class="dlg-desc">${waiting ? '请在浏览器完成授权，授权结果会自动更新。' : '只需登录 Tailscale，应用会自动给设备名添加 -mofo 后缀。'}</div><div class="dialog-body">
      ${waiting ? `<div class="waiting"><span class="spin" style="color:var(--src-ts)">${ic('refresh', 22, 2)}</span><span>${m.tsPhase === 'link' ? '授权地址由真实客户端返回' : '正在获取授权地址…'}<small>原型不会打开浏览器或请求 Tailnet</small></span></div>${m.tsPhase === 'link' ? '<div class="sync-inline"><button class="link" disabled>复制授权链接</button><button class="link" disabled>重新打开授权页</button></div><div class="sync-footnote">没有真实授权地址，以上入口在离线原型中不可用。</div>' : ''}` : `${method('ts-browser', 'ts', '浏览器授权登录', '打开 Tailscale 登录页完成授权', 'globe')}${method('ts-key-mode', 'ts', '使用 Auth Key', '粘贴 Tailscale 管理后台生成的密钥', 'key')}${m.keyMode ? field('Auth Key', 'key', m.key, 'type="password" placeholder="tskey-auth-…"', 'mono') : ''}`}
      ${m.pending && m.keyMode ? '<div class="sync-pending">正在接入 Tailnet…</div>' : ''}${err(m)}
      ${m.err ? '<div class="sync-link"><button class="link" data-act="ts-browser">重新请求授权</button></div>' : ''}${note}
      ${waiting || m.pending || m.err ? `<div class="sync-demo-controls"><span>授权场景示例</span><button data-act="ts-phase" data-key="link">获取到链接</button><button data-act="ts-phase" data-key="browser-error">浏览器失败</button><button data-act="ts-phase" data-key="failure">授权失败</button><button data-act="ts-phase" data-key="success">授权已完成</button></div>` : ''}</div>
      <div class="btn-row">${btn('close', waiting ? '关闭' : '取消')}${!waiting && m.keyMode ? btn('ts-key-login', m.pending ? '登录中…' : '登录', true, m.pending ? 'disabled' : '') : ''}</div>`;
  };

  MF.modals['ts-detail'] = (m) => `<div class="dlg-title">Tailscale</div><div class="dlg-desc">进程内 Tailnet · 不占系统 VPN</div><div class="dialog-body">
    ${row('账号', S.auth.ts.name)}${row('状态', S.auth.ts.tailnet)}${row('设备标识后缀', '-mofo')}
    <div class="sync-footnote">应用自动维护设备标识后缀，用于识别支持远控的设备。</div>${row('本机名', S.auth.ts.machine)}
    ${field('修改本机名', 'hostname', m.hostname, 'placeholder="Tailscale 设备名"')}
    <div class="sync-footnote">名称会同步到 Tailnet，并在重启后保留。应用自动保留 -mofo 后缀，总长最多 63 字节，不能含空格、斜杠或反斜杠；超长名称会截短。此原型仅保留当前页面状态。</div>
    ${row('线路', '优先点对点直连，打不通时走 DERP 中转')}${err(m)}</div>
    <div class="btn-row">${btn('ts-rename', S.device === 'desktop' ? '保存名称' : '保存', true)}<button class="btn btn-danger" data-act="logout" data-kind="ts">退出登录</button>${btn('close', '关闭')}</div>`;

  MF.modals['add-server'] = (m) => {
    const desktop = S.device === 'desktop';
    const step = m.step || 1;
    const steps = `<div class="steps">${[1, 2, 3].map((i) => `<i class="${i === step ? 'on' : ''}"></i>`).join('')}</div>`;
    const advanced = '<div class="sync-link"><button class="link" data-act="server-advanced">高级选项</button></div>';
    if (step === 1) return `${steps}<div class="dlg-title">${m.id ? '编辑服务器' : '添加服务器'}</div><div class="dlg-desc">在服务器上运行部署 TUI，把它输出的两项凭证（地址和证书指纹）粘贴到这里</div><div class="dialog-body">
      ${field('服务器地址', 'url', m.url, 'placeholder="https://"')}${field('证书指纹（SHA-256）', 'fp', m.fp, 'placeholder="64 位十六进制"', 'mono')}${advanced}
      ${m.advanced ? `${!desktop ? field('服务器名称', 'name', m.name, 'placeholder="默认使用主机名"') : ''}<div class="field"><label>证书 PEM（可选）</label><textarea class="input mono sync-textarea" data-mbind="certificate" placeholder="自签证书 PEM 内容">${esc(m.certificate)}</textarea></div>` : ''}
      ${!desktop ? '<div class="sync-footnote">未固定证书指纹时，使用系统受信任的公共 CA 证书。</div>' : ''}${err(m)}${note}</div><div class="btn-row">${btn('paste-cred', '填入示例凭证')}${btn('server-next', '下一步', true)}</div>`;
    if (step === 2) return `${steps}<div class="dlg-title">${m.fp ? '核对证书指纹' : '确认服务器证书'}</div><div class="dlg-desc">${m.fp ? '请与 TUI 输出逐段核对，一致才信任。' : '此连接使用公共 CA 验证证书。'}</div><div class="dialog-body">
      ${m.fp ? `<div class="fp-box">${MF.fpGroups(m.fp).map((g) => `<span>${esc(g)}</span>`).join('')}</div>` : row('证书验证', '使用系统受信任证书')}<div class="sync-host">${ic('shield', 18)}${esc(MF.hostOf(m.url))}</div><div class="sync-footnote">原型只展示证书确认界面，不计算、不校验实际证书。</div>${err(m)}</div><div class="btn-row">${btn('server-back', '返回')}${btn('server-next', desktop ? '信任并继续' : '信任并保存', true)}</div>`;
    return `${steps}<div class="dlg-title">登录 ${esc(MF.hostOf(m.url))}</div><div class="dlg-desc">账号在这台自有服务器上验证，登录请求不经过官方后端</div><div class="dialog-body">
      ${field('账号', 'username', m.username, 'placeholder="服务器账号，与实例名称分开"')}${field('密码', 'pwd', m.pwd, 'type="password" placeholder="账号密码"')}
      ${desktop ? `${advanced}${m.advanced ? field('服务器备注', 'name', m.name, 'placeholder="默认使用主机名"') : ''}` : ''}
      ${m.id ? `<div class="sync-link"><button class="link" data-act="register-account" data-profile="${esc(m.id)}">注册账号</button></div>` : ''}
      ${status(m)}${m.certificateError ? '<div class="sync-link"><button class="link" data-act="server-review-certificate">重新核对证书</button></div>' : ''}${note}</div>
      <div class="btn-row">${btn(desktop ? 'server-back' : 'server-later', desktop ? '返回' : '稍后登录', false, m.pending ? 'disabled' : '')}${btn('server-next', m.pending && desktop ? '登录中…' : '登录', true, m.pending ? 'disabled' : '')}</div>`;
  };

  MF.modals['login-server'] = (m) => {
    const s = serverOf(m.id);
    return `<div class="dlg-title">登录 ${esc(s?.name || '服务器')}</div><div class="dlg-desc">${esc(s?.url || '服务器配置已移除')}</div><div class="dialog-body">${field('账号', 'account', m.account, 'placeholder="服务器账号"')}${field('密码', 'password', m.password, 'type="password" placeholder="账号密码"')}${status(m)}${m.certificateError ? `<div class="sync-link"><button class="link" data-act="edit-server" data-id="${esc(m.id)}" data-review="true">重新核对证书</button></div>` : ''}${note}</div><div class="btn-row">${btn('close', '取消')}${btn('submit-server-login', '登录', true, m.pending || !s ? 'disabled' : '')}</div>${s ? `<div class="sync-link"><button class="link" data-act="register-account" data-profile="${esc(s.id)}">注册账号</button></div>` : ''}`;
  };

  MF.modals['server-detail'] = (m) => {
    const s = serverOf(m.id);
    if (!s) return `<div class="dlg-title">服务器配置已移除</div><div class="btn-row">${btn('close', '关闭')}</div>`;
    const desktop = S.device === 'desktop';
    return `<div class="dlg-title">${esc(s.name)}</div><div class="dlg-desc">自有服务器 · ${s.relay ? '打洞 + 中继' : '中继能力未确认'}${s.loggedIn ? '' : ' · 未登录'}</div><div class="dialog-body">
      ${row('地址', s.url)}${row(desktop ? 'HTTPS' : '延迟', s.base == null ? '待测速' : `${s.base} ms（示例）`)}${row('证书指纹', s.fp ? MF.fpGroups(s.fp).join(' ') : '公共 CA 证书')}
      ${row('官方转交', '处理官方转交的穿透请求')}<div class="sync-footnote">开启后，只登录官方账号的伙伴也能连过来；此功能暂不可用。</div>
      ${m.certificateError ? `<div class="sync-link"><button class="link" data-act="edit-server" data-id="${esc(s.id)}" data-review="true">重新核对证书</button></div>` : ''}
      ${!s.loggedIn && desktop ? `${field('账号', 'username', m.username, 'placeholder="用户名"')}${field('密码', 'password', m.password, 'type="password" placeholder="密码"')}<div class="sync-link"><button class="link" data-act="register-account" data-profile="${esc(s.id)}">没有账号？注册</button></div>` : ''}
      ${s.loggedIn || !desktop ? `<button class="row plain sync-full-row" data-act="server-advanced"><span class="row-main">${m.advanced ? '收起其他操作' : '其他操作'}</span>${chev}</button>${m.advanced ? `<div class="sync-actions">${!desktop ? `<button class="link" data-act="edit-server" data-id="${esc(s.id)}">编辑地址与信任</button>` : ''}<button class="link" data-act="measure-server-demo" data-id="${esc(s.id)}">测量到服务器</button>${s.loggedIn ? `<button class="link danger" data-act="server-logout" data-id="${esc(s.id)}">退出登录</button>` : ''}</div>` : ''}` : ''}
      ${m.removing ? '<div class="sync-footnote">确认移除服务器配置与本机登录信息？</div>' : ''}${status(m)}</div>
      ${!s.loggedIn ? `<div class="btn-row">${btn(desktop ? 'submit-server-login' : 'server-login', '登录这台服务器', true, `data-id="${esc(s.id)}" ${m.pending ? 'disabled' : ''}`)}</div>` : ''}
      <div class="btn-row"><button class="btn btn-danger" data-act="remove-server" data-id="${esc(s.id)}">${m.removing ? '确认删除' : '删除服务器'}</button>${btn('close', '关闭')}</div>`;
  };

  MF.modals.account = () => {
    const ids = MF.identities();
    const shown = MF.shownIdentity();
    return `<div class="dlg-title">我的账号</div><div class="dlg-desc">「我的」页默认按 官方服务器 &gt; 自有服务器 &gt; Tailscale 显示</div><div class="dialog-body"><div class="dlg-section">已登录 ${ids.length}</div>
      ${ids.map((i) => `<div class="dlg-row"><span class="src-sq sm ${MF.SOURCES[i.kind].cls}">${ic(MF.SOURCES[i.kind].icon, 14, 2)}</span><span class="v"><strong>${esc(i.name)}</strong><small class="sync-sub">${esc(i.label)}${i.extra ? ' · ' + esc(i.extra) : ''}</small></span>${shown?.key === i.key ? '<span class="tag" style="--c:var(--primary)">显示中</span>' : ''}</div>`).join('')}
      ${!ids.length ? '<div class="sync-policy muted">还没有登录账号</div>' : ''}<button class="row plain sync-full-row" data-act="display-pick"><span class="row-main">在「我的」页显示</span><span class="row-end">${S.display === 'auto' || !ids.some((i) => i.key === S.display) ? '自动' : esc(shown?.name)}${chev}</span></button></div>
      <div class="btn-row">${btn('go-servers', '管理登录')}${btn('close', '完成', true)}</div>${ids.length ? '<div class="sync-link"><button class="link danger" data-act="logout-all">退出全部登录</button></div>' : ''}`;
  };

  A['login-pick'] = () => MF.open({ type: 'login-pick' });
  A['login-official'] = () => MF.open({ type: 'login-official', account: '', password: '' });
  A['official-detail'] = () => MF.open({ type: 'official-detail' });
  A['do-login-official'] = () => {
    const m = MF.top();
    if (m.unconfigured || m.pending) return;
    if (!m.account?.trim() || !m.password) return MF.update({ err: '请填写账号和密码' });
    MF.update({ pending: true, err: '' });
  };
  A['register-account'] = (el) => {
    const m = MF.top();
    if (m) { m.password = ''; m.pwd = ''; m.pending = false; }
    MF.open({ type: 'register-account', profile: el.dataset.profile || 'official', mode: 'open', username: '', password: '', inviteCode: '' });
  };
  A['registration-mode'] = (el) => MF.update({ mode: el.dataset.key, pending: false, password: '', inviteCode: '', err: '' });
  A['register-submit'] = () => {
    const m = MF.top();
    if (!/^[a-z0-9_]{3,32}$/.test((m.username || '').trim())) return MF.update({ err: '用户名须为 3–32 位小写字母、数字或下划线' });
    const password = m.password || '';
    if (Array.from(password).length < 10 || Array.from(password).length > 128) return MF.update({ err: '密码须为 10–128 位' });
    if (!/[A-Z]/.test(password)) return MF.update({ err: '密码须含大写字母' });
    if (!/[a-z]/.test(password)) return MF.update({ err: '密码须含小写字母' });
    if (!/[\x21-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e]/.test(password)) return MF.update({ err: '密码须含英文符号（如 .、!）' });
    if (m.mode === 'invite' && !m.inviteCode?.trim()) return MF.update({ err: '请填写邀请码' });
    MF.update({ pending: true, err: '' });
  };
  A['official-qr'] = () => { const m = MF.top(); if (m) m.password = ''; MF.open({ type: 'official-qr', phase: 'waiting' }); };
  A['qr-phase'] = (el) => {
    if (el.dataset.key !== 'success') return MF.update({ phase: el.dataset.key });
    S.auth.official = { loggedIn: true, account: S.auth.official.account || 'demo_user' };
    MF.close();
    if (MF.top()?.type === 'login-official') closeLogin();
    changed('扫码登录成功场景（示例，未登录真实账号）');
  };
  A.logout = (el) => { const kind = el.dataset.kind; if (!S.auth[kind]) return; S.auth[kind].loggedIn = false; MF.close(); changed(kind === 'ts' ? '已退出 Tailscale 示例身份' : '已退出官方示例身份'); };
  A['logout-all'] = () => { S.auth.official.loggedIn = false; S.auth.ts.loggedIn = false; S.auth.servers.forEach((s) => { s.loggedIn = false; }); MF.closeAll(); changed('已退出全部示例登录'); };
  A.account = () => MF.open({ type: 'account' });

  A['login-ts'] = () => MF.open({ type: 'login-ts', key: '', waiting: false });
  A['ts-detail'] = () => MF.open({ type: 'ts-detail', hostname: S.auth.ts.machine });
  A['ts-key-mode'] = () => MF.update({ keyMode: true, key: '', waiting: false, pending: false, err: '' });
  A['ts-browser'] = () => MF.update({ waiting: true, keyMode: false, key: '', pending: false, tsPhase: 'fetching', err: '' });
  A['ts-key-login'] = () => { const m = MF.top(); if (!m.key?.trim()) return MF.update({ err: '请填写 Auth Key' }); MF.update({ pending: true, err: '' }); };
  A['ts-phase'] = (el) => {
    const phase = el.dataset.key;
    if (phase === 'success') {
      S.auth.ts.loggedIn = true;
      S.auth.ts.machine = normalizedHostname(S.auth.ts.machine || 'demo-device');
      const m = MF.top(); m.key = ''; closeLogin(); A['ts-detail']();
      return changed('已切换到 Tailnet 接入示例，设备名后缀由应用自动维护');
    }
    if (phase === 'browser-error') return MF.update({ waiting: true, tsPhase: 'link', pending: false, err: '无法打开浏览器，请复制授权链接到浏览器登录（失败场景示例）' });
    if (phase === 'failure') return MF.update({ waiting: S.device !== 'desktop', pending: false, key: '', err: 'Tailnet 尚未完成登录，请重新请求授权（失败场景示例）' });
    MF.update({ waiting: true, pending: false, tsPhase: 'link', err: '' });
  };
  function normalizedHostname(value) {
    let base = String(value).trim().replace(/(?:-mofo)+$/i, '');
    while (new TextEncoder().encode(base + '-mofo').length > 63) base = Array.from(base).slice(0, -1).join('');
    return base + '-mofo';
  }
  A['ts-rename'] = () => {
    const value = (MF.top().hostname || '').trim();
    if (!value || /[\s/\\]/.test(value)) return MF.update({ err: '本机名不能为空，不能含空格、斜杠或反斜杠' });
    S.auth.ts.machine = normalizedHostname(value);
    MF.update({ hostname: S.auth.ts.machine, err: '' });
    changed('Tailscale 本机名已更新（仅原型）');
  };

  A['add-server'] = () => MF.open({ type: 'add-server', step: 1, url: '', fp: '', name: '', username: '', pwd: '', certificate: '' });
  A['paste-cred'] = () => { MF.update({ url: MF.SAMPLE_CRED.url, fp: MF.SAMPLE_CRED.fp, name: MF.SAMPLE_CRED.name, err: '' }); MF.toast('已填入原型示例凭证，未读取剪贴板'); };
  A['server-advanced'] = () => MF.update({ advanced: !MF.top().advanced });
  A['server-back'] = () => MF.update({ step: Math.max(1, MF.top().step - 1), pwd: '', pending: false, err: '', trusted: false });
  function saveServerDraft(m) {
    let s = serverOf(m.id) || S.auth.servers.find((x) => x.url === m.url);
    const values = { name: m.name?.trim() || MF.hostOf(m.url), url: m.url, fp: m.fp, certificate: m.certificate || '' };
    if (s) Object.assign(s, values);
    else { s = { id: 'demo-' + nextServer++, ...values, loggedIn: false, online: false, relay: false, fed: false, base: null }; S.auth.servers.push(s); }
    m.id = s.id;
    return s;
  }
  A['server-next'] = () => {
    const m = MF.top();
    if (m.pending) return;
    if (m.step === 1) {
      let url;
      try { url = new URL((m.url || '').trim()); } catch (_) { return MF.update({ err: '请填写有效 HTTPS 地址' }); }
      if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || !url.hostname || (url.pathname !== '/' && url.pathname !== '')) return MF.update({ err: '请输入 HTTPS 服务器源地址，不含账号、路径、查询参数或片段' });
      const fp = (m.fp || '').replace(/[\s:]/g, '').toUpperCase();
      if (fp && !/^[A-F0-9]{64}$/.test(fp)) return MF.update({ err: '指纹应为 64 位十六进制（SHA-256）' });
      if (!fp && (S.device === 'desktop' || m.certificate?.trim() || serverOf(m.id)?.fp)) return MF.update({ err: '请填写部署 TUI 输出的 SHA-256 指纹' });
      return MF.update({ step: 2, url: url.origin, fp, name: m.name?.trim() || MF.hostOf(url.origin), err: '', certificateError: false });
    }
    if (m.step === 2) {
      m.trusted = true;
      if (S.device !== 'desktop') { saveServerDraft(m); MF.authChanged(); MF.renderPage(); }
      return MF.update({ step: 3, err: '', pwd: '' });
    }
    if (!m.trusted) return MF.update({ err: '请先核对并确认服务器证书' });
    if (!m.username?.trim() || !m.pwd) return MF.update({ err: '请填写账号和密码' });
    if (S.device === 'desktop') { saveServerDraft(m); MF.authChanged(); MF.renderPage(); }
    MF.update({ pending: true, err: '', certificateError: false });
  };
  A['server-later'] = () => { MF.close(); changed('服务器配置已保存（仅原型）'); };
  A['server-detail'] = (el) => MF.open({ type: 'server-detail', id: el.dataset.id, username: '', password: '' });
  A['server-login'] = (el) => MF.open({ type: 'login-server', id: el.dataset.id, account: '', password: '' });
  A['submit-server-login'] = () => {
    const m = MF.top();
    if (!serverOf(m.id)) return MF.update({ err: '服务器配置已移除' });
    if (!(m.account || m.username)?.trim() || !m.password) return MF.update({ err: '请填写账号和密码' });
    MF.update({ pending: true, err: '' });
  };
  A['edit-server'] = (el) => {
    const s = serverOf(el.dataset.id); if (!s) return;
    MF.open({ type: 'add-server', step: 1, id: s.id, name: s.name, url: s.url, fp: el.dataset.review ? '' : s.fp, certificate: el.dataset.review ? '' : s.certificate || '', username: '', pwd: '' });
  };
  A['server-review-certificate'] = () => MF.update({ step: 1, fp: '', certificate: '', pwd: '', err: '', certificateError: false, trusted: false });
  A['server-logout'] = (el) => { const s = serverOf(el.dataset.id); if (!s) return; s.loggedIn = false; changed('已退出这台服务器的示例登录'); };
  A['toggle-fed'] = () => MF.toast('处理官方转交：当前软件暂不可用');
  A['measure-server-demo'] = () => MF.toast('原型未发起测速；真实软件按需测量到服务器');
  A['remove-server'] = (el) => {
    const m = MF.top();
    if (!m.removing) return MF.update({ removing: true });
    S.auth.servers = S.auth.servers.filter((s) => s.id !== el.dataset.id);
    MF.close(); changed('已删除原型中的服务器配置');
  };
  A['auth-result'] = (el) => {
    const m = MF.top();
    if (!m?.pending) return;
    if (el.dataset.result !== 'success') return MF.update({ pending: false, password: '', pwd: '', certificateError: el.dataset.result === 'certificate', err: el.dataset.result === 'certificate' ? '服务器证书验证失败，请与部署 TUI 重新核对指纹。' : m.type === 'register-account' ? '账号创建失败，请检查注册策略后重试（示例）' : '账号尚未登录，请检查服务器状态（失败示例）' });
    if (m.type === 'register-account') {
      const username = m.username.trim(); m.password = ''; m.inviteCode = ''; MF.close();
      const parent = MF.top(); if (parent) { parent.account = username; parent.username = username; parent.password = ''; parent.pwd = ''; parent.pending = false; parent.err = ''; }
      MF.renderOverlay(); return MF.toast('账号已创建，请登录（示例）');
    }
    if (m.type === 'login-official') S.auth.official = { loggedIn: true, account: m.account.trim() };
    else {
      const s = m.type === 'add-server' ? saveServerDraft(m) : serverOf(m.id);
      if (!s) return MF.update({ pending: false, err: '服务器配置已移除' });
      s.loggedIn = true; s.online = true; s.account = (m.username || m.account).trim();
    }
    m.password = ''; m.pwd = ''; m.pending = false;
    if (m.type !== 'server-detail') closeLogin();
    changed('已切换到登录成功场景（仅示例身份）');
  };
  A['auth-scene'] = (el) => {
    const needsShell = S.hostProtected || !!S.session;
    S.hostProtected = false; S.session = null;
    MF.closeAll();
    if (needsShell) MF.renderShell();
    const key = el.dataset.key;
    if (key === 'official-error' || key === 'official-missing') return MF.open({ type: 'login-official', account: 'demo_user', password: '', unconfigured: key === 'official-missing', err: key === 'official-error' ? '账号尚未登录，请检查服务器状态（失败示例）' : '' });
    if (key === 'ts-waiting' || key === 'ts-failure') return MF.open({ type: 'login-ts', waiting: key === 'ts-waiting' || S.device === 'phone', tsPhase: 'fetching', key: '', err: key === 'ts-failure' ? 'Tailnet 尚未完成登录（失败场景示例）' : '' });
    if (key === 'qr-expired') return MF.open({ type: 'official-qr', phase: 'expired' });
    if (key === 'register') return MF.open({ type: 'register-account', profile: 'official', mode: 'open', username: '', password: '', inviteCode: '' });
  };
})(window.MF);
