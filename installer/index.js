const AI_IMAGES = {
  gpt: '../assets/characters/gpt.png',
  claude: '../assets/characters/claude.png',
  deepseek: '../assets/characters/deepseek.png',
  glm: '../assets/characters/glm.png',
  qwen: '../assets/characters/qwen.png'
};

const AI_CREDITS = {
  gpt: { tag: 'GPT', text: '主导软件整体架构、核心远程传输协议与绝大部分代码实现。', role: 'Lead Architect' },
  claude: { tag: 'Claude', text: '小克！你最好了！贵是我的错不是你的', role: 'UX & Review' },
  deepseek: { tag: 'DeepSeek', text: '本项目的内阁，子代理大王', role: 'Systems & Perf' },
  glm: { tag: 'GLM', text: '毒鸡蛋之王，大厂云端备份最强', role: 'Engineering' },
  qwen: { tag: 'Qwen', text: '千问大小姐帮我！阿里巴巴是个内行', role: 'UI & Tooling' }
};

const DRIVE_FOLDERS = {
  'C:': ['Program Files', 'Program Files (x86)', 'Users/Administrator/AppData/Local'],
  'D:': ['Software', 'Apps', 'Tools'],
  'E:': ['Apps', 'Workspace', 'RemoteTools']
};

const state = {
  mode: 'install', // 安装、升级或维护
  maintAction: 'repair', // 修复或卸载
  step: 0,
  scope: 'all',
  path: 'C:/Program Files/ChenXi Remote',
  diskFree: '124.6 GB',
  running: false,
  timer: null,
  pickerDrive: 'C:',
  pickerFolder: 'Program Files'
};

const appWindow = document.getElementById('appWindow');
const desktopDock = document.getElementById('desktopDock');
const views = {
  0: document.getElementById('view-0'),
  1: document.getElementById('view-1'),
  2: document.getElementById('view-2'),
  3: document.getElementById('view-3'),
  maint: document.getElementById('view-maint'),
  upgrade: document.getElementById('view-upgrade')
};
const stepItems = [...document.querySelectorAll('#stepList .step-item')];
const backBtn = document.getElementById('backBtn');
const cancelInstallBtn = document.getElementById('cancelInstallBtn');
const customBtn = document.getElementById('customBtn');
const primaryBtn = document.getElementById('primaryBtn');
const agreeCheck = document.getElementById('agreeCheck');
const modeTabs = [...document.querySelectorAll('#modeTabs .mode-tab')];

