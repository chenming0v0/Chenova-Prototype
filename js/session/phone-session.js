// 手机远控与共用屏幕键盘：对照当前软件的能力与输入闸门。
// 静态媒体占位始终标为示例；不模拟任务视图、不用自绘键盘冒充 Android 系统输入法。
window.MF = window.MF || {};

(function (MF) {
  const S = MF.state;
  const esc = MF.esc;
  const ic = MF.ic;
  const A = MF.actions;

  const fresh = () => ({
    panel: false,
    page: 'main',
    lineFrom: 'main',
    kb: null,
    kbTab: 'pc',
    kbPage: 0,
    combo: false,
    mods: [],
    touch: 'pointer',
    showMouse: true,
    tablet: false,
    vmouse: true,
    sound: true,
    watch: false,
    full: false,
    notch: false,
    mic: false,
    micBar: false,
    pipBar: true,
    autoPip: false,
    hideBar: 'keymap', // 自动隐藏工具栏：keymap 按键映射启用时 / all 全局 / never 不隐藏
    rmode: false, // 左侧热区按住时：单击变右键
    imeDraft: '',
    shifted: false,
    symbols: false,
    numbers: false,
    guide: 0, // 操控指南第几步，0 = 不显示
    echo: '',
    enter: '',
    intro: true, // 刚进远控：画面入场动画只播这一次
  });
  let U = fresh();
  let shownPage = '';
  let fabShown = false;
  MF.ps = {
    reset(init) {
      U = { ...fresh(), ...init };
      shownPage = ''; fabShown = false; shownKb = '';
      MF.km.reset();
      // 第一次进远控时自动弹出操控指南；看过就记住，和其他首次引导一起在评审面板里重看
      if (S.device === 'phone' && S.guidesEnabled && !MF.guide.seen('remote') && !U.watch) {
        MF.guide.done('remote');
        U.guide = 1;
      }
    },
    ui: () => U,
  };

  const MODS = ['Ctrl', 'Shift', 'Alt', 'Win'];
  const SHORTCUTS = [
    ['Alt+Space', '窗口菜单'],
    ['Ctrl+Alt+A', '截图'],
    ['Ctrl+Shift+Esc', '任务管理器'],
    ['Caps Lock', '大小写锁定'],
    ['Ctrl+C', '复制'],
    ['Ctrl+V', '粘贴'],
    ['Ctrl+X', '剪切'],
    ['Ctrl+A', '全选'],
    ['Ctrl+Z', '撤销'],
    ['Ctrl+S', '保存'],
    ['Win', '开始'],
    ['Win+D', '显示桌面'],
    ['Win+Tab', '切换窗口'],
    ['Win+L', '锁定屏幕'],
  ];
  // 电脑键盘两页，每个键：[显示, 发送的键名, 宽度]
  const keys = (s) => s.split(' ').map((x) => [x, x, 1]);
  const PC = [
    [keys('1 2 3 4 5 6 7 8 9 0'), keys('Q W E R T Y U I O P'), [...keys('A S D F G H J K L'), ['⌫', 'Backspace', 1]], [...keys('Z X C V B N M'), ['Space', 'Space', 1.5], ['Enter', 'Enter', 1.5]]],
    [
      [['- _', '-', 1], ['= +', '=', 1], ['[ {', '[', 1], ['] }', ']', 1], ['\\ |', '\\', 1], ['; :', ';', 1], [`' "`, "'", 1], [', <', ',', 1], ['. >', '.', 1], ['/ ?', '/', 1]],
      [...keys('F1 F2 F3 F4 PrtSc ScrLk Pause Esc Tab'), ['` ~', '`', 1]],
      [...keys('F5 F6 F7 F8 Ins Home PgUp'), ['Caps', 'CapsLock', 1], ['▲', '↑', 1], ['', '', 1]],
      [...keys('F9 F10 F11 F12 Del End PgDn'), ['◀', '←', 1], ['▼', '↓', 1], ['▶', '→', 1]],
    ],
  ];
  const IME = [
    [...'qwertyuiop'].map((c, i) => [c, '1234567890'[i]]),
    [...'asdfghjkl'].map((c, i) => [c, '~!@#%^&*?'[i]]),
    [...'zxcvbnm'].map((c, i) => [c, '()-_:;/'[i]]),
  ];
  const HIDE = { keymap: '按键映射启用时隐藏', all: '全局隐藏', never: '不隐藏' };
  const disabled = () => MF.canControlSession() ? '' : ' disabled';

  const CURSOR =
    '<svg class="ps-cursor" width="15" height="21" viewBox="0 0 15 21" aria-hidden="true"><path d="M1.2 1.2v15.6l4.1-3.9 2.8 6.4 2.7-1.2-2.8-6.2h5.7z" fill="#fff" stroke="#111" stroke-width="1.2" stroke-linejoin="round"/></svg>';
  // 鼠标按键：左 / 右半边点亮
  MF.mouseGlyph = (side, size = 22) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="${
      side === 'l' ? 'M12 3.4A5.1 5.1 0 0 0 6.9 8.5v.8H12z' : side === 'r' ? 'M12 3.4a5.1 5.1 0 0 1 5.1 5.1v.8H12z' : 'M10.6 5.2h2.8v3.6h-2.8z'
    }" fill="var(--primary)" stroke="none"/><rect x="6.5" y="3" width="11" height="18" rx="5.5"/><path d="M12 3v6.5M6.5 9.5h11"/></svg>`;

  const chev = `<span class="ps-chev">${ic('chev-r', 16, 2)}</span>`;
  const sw = (key, enabled = true) => `<button class="switch${U[key] ? ' on' : ''}" data-act="ps-toggle" data-key="${key}" aria-label="${key}" aria-pressed="${U[key]}"${enabled ? '' : ' disabled'}></button>`;
  const lead = (icon) => (icon ? ic(icon, 20, 1.7) : '');
  const navRow = (icon, label, page, end = '') =>
    `<button class="ps-row" data-act="ps-page" data-page="${page}">${lead(icon)}<span class="ps-rt">${label}</span>${end ? `<em>${end}</em>` : ''}${chev}</button>`;
  const actRow = (act, icon, label, end = '') => `<button class="ps-row" data-act="${act}">${lead(icon)}<span class="ps-rt">${label}</span>${end ? `<em>${end}</em>` : ''}${chev}</button>`;
  const toggleRow = (icon, label, key, desc = '', enabled = true) =>
    `<div class="ps-row${enabled ? '' : ' dis'}">${lead(icon)}<span class="ps-rt">${label}${desc ? `<small>${desc}</small>` : ''}</span>${sw(key, enabled)}</div>`;
  const seg = (key, opts, val, cls = '') =>
    `<div class="ps-seg ${cls}">${opts
      .map(([v, label, sub]) => `<button class="${String(v) === String(val) ? 'on' : ''}" data-act="ps-seg" data-key="${key}" data-val="${v}">${label}${sub ? `<small>${sub}</small>` : ''}</button>`)
      .join('')}</div>`;
  MF.ps.seg = seg;
  MF.ps.chev = chev;

  function latOf(s) {
    const ms = s.stats.roundTripMs;
    return `<span class="lat lv-${MF.level(ms)}">${MF.bars(MF.level(ms))}<span class="ms">${ms == null ? '待测速' : `${ms} ms（示例）`}</span></span>`;
  }

  // 工具条收成小圆钮：全局隐藏，或启用按键映射时隐藏
  const barHidden = () => U.hideBar === 'all' || (U.hideBar === 'keymap' && MF.km.on());

  /* —— 画面 —— */
  function stage(s) {
    const pointer = U.touch === 'pointer';
    const km = MF.km.on();
    const mouse = MF.canControlSession() && !km && (pointer ? U.showMouse : U.vmouse);
    return `<div class="ps-stage${U.full ? ' full' : ''}${U.notch ? ' notch-adaptive' : ''}${U.intro ? ' intro' : ''}">
      <div class="ps-stats" data-ss-stats style="opacity:${s.statsOpacity / 100}">${MF.sessionStats()}</div>
      <div class="ps-zones">${[1, 2, 3].map((z) => `<span class="ps-zone" data-zone="${z}"></span>`).join('')}</div>
      <div class="ps-desk${U.rmode ? ' rmode' : ''} display-${U.displayMode || 'fit'}">
        <img src="${MF.IMG.landscape}" alt="远程画面媒体占位，非真实串流" draggable="false">
        ${MF.sessionMediaLabel()}
        ${s.stream.waiting || s.stream.retired ? `<div class="ss-stream-state"><b>${s.stream.retired ? '当前媒体流已停止' : '等待首帧'}</b><span>占位示例，不是已收到的远程画面</span></div>` : ''}
        <div class="ps-taskbar"><i></i><i></i><i></i><i></i><i></i><span>${MF.clock()}</span></div>
        ${pointer && MF.canControlSession() ? CURSOR : ''}
        ${
          mouse
            ? `<div class="ps-mouse">
            <button class="ps-mbtn" data-act="ps-mouse" data-b="${U.rmode ? '右键单击' : '左键单击'}" aria-label="鼠标左键">${MF.mouseGlyph('l')}</button>
            <button class="ps-mbtn" data-act="ps-mouse" data-b="右键单击" aria-label="鼠标右键">${MF.mouseGlyph('r')}</button>
            <span class="ps-wheel"><button data-act="ps-mouse" data-b="滚轮向上" aria-label="向上滚动">${ic('chev-u', 16, 2.4)}</button><i></i><button data-act="ps-mouse" data-b="滚轮向下" aria-label="向下滚动">${ic('chev-d', 16, 2.4)}</button></span>
          </div>`
            : ''
        }
        ${km && !U.watch ? MF.km.layer() : ''}
        ${U.watch ? '<span class="ps-badge">仅观看 · 不会操作对方</span>' : ''}
        ${U.rmode ? '<span class="ps-badge rmode">右键模式 · 松手恢复</span>' : ''}
        ${U.echo ? `<div class="ps-echo">${esc(U.echo)}</div>` : ''}
      </div>
    </div>`;
  }

  function rail() {
    const item = (key, icon, label, on) =>
      `<button class="ps-rail-item${on ? ' on' : ''}" data-act="ps-rail" data-key="${key}"${key !== 'ops' ? disabled() : ''}>${ic(icon, 24, 1.7)}<span>${label}</span></button>`;
    return `<nav class="ps-rail">${item('ops', 'sliders', '操作', U.panel)}${item('kb', 'keyboard', '键盘', !!U.kb)}${item('desk', 'desk', '显示桌面')}${item('tasks', 'grid', '展示所有窗口')}</nav>`;
  }

  /* —— 「操作」面板 —— */
  const PAGES = {
    main(s) {
      const tile = (act, icon, label, on, extra = '') => `<button class="ps-tile${on ? ' on' : ''}" data-act="${act}"${extra}>${ic(icon, 24, 1.8)}<span>${label}</span></button>`;
      const cls = s.path.src ? MF.SOURCES[s.path.src].cls : 'c-server';
      return [
        '',
        `<div class="ps-tiles">
          ${tile('ps-exit', 'exit', '退出远控')}
          ${tile('ps-rotate', 'rotate', '旋转屏幕', false, ' disabled title="当前不可用"')}
          ${tile('ps-toggle', 'volume', '声音', U.sound, ' data-key="sound"')}
          ${tile('ps-toggle', 'eye', '仅观看', U.watch, ` data-key="watch"${s.active ? '' : ' disabled'}`)}
          ${U.micBar ? tile('ps-toggle', 'mic', '麦克风', false, ' data-key="mic" disabled') : ''}
          ${U.pipBar ? tile('ps-min', 'pip', '小窗模式') : ''}
          ${tile('ps-toggle', 'expand', '全屏窗口', U.full, ' data-key="full"')}
        </div>
        <button class="ps-line" data-act="ps-page" data-page="line">
          <span class="sq ${cls}">${ic(MF.SOURCES.server.icon, 15, 2.2)}</span>
          <span class="ps-rt">${esc(s.path.name)}<small>${esc(s.path.label)} · 等待实际路径</small></span>
          ${latOf(s)}${chev}
        </button>
        <div class="ps-sec">操作</div>
        <div class="ps-card">${MF.km.panelRows()}</div>
        <div class="ps-card">
          ${seg('touch', [['touch', '屏幕触控'], ['pointer', '鼠标指针']], U.touch)}
          ${
            U.touch === 'pointer'
              ? toggleRow('', '显示鼠标按键', 'showMouse')
              : toggleRow('', '虚拟鼠标', 'vmouse')
          }
        </div>
        <div class="ps-card">${navRow('monitor', '显示', 'display')}${navRow('plug', '外设', 'periph')}${navRow('apps', '更多', 'more')}</div>
        <div class="ps-card">${navRow('win', '系统快捷操作', 'sys')}</div>`,
      ];
    },

    // 会话中仅保存下一次连接线路，不改当前媒体路径。
    line(s) {
      const ls = MF.sessionLines();
      const rows = ls.map((l) => `<button class="ps-opt${s.lineId === l.id ? ' sel' : ''}" data-act="ss-line" data-id="${esc(l.id)}"${!l.ok || l.offline ? ' disabled' : ''}>
        <span class="sq ${MF.SOURCES[l.src].cls}">${ic(MF.SOURCES[l.src].icon, 15, 2.2)}</span>
        <span class="ps-rt">${esc(l.name)}<small>${[s.lineId === l.id ? '当前在用' : '', s.nextLineId === l.id ? (l.ok && !l.offline ? '下次已选' : '下次候选已失效') : '', l.offline ? '不可达' : '线路延迟仅为探测示例'].filter(Boolean).join(' · ')}</small></span><span class="ps-ck">${ic('check', 18, 2.4)}</span></button>`).join('');
      return ['线路', `<div class="ps-hint" style="padding-top:0">现在经 ${esc(s.path.name)} 连接；选线仅用于下次连接。当前媒体路径保持不变。</div><div class="ps-card">${rows || '<div class="ps-hint">暂无可选线路</div>'}</div>`];
    },
    display(s) {
      return ['显示', `<div class="ps-card">${MF.sessionOpacityHtml()}</div>${MF.stream.controls(s)}
        <div class="ps-sec">多显示屏</div><div class="ps-card">
          <div class="ps-row"><span class="ps-radio"></span><span class="ps-rt">显示屏 1 · 主屏<small>1920 × 1080 · 示例能力声明</small></span><em>当前</em></div>
          <div class="ps-row dis"><span class="ps-rt">分辨率</span><em>${s.stream.received ? `${s.stream.received}（示例）` : '被控端 1920 × 1080，等待画面'}</em></div>
          <div class="ps-row dis"><span class="ps-rt">系统缩放</span><em>读取中</em></div>
          <button class="ps-row" data-act="ps-display-mode"><span class="ps-rt">画面缩放</span><em>${{fit:'自适应',fill:'填满画面',actual:'实际大小 1:1'}[U.displayMode || 'fit']}</em>${chev}</button>
        </div><div class="ps-hint">显示屏列表与超级屏需由当前流提供；本例没有第二块显示屏能力，不假造可切换列表。</div>
        <div class="ps-card">${toggleRow('pip', '自适应防遮挡', 'notch', '开启后画面避开摄像头挖孔等遮挡区域（布局示例）')}</div>`];
    },
    periph() {
      return ['外设', `<div class="ps-card">
        <div class="ps-row dis">${lead('gamepad')}<span class="ps-rt">手柄</span><em>状态未提供</em></div>
        <button class="ps-row" data-act="ps-open-keyboard"${disabled()}>${lead('keyboard')}<span class="ps-rt">键盘<small>${U.watch ? '当前仅观看' : '打开屏幕键盘'}</small></span><em>正在读取设备</em>${chev}</button>
        <div class="ps-row dis">${lead('mouse')}<span class="ps-rt">鼠标</span><em>状态未提供</em></div></div>
        <div class="ps-card">${toggleRow('mic', '麦克风', 'mic', '当前会话不支持麦克风', false)}${toggleRow('', '在「操作」顶部快捷栏显示', 'micBar', '当前会话不支持麦克风', false)}</div>`];
    },
    more(s) {
      const why = s.path.src === 'official' ? '官方线路不提供中转，换到自有服务器线路才行' : s.path.src === 'ts' ? 'Tailscale 的中转由网络状态决定，当前会话无法手动切换' : '当前不支持会话内改走中转，请在下次连接前选择线路';
      return ['更多', `<div class="ps-card">${navRow('globe', '网络状态', 'line', 'RTT 待测速')}</div>
        <div class="ps-card"><div class="ps-row dis">${lead('swap')}<span class="ps-rt">改走中转<small>${why}</small></span><button class="switch${s.relay ? ' on' : ''}" disabled aria-label="改走中转：当前不可用"></button></div></div>
        <div class="ps-card">${navRow('pip', '小窗模式', 'pipset')}${navRow('hide', '自动隐藏工具栏', 'hidebar', HIDE[U.hideBar])}<div class="ps-row dis">${lead('sliders')}<span class="ps-rt">高级选项</span><em>暂未开放</em></div>${actRow('ps-guide', 'hand', '操控指南')}</div>`];
    },
    pipset() {
      return ['小窗模式', `<div class="ps-card"><button class="ps-row" data-act="ps-min">${lead('pip')}<span class="ps-rt">进入小窗模式</span></button>
        ${toggleRow('desk', '后台运行自动进入小窗', 'autoPip', '当前平台不可用', false)}
        ${toggleRow('', '在「操作」顶部快捷栏显示', 'pipBar', '开启后可以在顶部快捷栏一键进入小窗')}</div>`];
    },
    hidebar() {
      return [
        '自动隐藏工具栏',
        `<div class="ps-choices">${Object.entries(HIDE)
          .map(([k, t]) => `<button class="ps-choice${U.hideBar === k ? ' on' : ''}" data-act="ps-hide" data-key="${k}"><span>${t}</span>${ic('check', 20, 2.6)}</button>`)
          .join('')}</div>
        <div class="ps-hint">隐藏后右上角只留一个小圆钮，点一下展开「操作」。</div>`,
      ];
    },

    kmset: () => MF.km.settingsPage(),

    sys() {
      const row = (key, icon, label) => `<button class="ps-row" data-act="ps-sys" data-key="${key}"${disabled()}>${lead(icon)}<span class="ps-rt">${label}</span></button>`;
      return [
        '系统快捷操作',
        `<div class="ps-card">${row('lock', 'lock', '锁定桌面')}${row('restart', 'restart', '重启电脑')}${row('shutdown', 'power', '关机')}</div>
        <div class="ps-card">${row('taskmgr', 'chart', '任务管理器')}</div>`,
      ];
    },
  };

  function panel(s) {
    const [title, body] = PAGES[U.page](s);
    const back = U.page === 'line' ? U.lineFrom : ['pipset', 'hidebar'].includes(U.page) ? 'more' : 'main';
    const head = U.page === 'main' ? '' : `<div class="ps-phead"><button class="ps-back" data-act="ps-page" data-page="${back}" aria-label="返回">${ic('chev-l', 22, 2)}</button><b>${title}</b></div>`;
    return `<aside class="ps-panel${U.enter === 'panel' ? ' enter' : ''}">${head}<div class="ps-pbody" data-page="${U.page}">${body}</div></aside>`;
  }

  /* —— 键盘面板 —— */
  const KB = {
    ime() {
      if (S.device === 'phone') return `<div class="ps-native-ime"><span>${ic('keyboard', 28, 1.6)}</span><b>系统输入法区域</b><p>真实 Android 使用系统输入法直连远端；原型不绘制假输入法，也不发送文本。</p><label>本地输入预览<input type="text" data-ime-draft value="${esc(U.imeDraft)}" placeholder="点击可使用本机输入法，仅保留在此示例"${disabled()}></label><small>这里输入的内容不会发送到设备。</small></div>`;
      const chars = U.numbers ? '1234567890' : U.symbols ? '!@#$%^&*()' : 'qwertyuiop';
      const key = (c, hint) => `<button class="ime-k" data-act="ps-type" data-k="${esc(c)}"${disabled()}>${hint ? `<sup>${esc(hint)}</sup>` : ''}${esc(U.shifted ? c.toUpperCase() : c)}</button>`;
      const fn = (k, label, cls = 'fn') => `<button class="ime-k ${cls}" data-act="ps-type" data-k="${k}"${disabled()}>${label}</button>`;
      return `<div class="ime"><div class="ime-bar ss-ime-draft"><input type="text" data-ime-draft value="${esc(U.imeDraft)}" placeholder="点此用系统输入法输入，完成后点发送"${disabled()}><button data-act="ps-ime-send" data-ime-send${!MF.canControlSession() || !U.imeDraft ? ' disabled' : ''}>发送</button><small>原型 · 不发送真实输入</small></div>
        <div class="ime-row">${[...chars].map((c, i) => key(c, '1234567890'[i])).join('')}</div>
        <div class="ime-row in">${IME[1].map(([c, h]) => key(c, h)).join('')}</div>
        <div class="ime-row">${fn('Shift', '⇧')}${IME[2].map(([c, h]) => key(c, h)).join('')}${fn('Backspace', ic('backspace', 18, 1.7))}</div>
        <div class="ime-row">${fn('符号', '符')}${fn('数字', '123')}${key('，')}${fn('空格', '空格', 'space')}${key('。')}${fn('中/英', '中/英')}${fn('回车', '回车', 'fn go')}</div></div>`;
    },
    keys() {
      return `<div class="sc-grid">
        <button class="sc-tile edit" disabled title="快捷键编辑暂未开放">${ic('pencil', 18, 1.8)}<span>编辑</span></button>
        ${SHORTCUTS.map(([k, t]) => `<button class="sc-tile" data-act="ps-sc" data-k="${k}"${disabled()}><b>${k}</b><span>${t}</span></button>`).join('')}
      </div>`;
    },
    pc() {
      const rows = PC[U.kbPage]
        .map(
          (r) =>
            `<div class="pc-row">${r
              .map(([label, key, w]) => (label ? `<button class="pc-k" style="flex:${w}" data-act="ps-key" data-k="${esc(key)}"${disabled()}>${esc(label)}</button>` : `<span class="pc-k gap" style="flex:${w}"></span>`))
              .join('')}</div>`,
        )
        .join('');
      const mods = MODS.map((m) => `<button class="pc-k mod${U.mods.includes(m) ? ' on' : ''}" data-act="ps-mod" data-k="${m}" aria-label="${m}"${disabled()}>${m === 'Win' ? ic('win', 17) : m}</button>`).join('');
      return `<div class="pc">
        <div class="pc-row"><button class="pc-combo${U.combo ? ' on' : ''}" data-act="ps-combo"${disabled()}><i>${U.combo ? ic('check', 13, 3) : ''}</i>组合键模式</button>${mods}</div>
        ${rows}
        <div class="pc-dots">${[0, 1].map((i) => `<button class="${U.kbPage === i ? 'on' : ''}" data-act="ps-kpage" data-i="${i}" aria-label="第 ${i + 1} 页"></button>`).join('')}</div>
      </div>`;
    },
  };

  function keyboard() {
    const tabs = [
      ['ime', '输入法'],
      ['keys', '快捷键'],
      ['pc', '电脑键盘'],
    ]
      .map(([k, t]) => `<button class="ps-kb-tab${U.kb === k ? ' on' : ''}" data-act="ps-kbtab" data-tab="${k}">${t}</button>`)
      .join('');
    return `<div class="ps-kb${U.enter === 'kb' ? ' enter' : ''}">
      <div class="ps-kb-head">${tabs}<button class="ps-kb-x" data-act="ps-kbclose" aria-label="收起键盘">${ic('close', 14, 2.8)}</button></div>
      <div class="ps-kb-body" data-tab="${U.kb}">${KB[U.kb]()}</div>
    </div>`;
  }

  MF.ps.keyboard = keyboard;

  function showKeyboardPage(page) {
    if (page < 0 || page >= PC.length || page === U.kbPage) return;
    U.kbPage = page;
    render();
  }

  // 只在电脑键盘的按键区翻页，轻触仍交给原有按键处理。
  function bindKeyboardSwipe(body) {
    let start = null;
    let dragged = false;
    body.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      start = { id: event.pointerId, x: event.clientX, y: event.clientY };
      dragged = false;
      event.target.setPointerCapture(event.pointerId);
    });
    body.addEventListener('pointermove', (event) => {
      if (event.pointerId !== start?.id) return;
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) dragged = true;
    });
    body.addEventListener('pointerup', (event) => {
      if (event.pointerId !== start?.id) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      start = null;
      if (Math.abs(dx) < 32 || Math.abs(dx) <= Math.abs(dy)) return;
      dragged = true;
      showKeyboardPage(U.kbPage + (dx < 0 ? 1 : -1));
    });
    body.addEventListener('lostpointercapture', (event) => {
      if (event.pointerId === start?.id) start = null;
    });
    // 到达首尾页时键盘不会重绘，也要拦住拖动结束后合成的点击。
    body.addEventListener('click', (event) => {
      if (dragged && event.detail) event.stopPropagation();
    });
  }

  /* —— 操控指南：三步提示 —— */
  function guide() {
    const n = U.guide;
    const step = (title, inner) => `<div class="gd-step gd-${n}">${title ? `<div class="gd-title">${title}</div>` : ''}${inner}</div>`;
    let body;
    if (n === 1) {
      const card = (cls, label, desc, inner) => `<div class="gd-card"><div class="gd-pad ${cls}">${inner}</div><b>${label}</b><span>${desc}</span></div>`;
      body = step(
        '指针模式下的手势',
        `<div class="gd-cards">
          ${card('drag', '按下拖动', '按住屏幕拖，相当于按住左键拖拽', '<i class="gd-trail"></i><i class="gd-dot"></i>')}
          ${card('pinch', '双指放大', '两指张开放大画面，捏合缩小', '<i class="gd-win"></i><i class="gd-dot a"></i><i class="gd-dot b"></i>')}
          ${card('scroll', '双指滚动', '两指上下滑，相当于滚动滚轮', '<i class="gd-list"><i></i><i></i><i></i><i></i><i></i></i><i class="gd-dot a"></i><i class="gd-dot b"></i>')}
        </div>`,
      );
    } else if (n === 2) {
      const zone = (z, title, desc) => `<div class="gd-zone z${z}"><span class="gd-pin"></span><div><b>${title}</b><span>${desc}</span></div></div>`;
      body = step('', `<div class="gd-zones">${zone(1, '右键模式', '按住这里时，单击变成右键')}${zone(2, '快捷操作键 2', '敬请期待')}${zone(3, '快捷操作键 3', '敬请期待')}</div>`);
    } else {
      body = step('', `<div class="gd-spot"><i></i></div><div class="gd-callout"><b>在「操作」里开启按键映射</b><span>为游戏和常用软件准备的键位方案，手机上也能像键盘鼠标一样操作</span></div>`);
    }
    return `<div class="ps-guide g${n}">${body}
      <div class="gd-btns">
        ${n > 1 ? `<button class="gd-back" data-act="ps-guide-go" data-n="${n - 1}" aria-label="上一步">${ic('chev-l', 22, 2.2)}</button>` : ''}
        <button class="gd-next" data-act="ps-guide-go" data-n="${n < 3 ? n + 1 : 0}">${n < 3 ? '下一步' : '知道了'}<small>${n}/3</small></button>
      </div>
    </div>`;
  }

  // 小窗：回到应用后悬浮在右上角
  const pip = (s) => `<button class="ps-pip" data-act="ss-restore" aria-label="回到远控">
      <img src="${MF.IMG.landscape}" alt="小窗媒体占位示例" draggable="false"><span class="ps-pip-example">小窗示例 · 不发送输入</span>
      <span class="ps-pip-bar"><i></i>${esc(s.name)}<span class="num" data-ss-time>${MF.fmtDur(Date.now() - s.start)}</span></span>
    </button>`;

  // 面板页的层级：往深处走从右推入，返回从左滑回
  const depth = (p) => (p === 'main' ? 0 : p === 'line' ? (U.lineFrom === 'main' ? 1 : 2) : ['pipset', 'hidebar'].includes(p) ? 2 : 1);
  let shownKb = '';

  MF.ps.render = function () {
    const slot = document.getElementById('session-slot');
    const host = document.getElementById('psess');
    const s = S.session;
    if (slot) slot.innerHTML = s && s.min ? pip(s) : '';
    if (!host || !s || s.min) return;
    const body = host.querySelector('.ps-pbody');
    const keep = body && shownPage === U.page ? body.scrollTop : 0;
    const nav = U.panel && shownPage && shownPage !== U.page ? (depth(U.page) > depth(shownPage) ? 'push' : 'back') : '';
    const kbNow = U.kb ? U.kb + U.kbPage : '';
    const swap = U.kb && shownKb && shownKb !== kbNow;
    const over = !s.watch ? MF.km.over() : '';
    let side = '';
    const fab = !U.full && !U.kb && !over && barHidden() && !U.panel && !U.guide;
    if (U.full) side = `<button class="ps-handle" data-act="ps-toggle" data-key="full" aria-label="显示工具条">${ic('chev-l', 18, 2.4)}</button>`;
    else if (fab) side = `<button class="ps-fab${fabShown ? '' : ' intro'}" data-act="ps-rail" data-key="ops" aria-label="操作">${ic('sliders', 22, 1.8)}</button>`;
    else if (!U.kb && !over) side = rail();
    fabShown = fab;
    host.innerHTML =
      stage(s) + side + (U.panel ? `<div class="ps-scrim" data-act="ps-close"></div>${panel(s)}` : '') + (U.kb ? keyboard() : '') + over + (U.guide ? guide() : '');
    const nb = host.querySelector('.ps-pbody');
    if (nb) {
      nb.scrollTop = keep;
      if (nav) nb.classList.add(nav);
    }
    if (U.kb) {
      const keyboardBody = host.querySelector('.ps-kb-body');
      if (U.kb === 'pc') bindKeyboardSwipe(keyboardBody);
      if (swap) {
        const paging = U.kb === 'pc' && shownKb.startsWith('pc');
        keyboardBody.classList.add(paging ? (U.kbPage ? 'page-next' : 'page-prev') : 'swap');
      }
    }
    shownPage = U.panel ? U.page : '';
    shownKb = kbNow;
    U.enter = '';
    U.intro = false;
  };

  /* —— 动作 —— */
  const render = () => S.device === 'phone' ? MF.ps.render() : MF.renderSession();
  let echoTimer = 0;
  function echo(text) {
    U.echo = '原型输入示例 · ' + text;
    clearTimeout(echoTimer);
    echoTimer = setTimeout(() => {
      U.echo = '';
      const el = document.querySelector('.ps-echo');
      if (el) el.remove();
    }, 1500);
  }
  MF.ps.echo = echo;
  const send = (text) => {
    if (!MF.canControlSession()) return MF.toast('当前仅观看、未就绪或正在切换媒体流，输入不可用');
    echo(text);
    render();
  };

  function openKeyboard() {
    if (!MF.canControlSession()) return;
    U.kb = U.kbTab; U.mods = []; U.panel = false; U.enter = 'kb';
    if (S.device === 'desktop') S.session.keyboard = true;
    render();
  }
  MF.ps.openKeyboard = openKeyboard;
  A['ps-open-keyboard'] = openKeyboard;
  A['ps-rail'] = (el) => {
    const k = el.dataset.key;
    if (k === 'ops') { U.panel = !U.panel; U.page = 'main'; U.enter = 'panel'; U.kb = null; }
    else if (k === 'kb') return openKeyboard();
    else return send(k === 'desk' ? 'Win + D（显示桌面）' : 'Win + Tab（切换窗口）');
    render();
  };
  A['ps-close'] = () => { U.panel = false; render(); };
  A['ps-page'] = (el) => {
    const p = el.dataset.page; if (!PAGES[p]) return;
    if (p === 'line' && U.page !== 'line') U.lineFrom = U.page;
    U.page = p; render();
  };
  A['ps-toggle'] = (el) => {
    const k = el.dataset.key;
    if (['mic', 'micBar', 'autoPip', 'tablet'].includes(k)) return;
    if (k === 'watch') return A['ss-watch']();
    U[k] = !U[k];
    if (k === 'full') { S.session.full = U.full; if (U.full) { U.panel = false; U.kb = null; U.mods = []; } }
    if (k === 'sound') S.session.volume = U.sound ? 100 : 0;
    render();
    if (k === 'sound') MF.toast(U.sound ? '声音已开启（原型状态，不播放音频）' : '声音已静音（原型状态）');
  };
  A['ps-display-mode'] = () => { const modes = ['fit', 'fill', 'actual']; U.displayMode = modes[(modes.indexOf(U.displayMode || 'fit') + 1) % modes.length]; render(); };
  A['ps-seg'] = (el) => { if (el.dataset.key === 'touch') { U.touch = el.dataset.val; render(); } };
  A['ps-hide'] = (el) => { U.hideBar = el.dataset.key; render(); };
  A['ps-exit'] = () => MF.confirm('退出远控？', `将结束与 ${S.session.name} 的远控示例`, '退出', () => MF.endSession());
  A['ps-min'] = () => {
    const s = S.session; s.min = true; s.pip = true; U.panel = false; U.kb = null; U.mods = []; U.full = false; s.full = false;
    if (s.deviceId && MF.visibleDevices().some((d) => d.id === s.deviceId)) { S.tab = 'devices'; S.detail = s.deviceId; }
    MF.renderShell(); MF.toast('已切到小窗示例；小窗期间不发送输入');
  };
  A['ps-guide'] = () => { MF.guide.done('remote'); U.panel = false; U.guide = 1; render(); };
  A['ps-guide-go'] = (el) => { U.guide = +el.dataset.n; render(); };
  A['ps-mouse'] = (el) => send(el.dataset.b);
  A['ps-kbtab'] = (el) => { U.kb = U.kbTab = el.dataset.tab; U.mods = []; render(); };
  A['ps-kbclose'] = () => { U.kb = null; U.mods = []; if (S.session) S.session.keyboard = false; render(); };
  A['ps-type'] = (el) => {
    if (!MF.canControlSession()) return;
    const k = el.dataset.k;
    if (k === 'Shift') U.shifted = !U.shifted;
    else if (k === '符号') { U.symbols = !U.symbols; U.numbers = false; }
    else if (k === '数字') { U.numbers = !U.numbers; U.symbols = false; }
    else return send(k === '中/英' ? 'Ctrl + Space' : '输入 ' + (U.shifted ? k.toUpperCase() : k));
    render();
  };
  A['ps-ime-send'] = () => {
    if (!MF.canControlSession() || !U.imeDraft) return;
    MF.toast('原型未接入文本发送：没有远端回执，草稿已保留');
  };
  A['ps-sc'] = (el) => send(el.dataset.k.replace(/\+/g, ' + '));
  A['ps-mod'] = (el) => {
    if (!MF.canControlSession()) return;
    const m = el.dataset.k;
    U.mods = U.mods.includes(m) ? U.mods.filter((x) => x !== m) : MODS.filter((x) => x === m || U.mods.includes(x)); render();
  };
  A['ps-key'] = (el) => {
    if (!MF.canControlSession()) return;
    echo([...U.mods, el.dataset.k].join(' + ')); if (!U.combo) U.mods = []; render();
  };
  A['ps-combo'] = () => { if (!MF.canControlSession()) return; U.combo = !U.combo; if (!U.combo) U.mods = []; render(); };
  A['ps-kpage'] = (el) => showKeyboardPage(+el.dataset.i);
  A['ps-sys'] = (el) => {
    if (!MF.canControlSession()) return;
    const k = el.dataset.key;
    if (k === 'lock') return send('Win + L');
    if (k === 'taskmgr') return send('Ctrl + Shift + Esc');
    const what = k === 'restart' ? '重启' : '关机';
    MF.confirm(`${what} ${S.session.name}？`, '原型仅预览操作流程，不会操作真实设备。真实软件由宿主回执决定结果。', '模拟请求', () => MF.toast(`已预览${what}请求；原型没有真实电源控制回执`));
  };
  document.addEventListener('pointerdown', (event) => {
    const z = event.target.closest?.('.ps-zone');
    if (!z || !MF.canControlSession() || U.panel || U.kb || U.guide || MF.km.on()) return;
    if (z.dataset.zone !== '1') return MF.toast('快捷操作键暂未开放');
    U.rmode = true; render();
  });
  function releaseRightMode() { if (U.rmode) { U.rmode = false; render(); } }
  document.addEventListener('pointerup', releaseRightMode);
  document.addEventListener('pointercancel', releaseRightMode);
  document.addEventListener('input', (event) => {
    if (!event.target.matches?.('[data-ime-draft]')) return;
    U.imeDraft = event.target.value;
    const sendButton = document.querySelector('[data-ime-send]');
    if (sendButton) sendButton.disabled = !MF.canControlSession() || !U.imeDraft;
  });
})(window.MF);
