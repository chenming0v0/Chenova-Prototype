// 桌面远控窗口的级联菜单。
(function (MF) {
  const { state: S, actions: A, ic, esc } = MF;
  const displays = ['显示屏 1（VDD by MTT）', '显示屏 2'];
  const divider = '<div class="pop-sep"></div>';
  const arrow = `<span class="cc-arr">${ic('chev-r', 14)}</span>`;
  const mark = (on) => `<span class="cc-dot">${on ? '•' : ''}</span>`;
  const item = (act, label, on = false, extra = '', disabled = false, detail = '') =>
    `<button class="pop-item ss-menu-row" data-act="${act}" ${extra} ${disabled ? 'disabled' : ''}>${mark(on)}<span>${label}${detail ? `<small>${detail}</small>` : ''}</span></button>`;
  const sub = (icon, label, body, cls = '') =>
    `<div class="cc-item has-sub" data-cc="${icon}" tabindex="0">${ic(icon, 17)}<span>${label}</span>${arrow}<div class="cc-sub popover ${cls}">${body}</div></div>`;
  const command = (act, icon, label, shortcut = '') =>
    `<button class="pop-item" data-act="${act}">${ic(icon, 17)}${label}${shortcut ? `<span class="pop-end">${shortcut}</span>` : ''}</button>`;

  // 斜向进入左侧子菜单时，延迟切换经过的同级菜单项。
  MF.bindControlMenu = (slot) => {
    slot.querySelectorAll('.cc, .cc-sub').forEach((menu) => {
      let timer;
      function activate(row) {
        clearTimeout(timer);
        const previous = menu.querySelector(':scope > .cc-open');
        if (previous === row) return;
        previous?.classList.remove('cc-open');
        previous?.querySelectorAll('.cc-open').forEach((child) => child.classList.remove('cc-open'));
        if (row.matches('.cc-item')) row.classList.add('cc-open');
      }
      for (const row of menu.children) {
        if (!row.matches('.cc-item, .pop-item')) continue;
        row.addEventListener('pointerenter', () => {
          clearTimeout(timer);
          if (menu.querySelector(':scope > .cc-open')) timer = setTimeout(() => activate(row), 240);
          else activate(row);
        });
        row.addEventListener('focusin', () => activate(row));
        row.addEventListener('pointerdown', () => activate(row));
      }
    });
  };

  function quality(s) {
    const stream = s.stream;
    const p = MF.streamPreference(s.streamKey);
    const locked = stream.retired || stream.change?.pending || !stream.capability.editable;
    const option = (field, value, label) => {
      const selected = field === 'fps' ? p.fps === value : p.qualityPreset === value;
      const why = MF.stream.optionReason(s, field, value);
      return item('stream-' + field, label, selected,
        `data-stream-id="${esc(s.streamKey)}" data-stream-scope="session" data-value="${value}" title="${esc(why)}"`, locked || why);
    };
    const presets = ['自动', '原画', '超清', '高清'].map((name) => {
      const label = name === '自动' ? '自动（高清）' : `${name} ${MF.stream.presets[name] / 1000}M`;
      return option('quality', name, label);
    });
    const custom = `<div class="cc-item has-sub" tabindex="0" data-cc="custom">${mark(p.qualityPreset == null)}自定义${arrow}
      <div class="cc-sub popover cc-bitrate">${MF.stream.range(s, locked)}</div></div>`;
    const rates = [...MF.stream.fps].reverse().map((fps) => option('fps', fps, `${fps} 帧`));
    const colors = ['真彩', '常规色彩', 'HDR'].map((mode) => item('ss-color', mode, s.colorMode === mode, `data-value="${mode}"`));
    const relay = item('ss-relay', '高速中转连接 Beta', s.fastRelay, '', false, '画面卡顿时可提升流畅度，仅本次远控生效。');
    return [presets.join('') + custom, rates.join(''), colors.join(''), relay].join(divider);
  }

  MF.pops.cc = { align: 'right', cls: 'cc', html() {
    const s = S.session;
    if (!s) return '';
    const screens = displays.map((name, i) => item('ss-display', name, i === s.displayIndex, `data-index="${i}"`)).join('');
    const route = MF.sessionLines().map((line) => {
      const disabled = !line.ok || line.offline;
      const next = s.nextLineId === line.id;
      const status = disabled ? '不可用' : next ? '下次使用' : '';
      return `<button class="pop-item" data-act="ss-line" data-id="${esc(line.id)}" ${disabled ? 'disabled' : ''}>
        ${mark(s.lineId === line.id)}<span class="cc-line-name" title="${esc(line.name)}">${esc(line.name)}</span>
        ${status ? `<span class="pop-end">${status}</span>` : ''}
      </button>`;
    }).join('') || '<div class="pop-empty">暂无可选线路</div>';
    const can = MF.canControlSession();
    const peripherals = item('ss-toggle', '相对鼠标', s.relativeMouse, 'data-key="relativeMouse"', !can) +
      item('ss-toggle', '文本输入（输入法）', s.textMode, 'data-key="textMode"', !can) +
      item('ss-toggle', '系统快捷键', s.systemKeys, 'data-key="systemKeys"', !can) +
      item('ss-keyboard', '屏幕键盘', s.keyboard, '', !can);
    const tools = item('', '文件传输', false, '', true) +
      item('ss-watch', s.watch ? '恢复控制' : '启用观看模式', s.watch, '', !s.active) +
      item('km-toggle', '按键映射', MF.km.on(), '', !can) + item('km-edit', '自定义键位', false, '', !can);
    const security = ['远控结束后被控端自动锁屏', '被控端静音运行', '防窥：关闭被控端显示屏'].map((label) => item('', label, false, '', true)).join('');
    const more = sub('route', '线路', route, 'cc-lines') + sub('shield', '安全', security) +
      command('ss-stream-details', 'chart', '串流详情') + command('ss-min', 'min', '最小化到后台');
    const views = ['自适应', '实际大小 1:1', '小窗模式'].map((v) => item('ss-view', v, s.view === v, `data-value="${v}"`)).join('');
    const sound = `<div class="stream-opacity"><label>音量 <output data-session-volume-output>${s.volume}%</output></label><input type="range" min="0" max="100" value="${s.volume}" data-session-volume aria-label="音量"></div>`;
    return sub('monitor', displays[s.displayIndex], screens) +
      command('ss-next-display', 'screens', '切换下一个屏幕', 'Ctrl+Alt+→') + divider +
      sub('image', '画质', quality(s), 'cc-quality') +
      sub('window', '窗口', views + divider + MF.sessionOpacityHtml()) +
      sub('volume', '声音', sound) + sub('plug', '外设', peripherals) +
      sub('cube', '工具', tools) + sub('grid', '更多', more) + divider +
      command('ss-full', 'expand', s.full ? '退出全屏' : '全屏', 'Ctrl+Alt+F') + divider +
      command('ss-exit', 'exit', '退出远控');
  } };
  MF.modals['stream-details'] = () => `<div class="dlg-title">串流详情</div>
    <div class="dialog-body cc-details">${MF.stream.controls(S.session)}</div>
    <div class="btn-row"><button class="btn btn-primary" data-act="close">完成</button></div>`;
  A['ss-stream-details'] = () => MF.open({ type: 'stream-details' });
  function selectDisplay(index) {
    S.session.displayIndex = index;
    MF.toast(displays[index]);
  }
  A['ss-display'] = (el) => selectDisplay(Number(el.dataset.index));
  A['ss-next-display'] = () => selectDisplay((S.session.displayIndex + 1) % displays.length);
  A['ss-color'] = (el) => { S.session.colorMode = el.dataset.value; };
  A['ss-relay'] = () => { S.session.fastRelay = !S.session.fastRelay; };
  document.addEventListener('keydown', (event) => {
    if (S.device !== 'desktop' || !S.session || S.session.min || !event.ctrlKey || !event.altKey || event.repeat) return;
    if (MF.top() && MF.top().name !== 'cc') return;
    if (event.code !== 'ArrowRight' && event.code !== 'KeyF') return;
    event.preventDefault();
    MF.closeAll();
    A[event.code === 'KeyF' ? 'ss-full' : 'ss-next-display']();
  });
})(window.MF);