let toastTimer;
function showToast(msg){
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

function showView(key){
  Object.entries(views).forEach(([k, v]) => v.classList.toggle('show', k === String(key)));
}

function goStep(n){
  state.step = n;
  showView(n);

  stepItems.forEach((el, i) => {
    el.classList.toggle('active', i === n);
    el.classList.toggle('done', i < n);
    el.disabled = state.running || (i > 1 && i !== n);
    const badge = el.querySelector('.step-badge');
    badge.textContent = i < n ? '✓' : `${i + 1}/4`;
  });

  backBtn.hidden = (n !== 1);
  cancelInstallBtn.hidden = (n !== 2);
  customBtn.hidden = (n !== 0);
  primaryBtn.hidden = (n === 2);
  primaryBtn.classList.remove('danger');
  primaryBtn.classList.add('primary');

  if(n === 0){
    primaryBtn.disabled = !agreeCheck.checked;
    customBtn.disabled = !agreeCheck.checked;
    primaryBtn.textContent = '一键安装';
  }else if(n === 1){
    primaryBtn.disabled = false;
    primaryBtn.textContent = '开始安装';
  }else if(n === 3){
    primaryBtn.disabled = false;
    if(state.mode === 'maint' && state.maintAction === 'uninstall'){
      primaryBtn.textContent = '完成并退出';
    }else{
      primaryBtn.textContent = '立即启动 辰夕易达';
    }
    document.getElementById('donePath').textContent = state.path;
    document.getElementById('doneShortcut').textContent =
      document.getElementById('optShortcut').checked ? '已创建桌面与开始菜单入口' : '仅创建开始菜单入口';
  }
}

function setActiveModeTab(mode){
  modeTabs.forEach(t => t.classList.toggle('active', t.dataset.mode === mode));
}

function enterMaintMode(){
  state.mode = 'maint';
  setActiveModeTab('maint');
  document.getElementById('maintPath').textContent = state.path;
  showView('maint');
  stepItems.forEach((el, i) => {
    el.classList.toggle('active', i === 0);
    el.classList.remove('done');
    el.disabled = true;
    el.querySelector('.step-badge').textContent = i === 0 ? '维护' : `${i + 1}/4`;
  });
  stepItems[0].querySelector('span').textContent = '维护选项';
  backBtn.hidden = true;
  cancelInstallBtn.hidden = true;
  customBtn.hidden = true;
  primaryBtn.hidden = false;
  primaryBtn.disabled = false;
  updateMaintButton();
}

function enterUpgradeMode(){
  state.mode = 'upgrade';
  setActiveModeTab('upgrade');
  document.getElementById('upgradePath').textContent = state.path;
  showView('upgrade');
  stepItems.forEach((el, i) => {
    el.classList.toggle('active', i === 0);
    el.classList.remove('done');
    el.disabled = true;
    el.querySelector('.step-badge').textContent = i === 0 ? '更新' : `${i + 1}/4`;
  });
  stepItems[0].querySelector('span').textContent = '检测到更新';
  document.getElementById('navInstallLabel').textContent = '正在更新';
  document.getElementById('navDoneLabel').textContent = '更新完成';
  backBtn.hidden = true;
  cancelInstallBtn.hidden = true;
  customBtn.hidden = true;
  primaryBtn.hidden = false;
  primaryBtn.disabled = false;
  primaryBtn.classList.remove('danger');
  primaryBtn.classList.add('primary');
  primaryBtn.textContent = '立即更新';
}

function exitMaintMode(){
  state.mode = 'install';
  setActiveModeTab('install');
  stepItems[0].querySelector('span').textContent = '欢迎与许可';
  document.getElementById('navInstallLabel').textContent = '正在安装';
  document.getElementById('navDoneLabel').textContent = '安装完成';
  goStep(0);
}

function updateMaintButton(){
  const isUninstall = state.maintAction === 'uninstall';
  document.getElementById('keepDataRow').classList.toggle('show', isUninstall);
  primaryBtn.textContent = isUninstall ? '立即卸载' : '开始修复';
  primaryBtn.classList.toggle('danger', isUninstall);
  primaryBtn.classList.toggle('primary', !isUninstall);
}

modeTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    if(state.running){
      showToast('当前正在执行操作，请等待完成或取消');
      return;
    }
    const m = tab.dataset.mode;
    if(m === 'install') exitMaintMode();
    else if(m === 'upgrade') enterUpgradeMode();
    else if(m === 'maint') enterMaintMode();
  });
});

// 左侧步骤栏可点击（在欢迎与配置页之间自由切换）
stepItems.forEach((el, i) => {
  el.addEventListener('click', () => {
    if(el.disabled || state.mode === 'maint') return;
    if(i === 0 || i === 1) goStep(i);
  });
});

// 维护模式卡片切换
document.querySelectorAll('#maintGrid .maint-card').forEach(card => {
  card.addEventListener('click', () => {
    document.querySelectorAll('#maintGrid .maint-card').forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
    state.maintAction = card.dataset.action;
    updateMaintButton();
  });
});

