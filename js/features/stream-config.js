// 与当前软件同源语义的串流设置。这里只保存原型状态，不连接设备、不制造实测回执。
window.MF = window.MF || {};
(function (MF) {
  const S = MF.state;
  const A = MF.actions;
  const esc = MF.esc;
  const FPS = [30, 60, 90, 120, 144];
  const PRESETS = { 高清: 8000, 超清: 14000, 原画: 30000 };
  const scenarios = {
    current: '支持当前流切换',
    'next-only': '仅下次连接生效',
    waiting: '等待首帧',
    limited: '双方能力受限',
    unsupported: '平台不可用',
  };
  S.streamPrefs = S.streamPrefs || {};
  S.streamCards = S.streamCards || {};
  S.streamCapabilities = S.streamCapabilities || {};
  const keyOf = (id) => String(id || 'assist-preview');
  const defaults = () => ({ revision: 0, width: 1280, height: 720, fps: 30, bitrateKbps: 8000, qualityPreset: '高清' });
  const preference = (id) => (S.streamPrefs[keyOf(id)] = S.streamPrefs[keyOf(id)] || defaults());
  const cardState = (id) => (S.streamCards[keyOf(id)] = S.streamCards[keyOf(id)] || { custom: preference(id).qualityPreset == null, message: '' });
  const modeBitrate = (p) => Math.max(2000, Math.min(500000, Math.floor(p.width * p.height * p.fps / 10000)));
  const qualityBitrate = (q, p) => q === '自动' ? modeBitrate(p) : PRESETS[q];
  const mbps = (p) => Math.floor(p.bitrateKbps / 1000);
  const summary = (p) => `${p.width} × ${p.height} · 目标 ${p.fps} 帧 · ${mbps(p)} Mbps`;
  const same = (a, b) => a && b && ['width', 'height', 'fps', 'bitrateKbps'].every((k) => a[k] === b[k]);
  const capability = (name) => ({
    editable: name !== 'unsupported',
    current: ['current', 'limited'].includes(name),
    fps: name === 'waiting' ? null : name === 'limited' ? [30, 60] : FPS,
    maxMbps: name === 'limited' ? 30 : 500,
    reason: name === 'unsupported' ? '当前平台尚未接入流配置' : '',
  });
  function reason(p, cap) {
    if (!cap) return '';
    if (!cap.editable) return cap.reason || '当前平台不可用';
    if (cap.fps && !cap.fps.includes(p.fps)) return `双方尚未确认 ${p.width}×${p.height}@${p.fps} 可用`;
    if (p.bitrateKbps > cap.maxMbps * 1000) return `网络码率超出本次平台范围（2–${cap.maxMbps} Mbps）`;
    return '';
  }
  const currentSession = (id) => S.session && S.session.streamKey === keyOf(id) ? S.session : null;
  const getCap = (id, scope) => scope === 'session' ? currentSession(id)?.stream.capability : S.streamCapabilities[keyOf(id)];
  function candidate(id, field, value) {
    const p = { ...preference(id) };
    if (field === 'fps') {
      p.fps = +value;
      if (p.qualityPreset === '自动') p.bitrateKbps = modeBitrate(p);
    } else if (field === 'quality') {
      p.qualityPreset = value;
      p.bitrateKbps = qualityBitrate(value, p);
    } else if (field === 'bitrate') {
      p.bitrateKbps = +value * 1000;
      p.qualityPreset = null;
    }
    return p;
  }
  const attrs = (id, scope) => `data-stream-id="${esc(keyOf(id))}" data-stream-scope="${scope}" data-keep`;
  function bitrateRange(id, scope, cap, locked) {
    const p = preference(id);
    const maximum = scope === 'session' ? (cap?.maxMbps || 500) : 500;
    const rangeValue = scope === 'session' ? 100 * Math.log(Math.max(2, mbps(p)) / 2) / Math.log(maximum / 2) : mbps(p);
    return `<div class="stream-range"><label>目标码率 <output data-stream-output>${mbps(p)} Mbps</output></label><input type="range" ${scope === 'session' ? `min="0" max="100" step="0.1" value="${rangeValue}"` : `min="2" max="500" step="1" value="${mbps(p)}"`} data-stream-range="bitrate" data-stream-maximum="${maximum}" ${attrs(id, scope)} aria-label="目标码率" ${locked || (cap && !cap.editable) || (scope === 'session' && cap?.fps && !cap.fps.includes(p.fps)) ? 'disabled' : ''}><div class="stream-range-ticks"><span>2 Mbps</span><span>${maximum} Mbps</span></div><small data-stream-estimate>按所选码率估算约 ${Math.round(p.bitrateKbps * 60 / 8000)} MB/分钟，不是实测吞吐。</small><small data-stream-draft></small></div>`;
  }
  function choices(id, scope, cap, locked) {
    const p = preference(id);
    const ui = cardState(id);
    const option = (field, value, label, detail) => {
      const why = reason(candidate(id, field, value), cap);
      const selected = field === 'fps' ? p.fps === value : p.qualityPreset === value;
      return `<button type="button" class="stream-option${selected ? ' selected' : ''}" data-act="stream-${field}" data-value="${esc(value)}" ${attrs(id, scope)} role="radio" aria-checked="${selected}" ${why || locked ? 'disabled' : ''} title="${esc(why || '')}">${label}${detail ? `<small>${why ? '不可用' : detail}</small>` : ''}</button>`;
    };
    const custom = scope === 'session' ? (currentSession(id)?.stream.custom ?? ui.custom) : ui.custom;
    return `<div class="stream-choice-row" role="radiogroup" aria-label="目标帧率">${FPS.map((fps) => option('fps', fps, `${fps} 帧`)).join('')}</div>
      <div class="stream-choice-row" role="radiogroup" aria-label="画质编辑方式">${[false, true].map((isCustom) => `<button class="stream-option${custom === isCustom ? ' selected' : ''}" data-act="stream-editor" data-value="${isCustom ? 'custom' : 'preset'}" ${attrs(id, scope)} role="radio" aria-checked="${custom === isCustom}" ${locked ? 'disabled' : ''}>${isCustom ? '自定义码率' : '预设画质'}</button>`).join('')}</div>
      ${custom ? bitrateRange(id, scope, cap, locked) : `<div class="stream-choice-row stream-qualities" role="radiogroup" aria-label="画质预设">${['自动', ...Object.keys(PRESETS)].map((q) => option('quality', q, q, `${Math.floor(qualityBitrate(q, p) / 1000)} Mbps`)).join('')}</div>`}
      ${cap?.fps ? `<p class="stream-hint">灰色选项不满足本次双方能力或网络预算。能力声明不是实测吞吐。</p>` : ''}`;
  }
  MF.streamSettingsButton = (device) => device.local ? '' :
    `<button class="stream-open" data-act="stream-settings" data-id="${esc(device.id)}">${MF.ic('image', 17)}画质设置</button>`;

  A['stream-settings'] = (el) => {
    const device = MF.deviceById(el.dataset.id);
    if (!device || device.local) return;
    cardState(device.id).custom = preference(device.id).qualityPreset == null;
    MF.open({ type: 'stream-settings', id: device.id, name: device.name });
  };
  MF.modals['stream-settings'] = ({ id, name }) => {
    const ui = cardState(id);
    return `<div class="dlg-title">画质设置</div>
      <div class="dlg-desc">${esc(name)} · 下次连接生效</div>
      <div class="dialog-body stream-preferences">
        <strong>目标帧率</strong>
        ${choices(id, 'pre', getCap(id, 'pre'), false)}
        ${ui.error ? `<div class="stream-error" role="alert">${esc(ui.error)}</div>` : ''}
      </div>
      <div class="btn-row">
        <button class="btn btn-secondary" data-act="stream-default" ${attrs(id, 'pre')}>恢复默认</button>
        <button class="btn btn-primary" data-act="close">完成</button>
      </div>`;
  };

  function hint(s) {
    const c = s.stream;
    if (!c.capability.editable) return c.capability.reason;
    if (!c.capability.fps) return '可先调低帧率和码率，连接时会核验双方能力。';
    if (c.capability.current) return '选择后应用到当前画面，并记住这次设置；必须等待实际参数与新画面回执。';
    return '对端使用本次启动参数，已选设置会用于下次连接。';
  }
  const PHASES = ['正在核验双方切换能力', '正在释放旧流输入与解码资源', '正在启动新的媒体流', '正在等待实际参数与新画面回执'];
  MF.stream = {
    preference, defaults, summary, scenarios, fps: FPS, presets: PRESETS,
    optionReason: (s, field, value) => reason(candidate(s.streamKey, field, value), s.stream.capability),
    range: (s, locked) => bitrateRange(s.streamKey, 'session', s.stream.capability, locked),
    init(s, scenario = 'current') {
      s.streamKey = keyOf(s.deviceId || s.streamKey);
      const p = preference(s.streamKey);
      const native = { ...p, width: 1920, height: 1080 };
      if (native.qualityPreset === '自动') native.bitrateKbps = modeBitrate(native);
      S.streamPrefs[s.streamKey] = native;
      const name = scenarios[scenario] ? scenario : 'current';
      const current = name === 'limited' && reason(native, capability(name)) ? { ...native, fps: 30, bitrateKbps: 8000, qualityPreset: '高清' } : { ...native };
      s.stream = { scenario: name, capability: capability(name), submitted: { ...current }, current, change: null,
        retired: false, waiting: name === 'waiting', received: null, custom: native.qualityPreset == null, message: '' };
      s.active = name !== 'waiting' && name !== 'unsupported';
      s.stats = { fps: null, bitrateMbps: null, roundTripMs: null, loss: null, resolution: null, transport: null };
      s.fps = native.fps; s.bitrate = mbps(native); s.quality = native.qualityPreset; s.qmode = native.qualityPreset == null ? 'custom' : 'preset';
    },
    controls(s) {
      if (!s?.stream) return '';
      const c = s.stream;
      const p = preference(s.streamKey);
      const pending = c.change?.pending;
      const label = pending ? PHASES[c.change.step] : c.message;
      return `<section class="stream-session-controls" data-stream-session="${esc(s.streamKey)}">
        <div class="stream-section-title">帧率与画质</div><p class="stream-hint">${hint(s)}</p>
        <div class="stream-state-pair"><div><span>当前流 · 启动参数</span><b>${summary(c.current)}</b><small>${c.retired ? '当前媒体流已停止' : c.waiting ? '等待首帧，不代表已生效' : '配置值；实际帧率与码率见画面统计'}</small></div><div><span>已保存 · 下次连接</span><b>${summary(p)}</b><small>分辨率在连接时跟随被控端；重新核验双方能力</small></div></div>
        ${choices(s.streamKey, 'session', c.capability, pending || c.retired)}
        ${!same(c.current, p) && c.capability.current && !pending && !c.retired ? `<button class="stream-default" data-act="stream-apply" ${attrs(s.streamKey, 'session')}>应用已保存的画质</button>` : ''}
        ${label ? `<p class="stream-message" role="status">${esc(label)}</p>` : ''}
        <div class="stream-fixed-info"><span>分辨率</span><b>${c.received ? `${c.received}（示例回执）` : '等待画面尺寸回执'}</b><span>编码格式</span><b>H.264 · 8-bit · SDR</b><span>编码器 / 解码器</span><b>实现名称尚未回报</b></div>
        <p class="stream-hint">本次原型场景：${scenarios[c.scenario]}。1920 × 1080 为示例显示屏声明；不是设备实测。</p>
        ${pending ? `<div class="stream-demo-controls"><b>原型回执演示 · 非软件按钮</b><button data-act="stream-ack" ${attrs(s.streamKey, 'session')}>${c.change.step < 3 ? '推进下一阶段' : '收到示例成功回执'}</button><button data-act="stream-reject" ${attrs(s.streamKey, 'session')}>模拟拒绝 / 失败</button></div>` : c.waiting ? `<div class="stream-demo-controls"><b>原型回执演示 · 非软件按钮</b><button data-act="stream-first-frame" ${attrs(s.streamKey, 'session')}>收到示例首帧与能力</button></div>` : ''}
      </section>`;
    },
    refresh() {
      if (MF.top()?.type === 'stream-settings') MF.renderOverlay();
      document.querySelectorAll('[data-stream-session]').forEach((el) => {
        if (S.session?.streamKey === el.dataset.streamSession) el.outerHTML = MF.stream.controls(S.session);
      });
      document.querySelectorAll('[data-stream-current-summary]').forEach((el) => { if (S.session) el.textContent = summary(S.session.stream.current); });
      document.querySelectorAll('[data-ss-stats]').forEach((el) => { if (S.session) el.innerHTML = MF.sessionStats(); });
    },
  };
  MF.streamPreference = preference;
  MF.setStreamScenario = function (scenario) {
    if (!S.session || !scenarios[scenario]) return;
    MF.stream.init(S.session, scenario);
    MF.renderSession();
    MF.renderOverlay();
    MF.renderReview();
  };
  function applyChange(s) {
    const c = s.stream;
    c.current = { ...c.change.preference };
    c.received = `${c.current.width} × ${c.current.height}`;
    c.change.pending = false;
    c.message = '当前流配置已应用（示例回执）；实测帧率与码率仍待采集。';
    s.fps = c.current.fps;
    s.bitrate = mbps(c.current);
  }
  function requestCurrent(s, quickChange = false) {
    const c = s.stream;
    if (c.change?.pending || c.retired || !c.capability.current) return;
    const problem = reason(preference(s.streamKey), c.capability);
    if (problem) { c.message = problem; MF.stream.refresh(); return; }
    if (same(c.current, preference(s.streamKey))) return;
    MF.ps.ui().mods = [];
    MF.ps.ui().rmode = false;
    c.change = { pending: true, step: 0, preference: { ...preference(s.streamKey) } };
    c.message = '';
    // 桌面快捷菜单自动演示成功回执，串流详情中仍可分步演示。
    if (quickChange) {
      applyChange(s);
    }
    MF.stream.refresh();
    MF.renderSession();
  }
  function save(id, field, value, scope, restore = false, quickChange = false) {
    const ui = cardState(id);
    const s = currentSession(id);
    if (scope === 'session' && (s?.stream.change?.pending || s?.stream.retired)) return;
    const p = restore ? defaults() : candidate(id, field, value);
    const problem = restore ? '' : reason(p, getCap(id, scope));
    if (!FPS.includes(p.fps) || !Number.isFinite(p.bitrateKbps) || p.bitrateKbps < 2000 || p.bitrateKbps > 500000 || problem) {
      ui.error = problem || '网络码率须为 2–500 Mbps';
      ui.message = '';
      if (s && scope === 'session') s.stream.message = ui.error;
      MF.stream.refresh();
      return;
    }
    p.revision = preference(id).revision + 1;
    S.streamPrefs[keyOf(id)] = p;
    ui.error = '';
    ui.message = '已保存原型中的下次连接偏好；未连接真实设备。';
    if (restore || field !== 'fps') ui.custom = p.qualityPreset == null;
    if (s && scope === 'session') {
      s.stream.custom = p.qualityPreset == null;
      if (s.stream.capability.current) requestCurrent(s, quickChange);
      else s.stream.message = s.stream.waiting ? '偏好已保存；等待首帧时可降低目标码率，帧率需待画面就绪后切换。' : '已保存用于下次连接；当前媒体流保持本次启动参数。';
    }
    MF.stream.refresh();
  }
  A['stream-editor'] = (el) => {
    const { streamId: id, streamScope: scope, value } = el.dataset;
    if (scope === 'session') { const s = currentSession(id); if (!s || s.stream.change?.pending) return; s.stream.custom = value === 'custom'; }
    else cardState(id).custom = value === 'custom';
    MF.stream.refresh();
  };
  function saveOption(el, field, value) {
    const quick = !!el.closest?.('.cc-quality');
    save(el.dataset.streamId, field, value, el.dataset.streamScope, false, quick);
    if (quick && field === 'bitrate') {
      const menu = el.closest('.cc-quality');
      menu.querySelectorAll('[data-act="stream-quality"] .cc-dot').forEach((dot) => { dot.textContent = ''; });
      menu.querySelector('[data-cc="custom"] > .cc-dot').textContent = '•';
      menu.querySelector('[data-stream-output]').textContent = `${value} Mbps`;
    }
  }
  ['fps', 'quality'].forEach((field) => {
    A['stream-' + field] = (el) => saveOption(el, field, el.dataset.value);
  });
  A['stream-default'] = (el) => save(el.dataset.streamId, '', '', el.dataset.streamScope, true);
  A['stream-apply'] = (el) => { const s = currentSession(el.dataset.streamId); if (s) requestCurrent(s); };
  A['stream-ack'] = () => {
    const s = S.session; const c = s?.stream;
    if (!c?.change?.pending) return;
    if (c.change.step < 3) c.change.step++;
    else {
      applyChange(s);
    }
    MF.renderSession(); MF.renderOverlay();
  };
  A['stream-reject'] = () => {
    const c = S.session?.stream;
    if (!c?.change?.pending) return;
    c.retired = c.change.step >= 1;
    c.change.pending = false;
    c.message = c.retired ? '切换失败（示例）：旧流已释放，当前媒体流已停止；已保存的偏好仍可供下次连接。' : '切换被拒绝（示例）：双方能力未确认，当前流未改动；偏好仍已保存。';
    MF.renderSession(); MF.renderOverlay();
  };
  A['stream-first-frame'] = () => {
    const s = S.session; if (!s?.stream.waiting) return;
    s.stream.waiting = false; s.active = true; s.stream.capability = capability('current'); s.stream.scenario = 'current';
    s.stream.message = '已收到示例首帧；已保存的画质与当前流分开显示。';
    MF.renderSession(); MF.renderOverlay();
  };
  const readRange = (el) => el.dataset.streamScope === 'session' ? Math.round(2 * (Number(el.dataset.streamMaximum) / 2) ** (+el.value / 100)) : Math.round(+el.value);
  document.addEventListener('input', (event) => {
    const el = event.target;
    if (!el.matches?.('[data-stream-range]') || el.disabled) return;
    const value = readRange(el);
    const box = el.closest('.stream-range');
    box.querySelector('[data-stream-output]').textContent = `${value} Mbps（草稿）`;
    box.querySelector('[data-stream-estimate]').textContent = `按所选码率估算约 ${Math.round(value * 60 / 8)} MB/分钟，不是实测吞吐。`;
    box.querySelector('[data-stream-draft]').textContent = '松开滑块或结束键盘调整后保存；当前流尚未改变。';
  });
  document.addEventListener('change', (event) => {
    const el = event.target;
    if (!el.matches?.('[data-stream-range]') || el.disabled) return;
    saveOption(el, 'bitrate', readRange(el));
  });
})(window.MF);
