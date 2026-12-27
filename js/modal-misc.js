// 连接过程、设置、开源许可；全部网络与连接状态均为离线原型示例。
window.MF = window.MF || {};
MF.modals = MF.modals || {};

(function (MF) {
  const S = MF.state;
  const esc = MF.esc;
  const ic = MF.ic;
  const A = MF.actions;
  const chev = `<span class="chev">${ic('chev-r', 18)}</span>`;

  /* —— 连接过程：寻址 → 打洞/隧道 → 握手 → 进入画面 —— */
  const STAGES = {
    official: ['官方服务器寻址', '打洞判定', '握手与端到端加密', ''],
    server: ['服务器寻址', '打洞（打不通自动走中继）', '握手与端到端加密', ''],
    ts: ['Tailnet 寻址', '建立 WireGuard 隧道', '握手与端到端加密', ''],
  };

  // 线路 → 连接路径；远程协助的跨服务器转交由调用方直接给 path
  MF.pathOf = (line) => ({
    name: line.name,
    label: MF.SOURCES[line.src].label,
    src: line.src,
    stages: STAGES[line.src],
    relayable: line.src === 'server',
    relayText: '打洞失败，已改走中继',
  });

  MF.modals.connect = (m) => {
    const p = m.path;
    const labels = [...p.stages];
    if (m.relay) labels[1] = p.relayText;
    labels[3] = MF.MODES[m.mode].last;
    const items = labels
      .map((t, i) => {
        let cls = '';
        if (m.done || i < m.stage) cls = 'done';
        else if (i === m.stage) cls = m.fail ? 'fail' : 'run';
        const mark = cls === 'done' ? ic('check', 13, 3) : cls === 'fail' ? ic('close', 13, 3) : '';
        return `<div class="stage ${cls}"><span class="dot">${mark}</span>${esc(t)}</div>`;
      })
      .join('');
    let foot = '<div class="btn-row"><button class="btn btn-secondary" data-act="close">取消</button></div>';
    if (m.fail) {
      foot = `<div class="notice warn">${p.src === 'official' ? '官方线路只打洞、不中转，可换自有服务器或 Tailscale 再试。' : '连接未能建立，请检查设备与来源账号状态后重试。'}</div>
        <div class="btn-row"><button class="btn btn-secondary" data-act="close">关闭</button><button class="btn btn-primary" data-act="fail-switch">切换线路</button></div>`;
    } else if (m.done) {
      foot = `<div class="notice">原型演示到这里，真实应用会在这一步${MF.MODES[m.mode].last}。</div>
        <div class="btn-row"><button class="btn btn-secondary" data-act="close">断开</button></div>`;
    }
    return `<div class="dlg-title">${m.done ? '已连接' : m.fail ? '连接失败' : '正在连接'}</div>
      <div class="dlg-desc">${esc(m.name)} · 经 ${esc(p.name)}（${esc(p.label)}）</div>
      <div class="stages">${items}</div><div class="sync-demo-note">原型连接演示 · 不建立真实网络连接或远控会话</div>${foot}`;
  };

  // target: { name, id?, nat?, partnerId? }；连上后记进“最近连接”
  MF.startConnect = function (target, line, mode = 'control', path) {
    const p = path || MF.pathOf(line);
    const m = { type: 'connect', name: target.name, deviceId: target.id, mode, path: p, stage: 0, fail: false, done: false, relay: false };
    if (target.partnerId) m.target = target;
    MF.open(m);
    const tick = () => {
      if (MF.top() !== m) return;
      if (S.connectionScenario === 'connecting') return;
      if (m.stage === 1 && S.connectionScenario === 'fail') { m.fail = true; return MF.renderOverlay(); }
      if (m.stage === 1 && target.nat === 'hard') {
        if (!p.relayable) {
          m.fail = true;
          return MF.renderOverlay();
        }
        m.relay = true;
      }
      m.stage += 1;
      if (m.stage >= 3) {
        m.done = true;
        if (target.partnerId) {
          MF.addRecent({ name: target.name, id: target.partnerId, profileId: target.profileId, path: p.name });
        }
        // 连上后进入远控画面：桌面端打开远控窗口；手机横屏进入远控（文件传输、终端在原型里停在这一步）
        if (S.device === 'desktop' || mode === 'control' || mode === 'view') {
          setTimeout(() => {
            if (MF.top() !== m) return;
            MF.closeAll();
            MF.openSession(
              { name: target.name, deviceId: target.id, path: p, lineId: line ? line.id : null, relay: m.relay, lat: 48 },
              { ui: { watch: mode === 'view' }, streamScenario: S.streamScenario },
            );
          }, 700);
        }
      }
      MF.renderOverlay();
      if (!m.done) setTimeout(tick, 800);
    };
    setTimeout(tick, 800);
  };

  MF.addRecent = function (r) {
    if (!MF.isPartnerEntry(r)) return;
    S.recent = [{ ...r, when: '刚刚' }, ...S.recent.filter((x) => x.id !== r.id)].slice(0, 8);
  };

  /* —— 设置（手机端独立二级页，复用 miuix .card / .row / .dd-head 视觉） —— */
  MF.settingsScreenHtml = (m = null, still = false) => {
    const shown = MF.shownIdentity();
    const label = S.display === 'auto' || !MF.identities().some((i) => i.key === S.display) ? '自动' : esc(shown?.name);
    const phone = S.device === 'phone';
    const sys = S.systemSync;
    const privName = sys?.privilege?.selected === 'root' ? 'Root' : sys?.privilege?.selected === 'shizuku' ? 'Shizuku' : '普通无障碍';
    const diag = sys?.diagnostics || { enabled: false, hasLogs: false, message: '' };
    const diagSub = diag.message ? esc(diag.message) : diag.enabled ? '记录中' : '未开启';
    return `<section class="privilege-screen settings-screen${phone ? ' is-phone' : ''}${still ? ' still' : ''}" aria-label="设置">
      ${phone ? `<div class="statusbar"><span class="num">${MF.clock()}</span><span class="sb-icons">${MF.statusIcons()}</span></div>` : ''}
      <header class="dd-head priv-head">
        <button class="icon-btn dd-back" data-act="close" aria-label="返回">${ic('chev-l', 26, 2)}</button>
        <h2 class="priv-head-title">设置</h2>
      </header>
      <div class="privilege-scroll">
        <div class="priv-inner">
          <div class="card">
            <div class="row plain priv-static">
              <span class="row-main"><span class="row-title">外观</span></span>
              <span class="row-end"><div class="seg priv-seg">${['light', 'dark']
                .map((t) => `<button class="${S.theme === t ? 'on' : ''}" data-act="set-theme" data-key="${t}">${t === 'dark' ? '深色' : '浅色'}</button>`)
                .join('')}</div></span>
            </div>
            <button class="row plain" data-act="display-pick">
              <span class="row-main"><span class="row-title">「我的」页显示</span></span>
              <span class="row-end"><span>${label}</span>${chev}</span>
            </button>
          </div>

          <div class="card">
            <div class="row plain priv-static">
              <span class="row-main"><span class="row-title">被控时保护应用配置</span><span class="row-sub">被远控时锁定应用设置</span></span>
              <span class="row-end"><button class="switch${sys?.protectionEnabled ? ' on' : ''}" data-act="system-protection-toggle" role="switch" aria-checked="${!!sys?.protectionEnabled}" aria-label="被控时保护应用配置"></button></span>
            </div>
            <button class="row plain" data-act="privileges">
              <span class="row-main"><span class="row-title">特权管理</span></span>
              <span class="row-end"><span>${privName}</span>${chev}</span>
            </button>
            <div class="row plain priv-static is-disabled" aria-disabled="true">
              <span class="row-main"><span class="row-title">开机自启</span></span>
              <span class="row-end"><span>当前不可用</span></span>
            </div>
          </div>

          <div class="card">
            <div class="row plain priv-static">
              <span class="row-main"><span class="row-title">记录诊断日志</span><span class="row-sub">${diagSub}</span></span>
              <span class="row-end"><button class="switch${diag.enabled ? ' on' : ''}" data-act="diagnostic-toggle" role="switch" aria-checked="${!!diag.enabled}" aria-label="记录诊断日志"></button></span>
            </div>
            <button class="row plain${diag.hasLogs ? '' : ' is-disabled'}" data-act="diagnostic-export" ${diag.hasLogs ? '' : 'disabled'}>
              <span class="row-main"><span class="row-title">导出诊断日志</span></span>
              <span class="row-end"><span>${diag.hasLogs ? '可导出' : '暂无日志'}</span>${chev}</span>
            </button>
          </div>

          <div class="card">
            <div class="row plain priv-static">
              <span class="row-main"><span class="row-title">线路测速</span></span>
              <span class="row-end"><span>按需测量</span></span>
            </div>
            <button class="row plain" data-act="licenses">
              <span class="row-main"><span class="row-title">开源与许可</span></span>
              <span class="row-end">${chev}</span>
            </button>
            <div class="row plain priv-static">
              <span class="row-main"><span class="row-title">版本</span></span>
              <span class="row-end"><span class="num">${esc(MF.APP_VERSION || '0.5-beta.4')} · AGPL-3.0</span></span>
            </div>
          </div>
        </div>
      </div>
    </section>`;
  };
  MF.modals.settings = (m) => MF.settingsScreenHtml(m, true);

  MF.modals.licenses = () => `<div class="dlg-title">开源与许可</div>
    <div class="dlg-desc">本项目永久免费、永久开源，保留全部上游出处与版权声明</div>
    <div class="dialog-body">${[
      ['MoFo-Remote / 辰夕易达', 'AGPL-3.0'],
      ['Moonlight', 'GPLv3'],
      ['Sunshine', 'GPLv3'],
      ['Shizuku API', 'MIT'],
      ['Dhizuku API', 'MIT'],
      ['libsu', 'Apache-2.0'],
      ['miuix', 'Apache-2.0'],
      ['Tailscale', 'BSD-3-Clause'],
    ]
      .map(([n, l]) => `<div class="dlg-row"><span class="v">${n}</span><span style="color:var(--on-surface-2);font-size:14px">${l}</span></div>`)
      .join('')}</div>
    <div class="btn-row"><button class="btn btn-secondary" data-act="close">关闭</button></div>`;

  /* —— 动作 —— */
  A['fail-switch'] = () => {
    const m = MF.top();
    MF.closeAll();
    if (m.deviceId || m.target) MF.open({ type: 'connect-route', id: m.deviceId, target: m.target, mode: m.mode, pick: null });
    else MF.open({ type: 'route' });
  };
  A['toggle-sec'] = (el) => {
    S.collapsed[el.dataset.key] = !S.collapsed[el.dataset.key];
    MF.renderPage();
  };
  A['go-servers'] = () => {
    MF.closeAll();
    MF.setTab('servers');
  };
  A.stub = (el) => MF.toast(`「${el.dataset.title}」在原型里没有展开`);
  A.settings = () => MF.open({ type: 'settings' });
  A.licenses = () => MF.open({ type: 'licenses' });
  A['set-theme'] = (el) => MF.setTheme(el.dataset.key);
  A['toggle-autostart'] = () => MF.toast('手机开机自启入口当前不可用；Android 后台接收与开机恢复请在特权管理中查看');
})(window.MF);