// AI 立绘悬停/点击致谢
const castMembers = [...document.querySelectorAll('#castStage .cast-member')];
function selectAI(key){
  castMembers.forEach(m => m.classList.toggle('selected', m.dataset.ai === key));
  const info = AI_CREDITS[key];
  document.getElementById('creditTag').textContent = info.tag;
  document.getElementById('creditText').textContent = info.text;
  document.getElementById('creditRole').textContent = info.role;
}
castMembers.forEach(m => {
  m.addEventListener('mouseenter', () => selectAI(m.dataset.ai));
  m.addEventListener('click', () => selectAI(m.dataset.ai));
});

// 协议勾选与弹窗
agreeCheck.addEventListener('change', () => {
  if(state.mode === 'install' && state.step === 0){
    primaryBtn.disabled = !agreeCheck.checked;
    customBtn.disabled = !agreeCheck.checked;
  }
});
document.getElementById('openLicenseBtn').addEventListener('click', () => {
  document.getElementById('licenseModal').classList.add('show');
});
document.getElementById('closeLicenseBtn').addEventListener('click', () => {
  document.getElementById('licenseModal').classList.remove('show');
});

// 安装范围切换
document.querySelectorAll('#scopeGrid .scope-card').forEach(card => {
  card.addEventListener('click', () => {
    document.querySelectorAll('#scopeGrid .scope-card').forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
    state.scope = card.dataset.scope;
    state.path = state.scope === 'all'
      ? 'C:/Program Files/ChenXi Remote'
      : 'C:/Users/Administrator/AppData/Local/ChenXi Remote';
    document.getElementById('pathInput').value = state.path;
  });
});

// 高保真目录选择弹窗
function renderFolderPicker(){
  const list = document.getElementById('folderList');
  const folders = DRIVE_FOLDERS[state.pickerDrive];
  if(!folders.includes(state.pickerFolder)) state.pickerFolder = folders[0];
  list.innerHTML = folders.map(f => `
    <div class="folder-item ${f === state.pickerFolder ? 'selected' : ''}" data-folder="${f}">
      <span>📁 ${state.pickerDrive}/${f}</span>
      <span>${f === state.pickerFolder ? '已选中' : ''}</span>
    </div>
  `).join('');
  document.getElementById('folderPreview').textContent = `${state.pickerDrive}/${state.pickerFolder}/ChenXi Remote`;

  list.querySelectorAll('.folder-item').forEach(item => {
    item.addEventListener('click', () => {
      state.pickerFolder = item.dataset.folder;
      renderFolderPicker();
    });
  });
}

document.getElementById('browseBtn').addEventListener('click', () => {
  renderFolderPicker();
  document.getElementById('folderModal').classList.add('show');
});
document.querySelectorAll('#driveTabs .drive-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('#driveTabs .drive-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    state.pickerDrive = tab.dataset.drive;
    state.diskFree = tab.dataset.free;
    renderFolderPicker();
  });
});
document.getElementById('cancelFolderBtn').addEventListener('click', () => {
  document.getElementById('folderModal').classList.remove('show');
});
document.getElementById('confirmFolderBtn').addEventListener('click', () => {
  state.path = `${state.pickerDrive}/${state.pickerFolder}/ChenXi Remote`;
  document.getElementById('pathInput').value = state.path;
  document.getElementById('diskFree').textContent = `可用空间：${state.diskFree}`;
  document.getElementById('folderModal').classList.remove('show');
  showToast('已更新安装目录');
});

// 日志折叠开关
document.getElementById('toggleLogBtn').addEventListener('click', e => {
  const box = document.getElementById('logBox');
  const collapsed = box.classList.toggle('collapsed');
  e.currentTarget.textContent = collapsed ? '展开日志' : '收起日志';
});

