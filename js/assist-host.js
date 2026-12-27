// 远程协助原型：本机验证码只在当前页面内生效。
window.MF = window.MF || {};
MF.pops = MF.pops || {};
MF.modals = MF.modals || {};
(function (MF) {
  const { state: S, actions: A, ic, esc } = MF;
  const host = S.host;
  const modes = { temporary: '仅使用临时验证码', custom: '仅使用自定义验证码', both: '同时使用两种验证码' };
  const rules = [
    ['8–16 个字符', /^[a-zA-Z0-9]{8,16}$/],
    ['数字', /[0-9]/],
    ['字母', /[a-zA-Z]/],
  ];
  MF.validAssistCode = (value) => rules.every(([, pattern]) => pattern.test(value));
  MF.fmtId = (value) => String(value).replace(/\D/g, '').slice(0, 9).replace(/(\d{3})(?=\d)/g, '$1 ');
  function refreshCode() {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const alphabet = letters + '23456789';
    const pick = (pool) => pool[Math.floor(Math.random() * pool.length)];
    host.code = pick(letters) + pick('23456789') + Array.from({ length: 6 }, () => pick(alphabet)).join('');
  }
  MF.resetAssistCodes = () => {
    Object.assign(host, { mode: 'temporary', customCode: '', show: false, autoRefresh: true });
    refreshCode();
  };
  MF.resetAssistCodes();
  MF.finishAssistSession = () => {
    if (host.autoRefresh) refreshCode();
    host.show = false;
  };
  const activeCode = () => host.mode === 'custom' ? host.customCode : host.code;
  const policy = () => host.autoRefresh ? '每次远控结束刷新' : '手动刷新';
  MF.assistSwitch = () => `<button class="assist-switch" role="switch" aria-checked="${host.allow}" data-act="assist-allow">允许他人远程协助<span class="switch${host.allow ? ' on' : ''}"></span></button>`;
  MF.assistHost = () => {
    const custom = host.mode === 'custom';
    const code = activeCode();
    const hint = host.mode === 'both' ? '临时 · ' + policy() : policy();
    return `<fieldset class="assist-host" aria-label="本设备协助信息"${host.allow ? '' : ' disabled'}>
      <div class="assist-id"><small>本设备 ID</small><button class="num" data-act="copy-id" title="复制设备 ID">${MF.fmtId(host.id)}</button></div>
      <div class="assist-verification">
        <button class="assist-mode" data-act="pop" data-pop="assistMode" aria-haspopup="true">验证方式：${modes[host.mode]} ${ic('chev-d', 14)}</button>
        <div class="assist-code-line"><b class="num${code.length > 10 ? ' long' : ''}">${host.show ? esc(code) : '•'.repeat(Math.min(code.length, 10))}</b>
          <button class="icon-btn" data-act="toggle-code" aria-label="${host.show ? '隐藏' : '显示'}设备验证码">${ic(host.show ? 'eye-off' : 'eye', 18)}</button>
          ${custom ? '' : `<button class="icon-btn" data-act="pop" data-pop="assistRefresh" aria-label="刷新设置">${ic('gear', 18)}</button>`}
        </div>
        <div class="assist-caption">${custom ? '' : `<span>${hint}</span>`}${host.mode !== 'temporary' ? '<button class="link" data-act="edit-code">修改自定义验证码</button>' : ''}</div>
      </div>
      <button class="btn btn-secondary dk-sm" data-act="share-id">${ic('share', 16)}复制并分享</button>
    </fieldset>`;
  };
  MF.pops.assistMode = {
    align: 'left',
    html: () => Object.entries(modes).map(([key, label]) => `<button class="pop-item" data-act="assist-mode" data-key="${key}">${label}${host.mode === key ? `<span class="pop-end">${ic('check', 16)}</span>` : ''}</button>`).join(''),
  };
  MF.pops.assistRefresh = {
    align: 'right',
    html(m) {
      if (m.choose) return ['每次远控结束', '手动刷新'].map((label, index) => `<button class="pop-item" data-act="refresh-policy" data-key="${index}">${label}${host.autoRefresh === (index === 0) ? `<span class="pop-end">${ic('check', 16)}</span>` : ''}</button>`).join('');
      return `<button class="pop-item" data-act="refresh-code">${ic('refresh', 17)}立即刷新</button>
        <button class="pop-item" data-keep data-act="choose-refresh">${ic('gear', 17)}${host.autoRefresh ? '每次远控结束' : '手动刷新'}<span class="pop-end">${ic('chev-r', 15)}</span></button>`;
    },
  };
  A['choose-refresh'] = () => MF.update({ choose: true });
  A['refresh-policy'] = (el) => {
    host.autoRefresh = el.dataset.key === '0';
    MF.renderPage();
  };
  A['refresh-code'] = () => {
    refreshCode();
    MF.renderPage();
    MF.toast('临时验证码已刷新');
  };
  A['assist-allow'] = () => {
    host.allow = !host.allow;
    host.show = false;
    MF.renderPage();
  };
  A['toggle-code'] = () => {
    host.show = !host.show;
    MF.renderPage();
  };
  function editCode(mode) {
    MF.open({ type: 'custom-code', mode, customCode: '' });
    document.querySelector('[data-mbind="customCode"]')?.focus();
  }
  A['edit-code'] = () => editCode(host.mode);
  A['assist-mode'] = (el) => {
    const mode = el.dataset.key;
    if (mode !== 'temporary' && !host.customCode) return editCode(mode);
    host.mode = mode;
    host.show = false;
    MF.renderPage();
  };
  MF.modals['custom-code'] = (m) => `<div class="dlg-title">设置自定义验证码</div>
    <div class="field assist-custom">
      <input class="input" type="password" maxlength="16" data-mbind="customCode" value="${esc(m.customCode)}" aria-label="自定义验证码" autocomplete="new-password" placeholder="输入字母与数字组合">
      <div class="code-rules">${rules.map(([label, pattern]) => `<span class="${pattern.test(m.customCode) ? 'ok' : ''}">${label}</span>`).join('')}</div>
    </div>
    <div class="btn-row"><button class="btn btn-primary" data-act="save-code"${MF.validAssistCode(m.customCode) ? '' : ' disabled'}>保存</button><button class="btn btn-secondary" data-act="close">取消</button></div>`;
  MF.updateCodeRules = (input) => {
    document.querySelectorAll('.code-rules span').forEach((item, i) => item.classList.toggle('ok', rules[i][1].test(input.value)));
    document.querySelector('[data-act="save-code"]').disabled = !MF.validAssistCode(input.value);
  };
  A['save-code'] = () => {
    const { mode, customCode } = MF.top();
    if (!MF.validAssistCode(customCode)) return;
    Object.assign(host, { mode, customCode, show: false });
    MF.close();
    MF.renderPage();
  };
  function copy(title, text) {
    const preview = () => MF.open({ type: 'copy-preview', title, text });
    if (!navigator.clipboard?.writeText) return preview();
    navigator.clipboard.writeText(text).then(() => MF.toast('已复制'), preview);
  }
  MF.modals['copy-preview'] = (m) => `<div class="dlg-title">${esc(m.title)}</div><div class="dlg-desc">请选择下方文字手动复制</div><div class="notice copy-preview">${esc(m.text)}</div><div class="btn-row"><button class="btn btn-primary" data-act="close">关闭</button></div>`;
  A['copy-id'] = () => copy('复制设备 ID', host.id);
  A['share-id'] = () => {
    if (!host.allow) return;
    copy('复制并分享', `使用 网易UU远程 即可对我发起远程协助\n设备ID：${host.id}\n设备验证码：${activeCode()}`);
  };
})(window.MF);
