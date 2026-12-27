// 远控窗口与会话状态：当前媒体流、下次偏好和实际统计保持分离。所有连接均为静态原型示例。
window.MF = window.MF || {};
MF.pops = MF.pops || {};
MF.modals = MF.modals || {};
(function (MF) {
  const S = MF.state;
  const esc = MF.esc;
  const ic = MF.ic;
  const A = MF.actions;
  S.session = null;
  S.ctlBy = {};
  S.ctlOpen = false;
  S.nextDeviceLines = S.nextDeviceLines || {};
  S.statsOpacity = S.statsOpacity || {};
  let winIntro = false;
  const pad = (n) => String(n).padStart(2, '0');
  const fmt = (ms) => { const t = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60].map(pad).join(':'); };
  MF.fmtDur = fmt;
  MF.clock = () => { const d = new Date(); return `${d.getHours()}:${pad(d.getMinutes())}`; };
  MF.bitrate = {
    of: (pos) => Math.max(2, Math.min(500, Math.round(2 * 250 ** (pos / 100)))),
    attrs: (value) => `min="0" max="100" step="0.1" value="${100 * Math.log(value / 2) / Math.log(250)}"`,
  };
  MF.sessionLines = function () {
    const d = MF.deviceById(S.session?.deviceId);
    return d ? MF.lines().filter((l) => d.via.includes(l.srcKey)) : [];
  };
  // 线路探测延迟不是媒体 RTT；不使用 MF.latOf 推算当前统计。
  MF.sessionLat = () => S.session?.stats.roundTripMs ?? null;
  MF.canControlSession = () => !!(S.session?.active && !S.session.watch && !S.session.min && !S.session.stream.retired && !S.session.stream.change?.pending);
  MF.sessionStats = function () {
    const s = S.session; if (!s) return '';
    const stats = s.stats;
    return ['原型示例 · 非实测', fmt(Date.now() - s.start), stats.transport || '传输：待采集', esc(s.path.name),
      stats.fps == null ? '帧率：待采集' : `${stats.fps} fps（示例）`,
      stats.bitrateMbps == null ? '码率：待采集' : `${stats.bitrateMbps} Mbps（示例）`,
      stats.roundTripMs == null ? 'RTT：待测速' : `${stats.roundTripMs} ms RTT（示例）`,
      stats.loss == null ? '丢包：待采集' : `${stats.loss}% loss（示例）`, stats.resolution || '分辨率：待采集'].join('<br>');
  };
  MF.sessionOpacityHtml = () => `<div class="stream-opacity"><label>FPS 统计不透明度 <output data-stats-opacity-output>${S.session.statsOpacity}%</output></label><input type="range" min="0" max="100" step="5" value="${S.session.statsOpacity}" data-stats-opacity aria-label="FPS 统计不透明度"></div>`;
  MF.sessionMediaLabel = () => `<span class="ss-media-label stream-demo-badge">原型示例画面 · 未连接真实设备</span>`;
  MF.renderSession = function () {
    const slot = document.getElementById('session-slot'); if (!slot) return;
    if (S.device === 'phone') return MF.ps.render();
    const s = S.session;
    if (!s || s.min) {
      slot.innerHTML = s?.pip ? `<button class="ss-pip-preview" data-act="ss-restore"><span>${ic('cast', 30)}小窗示例</span><b>${esc(s.name)}</b><small>点击恢复 · 无真实视频流</small></button>` : '';
      return;
    }
    slot.innerHTML = `<div class="session${winIntro ? ' intro' : ''}${s.maximized ? ' maximized' : ''}${s.full ? ' fullscreen' : ''}">
      <div class="ss-bar">
        <span class="ss-tab">${ic('shield', 15, 1.8)}<span>${esc(s.name)}</span><button data-act="ss-exit" aria-label="退出远控">${ic('close', 13, 2)}</button></span>
        <button class="ss-add" disabled title="新建标签暂未开放">${ic('plus', 16, 2)}</button>
        <span class="ss-net lv-off">${MF.bars('off')}<span data-ss-time>${fmt(Date.now() - s.start)}</span></span>
        <span class="ss-right"><button class="tb-btn" disabled title="语音当前不可用">${ic('mic', 18, 1.7)}</button>
          <button class="ss-cc" data-act="pop" data-pop="cc">${ic('sliders', 17, 1.7)}控制中心</button>
          <span class="win-ctl"><button data-act="ss-min" title="最小化远控窗口">${ic('min', 14)}</button><button data-act="ss-max" title="${s.maximized ? '还原' : '最大化'}远控窗口">${ic(s.maximized ? 'copy' : 'max', 13)}</button><button data-act="ss-exit" title="关闭远控窗口">${ic('close', 14)}</button></span>
        </span>
      </div>
      <div class="ss-screen view-${s.view === '实际大小 1:1' ? 'actual' : 'fit'}">
        <img src="${MF.IMG.landscape}" alt="远程画面媒体占位，非真实串流" draggable="false">
        <div class="ss-taskbar"><i></i><i></i><i></i><i></i><i></i><span class="ss-clock">${MF.clock()}</span></div>
        ${MF.sessionMediaLabel()}${s.watch ? '<span class="ps-badge">仅观看 · 输入已关闭</span>' : ''}
        ${s.stream.waiting || s.stream.retired ? `<div class="ss-stream-state">${ic('cast', 30)}<b>${s.stream.retired ? '当前媒体流已停止' : '等待首帧'}</b><span>${s.stream.retired ? '偏好仍已保存，可退出后重新连接' : '尚未收到画面，不把请求参数当作实测结果'}</span></div>` : ''}
        ${MF.km.on() && !s.watch ? MF.km.layer() : ''}
        ${!s.watch ? MF.km.over() : ''}
        <div class="ss-stats" data-ss-stats style="opacity:${s.statsOpacity / 100}">${MF.sessionStats()}</div>
        ${MF.ps.ui().echo ? `<div class="ps-echo">${esc(MF.ps.ui().echo)}</div>` : ''}
      </div>
      ${s.keyboard ? MF.ps.keyboard() : ''}
    </div>`;
    winIntro = false;
  };
  setInterval(() => {
    document.querySelectorAll('[data-since]').forEach((el) => { el.textContent = fmt(Date.now() - +el.dataset.since); });
    if (!S.session) return;
    document.querySelectorAll('[data-ss-time]').forEach((el) => { el.textContent = fmt(Date.now() - S.session.start); });
    document.querySelectorAll('[data-ss-stats]').forEach((el) => { el.innerHTML = MF.sessionStats(); });
  }, 1000);
  MF.openSession = function (info, opts = {}) {
    S.session = { ...info, start: Date.now() - (opts.ago || 0), min: !!opts.min, pip: false, view: '自适应', full: false,
      displayIndex: 0, colorMode: '常规色彩', fastRelay: false,
      maximized: false, watch: !!opts.ui?.watch, volume: 100, relativeMouse: false, textMode: false, systemKeys: true,
      keyboard: false, statsOpacity: S.statsOpacity[S.device] ?? (S.device === 'phone' ? 80 : 100), nextLineId: S.nextDeviceLines[info.deviceId] || null };
    MF.stream.init(S.session, opts.streamScenario || 'current');
    MF.ps.reset(opts.ui);
    MF.renderReview();
    if (S.device === 'phone') return MF.renderShell();
    winIntro = true; MF.renderSession(); MF.renderNav(); MF.renderPage();
  };
  MF.endSession = function (msg = '已退出远控示例') {
    if (S.session) MF.finishAssistSession();
    S.session = null; MF.closeAll();
    if (S.device === 'phone') MF.renderShell();
    else { MF.renderSession(); MF.refresh(); }
    MF.renderReview(); MF.toast(msg);
  };
  /* —— 被控中：本机（会话在后台也算）+ 别的设备 —— */
  MF.controllers = function (d) {
    const list = [];
    const s = S.session;
    if (s && s.deviceId === d.id) list.push({ local: true, name: '本机', path: s.relay ? s.path.name + ' 中转' : s.path.name, start: s.start });
    (S.ctlBy[d.id] || []).forEach((c, i) => list.push({ ...c, i }));
    return list;
  };

  MF.ctlBar = function (d) {
    const list = MF.controllers(d);
    if (!list.length) return '';
    const others = list.filter((c) => !c.local).map((c) => c.name);
    const who = list[0].local ? (others.length ? `本机和 ${others.join('、')}` : '本机') : others.join('、');
    const text = `${who}${/[ -~]$/.test(who) ? ' ' : ''}正在控制${d.os === 'win' ? '此电脑' : '此设备'}`;
    const me = S.device === 'phone' ? '这台手机' : MF.LOCAL.name;
    const rows = list
      .map(
        (c) => `<div class="ctl-row"><span class="ctl-who">${c.local ? `本机（${esc(me)}）` : esc(c.name)}</span>
          <span class="ctl-meta">经 ${esc(c.path)} · <span class="num" data-since="${c.start}">${fmt(Date.now() - c.start)}</span></span>
          <button class="link" data-act="ctl-stop" data-id="${d.id}" data-i="${c.local ? -1 : c.i}">断开</button></div>`,
      )
      .join('');
    return `<div class="ctl-bar${S.ctlOpen ? ' open' : ''}">
      <div class="ctl-main">
        <span class="ctl-ic">${ic('cast', 20, 1.8)}</span>
        <span class="ctl-t"><b>被控中</b><i class="ctl-sep"></i><span class="ctl-text">${esc(text)}</span></span>
        <button class="ctl-btn" data-act="ctl-stop-all" data-id="${d.id}">${S.device === 'phone' ? '全部断开' : '断开所有远控'}</button>
        <button class="ctl-more" data-act="ctl-more" aria-label="${S.ctlOpen ? '收起' : '展开'}">${ic('chev-d', 18, 2)}</button>
      </div>
      ${S.ctlOpen ? `<div class="ctl-list">${rows}</div>` : ''}
    </div>`;
  };

  // 本机正在远控（窗口在后台）时盖在画面上的提示
  MF.ctlCover = (act, label) =>
    `<div class="ctl-cover">${ic('cast', 40, 1.5)}<span>远程会话示例在后台</span><button class="btn btn-primary" data-act="${act}">${label}</button></div>`;

  /* —— 通用确认框 —— */
  MF.modals.confirm = (m) => `<div class="dlg-title">${esc(m.title)}</div><div class="dlg-desc">${esc(m.desc)}</div>
    <div class="btn-row"><button class="btn btn-secondary" data-act="close">取消</button><button class="btn ${m.danger ? 'btn-danger' : 'btn-primary'}" data-act="confirm-ok">${esc(m.ok)}</button></div>`;
  MF.confirm = (title, desc, ok, run, danger = true) => MF.open({ type: 'confirm', title, desc, ok, run, danger });
  A['confirm-ok'] = () => {
    const m = MF.top();
    MF.close();
    m.run();
  };

  A['ss-exit'] = () => MF.endSession();
  A['ss-min'] = () => {
    const s = S.session; if (!s) return;
    s.min = true; s.keyboard = false; MF.ps.ui().mods = [];
    MF.closeAll(); MF.renderSession();
    if (s.deviceId && MF.visibleDevices().some((d) => d.id === s.deviceId)) MF.setView('device:' + s.deviceId);
    else MF.refresh();
    MF.toast('远控示例已最小化，点击设备页恢复');
  };
  A['ss-restore'] = () => {
    if (!S.session) return;
    S.session.min = false; S.session.pip = false; MF.closeAll();
    if (S.device === 'phone') return MF.renderShell();
    winIntro = true; MF.renderSession();
  };
  A['ss-line'] = (el) => {
    const s = S.session; const l = MF.line(el.dataset.id);
    if (!s || !l || !l.ok || l.offline || !MF.sessionLines().some((candidate) => candidate.id === l.id)) return MF.toast('该线路当前不可用');
    s.nextLineId = l.id;
    if (s.deviceId) S.nextDeviceLines[s.deviceId] = l.id;
    MF.renderSession(); MF.renderOverlay(); MF.toast(`下次连接将使用 ${l.name}`);
  };
  A['ss-view'] = (el) => {
    const s = S.session; if (!s) return;
    if (el.dataset.value === '小窗模式') { s.pip = true; return A['ss-min'](); }
    s.view = el.dataset.value; MF.renderSession();
  };
  A['ss-max'] = () => { if (S.session) { S.session.maximized = !S.session.maximized; MF.renderSession(); } };
  A['ss-full'] = () => { if (S.session) { S.session.full = !S.session.full; MF.renderSession(); } };
  A['ss-watch'] = () => {
    const s = S.session; if (!s?.active) return;
    s.watch = !s.watch; s.keyboard = false; MF.ps.ui().watch = s.watch; MF.ps.ui().mods = []; MF.ps.ui().kb = null;
    MF.renderSession(); MF.toast(s.watch ? '仅观看：输入已关闭（原型状态）' : '已恢复控制模式（原型状态）');
  };
  A['ss-toggle'] = (el) => { if (MF.canControlSession()) { S.session[el.dataset.key] = !S.session[el.dataset.key]; MF.renderSession(); MF.toast('已更新原型输入模式；不会抓取本机键盘鼠标'); } };
  A['ss-keyboard'] = () => { if (MF.canControlSession()) { S.session.keyboard = !S.session.keyboard; MF.ps.ui().kb = 'pc'; MF.ps.ui().mods = []; MF.renderSession(); } };
  document.addEventListener('input', (event) => {
    const el = event.target; const s = S.session; if (!s) return;
    if (el.matches?.('[data-stats-opacity]')) {
      s.statsOpacity = +el.value;
      document.querySelectorAll('[data-ss-stats]').forEach((node) => { node.style.opacity = s.statsOpacity / 100; });
      document.querySelectorAll('[data-stats-opacity-output]').forEach((node) => { node.textContent = `${s.statsOpacity}%`; });
    } else if (el.matches?.('[data-session-volume]')) {
      s.volume = +el.value;
      document.querySelectorAll('[data-session-volume-output]').forEach((node) => { node.textContent = `${s.volume}%`; });
    }
  });
  document.addEventListener('change', (event) => {
    if (event.target.matches?.('[data-stats-opacity]') && S.session) S.statsOpacity[S.device] = S.session.statsOpacity;
  });
  A['ctl-more'] = () => {
    S.ctlOpen = !S.ctlOpen;
    MF.renderPage();
  };
  function stopOne(id, i) {
    if (i < 0) return MF.endSession('已断开本机的远控');
    S.ctlBy[id].splice(i, 1);
    MF.refresh();
    MF.renderReview();
    MF.toast('已断开这条远控');
  }
  A['ctl-stop'] = (el) => {
    const d = MF.DEVICES.find((x) => x.id === el.dataset.id);
    const i = +el.dataset.i;
    const name = i < 0 ? '本机' : S.ctlBy[d.id][i].name;
    MF.confirm(`断开${name === '本机' ? '本机的' : ` ${name} 的`}远控？`, `${d.name} 上的这条远控会立即结束`, '断开', () => stopOne(d.id, i));
  };
  A['ctl-stop-all'] = (el) => {
    const d = MF.DEVICES.find((x) => x.id === el.dataset.id);
    MF.confirm('断开所有远控？', `正在远控 ${d.name} 的 ${MF.controllers(d).length} 个连接都会立即结束`, '全部断开', () => {
      delete S.ctlBy[d.id];
      if (S.session && S.session.deviceId === d.id) return MF.endSession('已断开所有远控');
      MF.refresh();
      MF.renderReview();
      MF.toast('已断开所有远控');
    });
  };
})(window.MF);