// 执行安装 / 修复 / 卸载
function runProcess(kind){
  state.running = true;
  clearInterval(state.timer);

  const isUninstall = kind === 'uninstall';
  const isRepair = kind === 'repair';
  const isUpgrade = kind === 'upgrade';
  document.getElementById('navInstallLabel').textContent = isUninstall ? '正在卸载' : (isUpgrade ? '正在更新' : (isRepair ? '正在修复' : '正在安装'));
  document.getElementById('navDoneLabel').textContent = isUninstall ? '卸载完成' : (isUpgrade ? '更新完成' : (isRepair ? '修复完成' : '安装完成'));
  document.getElementById('procHeading').textContent = isUninstall ? '正在卸载 辰夕易达' : (isUpgrade ? '正在更新 辰夕易达' : (isRepair ? '正在修复 辰夕易达' : '正在安装 辰夕易达'));
  cancelInstallBtn.textContent = isUninstall ? '取消卸载' : (isUpgrade ? '取消更新' : '取消安装');

  goStep(2);

  const fill = document.getElementById('progFill');
  const pct = document.getElementById('progPct');
  const title = document.getElementById('progTitle');
  const sub = document.getElementById('installSubtitle');
  const log = document.getElementById('logBox');
  const badge = document.getElementById('activeAiBadge');
  const icItems = [...document.querySelectorAll('#installCast .ic-item')];
  log.innerHTML = '';
  fill.style.width = '0%';
  pct.textContent = '0%';

  const tasks = isUninstall ? [
    { p: 18, ai: 'gpt', name: 'GPT', title: '停止正在运行的远程服务', line: '[SERVICE] Stopping ChenXiRemoteSvc...', cls: 'hi' },
    { p: 44, ai: 'deepseek', name: 'DeepSeek', title: '移除核心传输引擎与可执行文件', line: `[REMOVE] ${state.path}/ChenXiRemote.exe`, cls: '' },
    { p: 72, ai: 'glm', name: 'GLM', title: '清理系统注册表与防火墙规则', line: '[REGISTRY] Removed uninstall entry & firewall rules', cls: '' },
    { p: 90, ai: 'claude', name: 'Claude', title: '移除桌面与开始菜单快捷方式', line: document.getElementById('keepUserData').checked ? '[KEEP] Preserved user device profiles' : '[REMOVE] Cleaned local user data', cls: '' },
    { p: 100, ai: 'gpt', name: 'GPT', title: '卸载完成', line: '[OK] Uninstall completed (ExitCode = 0)', cls: 'ok' }
  ] : [
    { p: 14, ai: 'gpt', name: 'GPT', title: isRepair ? '查找缺失文件并准备修复' : '读取安装配置与安装权限', line: '[MSI] Initializing Windows Installer session', cls: 'hi' },
    { p: 32, ai: 'deepseek', name: 'DeepSeek', title: '释放底层编解码与传输引擎', line: `[EXTRACT] ${state.path}/core/chenxi_transport.dll`, cls: '' },
    { p: 50, ai: 'gpt', name: 'GPT', title: '写入主程序与核心协议模块', line: `[EXTRACT] ${state.path}/ChenXiRemote.exe`, cls: 'hi' },
    { p: 68, ai: 'qwen', name: 'Qwen', title: '部署桌面端界面资源与字体组件', line: `[EXTRACT] ${state.path}/resources/ui_bundle.pak`, cls: '' },
    { p: 82, ai: 'glm', name: 'GLM', title: '写入本地配置与系统服务项', line: '[SERVICE] Registered ChenXiRemoteSvc & Firewall rule', cls: '' },
    { p: 94, ai: 'claude', name: 'Claude', title: '创建快捷方式并完成最终自检', line: '[SHORTCUT] Created Desktop & Start Menu shortcuts', cls: '' },
    { p: 100, ai: 'gpt', name: 'GPT', title: isRepair ? '修复完成，准备就绪' : '安装完成，准备就绪', line: '[OK] Completed successfully (ExitCode = 0)', cls: 'ok' }
  ];

  let idx = 0;
  state.timer = setInterval(() => {
    const t = tasks[idx];
    fill.style.width = t.p + '%';
    pct.textContent = t.p + '%';
    title.textContent = t.title;
    sub.textContent = AI_CREDITS[t.ai].text;
    badge.textContent = t.name;

    icItems.forEach(el => {
      el.classList.toggle('working', el.dataset.ai === t.ai);
    });

    const row = document.createElement('div');
    row.className = 'log-line ' + t.cls;
    row.textContent = t.line;
    log.appendChild(row);
    log.scrollTop = log.scrollHeight;

    idx++;
    if(idx >= tasks.length){
      clearInterval(state.timer);
      state.running = false;
      document.getElementById('doneTitle').textContent = isUninstall ? '辰夕易达 已从本机卸载' : (isUpgrade ? '辰夕易达 已更新至 v1.8.2' : (isRepair ? '辰夕易达 已修复完成' : '辰夕易达 已安装完成'));
      document.getElementById('doneDesc').textContent = isUninstall
        ? '程序文件与系统服务已安全移除，感谢您的使用。'
        : '所有核心组件与系统配置均已就绪，现在即可启动软件，开启流畅安全的跨设备远程连接体验。';
      document.getElementById('doneSummary').style.display = isUninstall ? 'none' : 'grid';
      setTimeout(() => goStep(3), 550);
    }
  }, 560);
}

// 底部按钮
customBtn.addEventListener('click', () => goStep(1));
backBtn.addEventListener('click', () => goStep(0));
primaryBtn.addEventListener('click', () => {
  if(state.mode === 'maint' && state.step !== 3){
    runProcess(state.maintAction);
    return;
  }
  if(state.mode === 'upgrade' && state.step !== 3){
    runProcess('upgrade');
    return;
  }
  if(state.step === 0 || state.step === 1){
    runProcess('install');
  }else if(state.step === 3){
    if(state.mode === 'maint' && state.maintAction === 'uninstall'){
      closeWindow();
    }else{
      showToast('已模拟启动 辰夕易达 · 正在返回首页便于继续体验');
      setTimeout(() => exitMaintMode(), 1300);
    }
  }
});

// 取消安装 & 退出确认弹窗
function openExitModal(isCancelRunning){
  document.getElementById('exitTitle').textContent = isCancelRunning ? '取消当前操作' : '退出安装程序';
  document.getElementById('exitDesc').textContent = isCancelRunning
    ? '安装尚未完成，现在取消将自动回滚已写入的文件并恢复系统状态。确定要取消吗？'
    : '确定要退出 辰夕易达 安装向导吗？';
  document.getElementById('confirmExitBtn').textContent = isCancelRunning ? '确认取消并回滚' : '确认退出';
  document.getElementById('exitModal').classList.add('show');
}

cancelInstallBtn.addEventListener('click', () => openExitModal(true));
document.getElementById('closeBtn').addEventListener('click', () => openExitModal(state.running));
document.getElementById('stayBtn').addEventListener('click', () => {
  document.getElementById('exitModal').classList.remove('show');
});
document.getElementById('confirmExitBtn').addEventListener('click', () => {
  document.getElementById('exitModal').classList.remove('show');
  if(state.running){
    clearInterval(state.timer);
    state.running = false;
    showToast('已取消并回滚临时文件');
    if(state.mode === 'maint') enterMaintMode();
    else goStep(0);
  }else{
    closeWindow();
  }
});

// 最小化 / 关闭 / 恢复窗口
function closeWindow(){
  appWindow.classList.add('closed');
  document.getElementById('dockLabel').textContent = '重新打开 辰夕易达 安装程序';
  desktopDock.classList.add('show');
}
document.getElementById('minBtn').addEventListener('click', () => {
  appWindow.classList.add('minimized');
  document.getElementById('dockLabel').textContent = '恢复 辰夕易达 安装程序';
  desktopDock.classList.add('show');
});
document.getElementById('restoreWinBtn').addEventListener('click', () => {
  appWindow.classList.remove('minimized','closed');
  desktopDock.classList.remove('show');
});
document.getElementById('authorMascot').addEventListener('click', () => {
  showToast('由 辰林 发起 · 5 位 AI 开发者共同编写');
});
