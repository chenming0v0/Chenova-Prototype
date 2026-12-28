// 手机扫码场景：不申请摄像头、不生成伪二维码、不进行真实账号授权。
window.MF = window.MF || {};

(function (MF) {
  const S = MF.state;
  const esc = MF.esc;
  const ic = MF.ic;
  const A = MF.actions;
  S.scanKind = S.scanKind || 'server';
  MF.SCAN_KINDS = [
    { key: 'server', label: '服务器登录码' },
    { key: 'desktop', label: '官方电脑登录码' },
  ];
  const button = (act, label, primary = false, attrs = '') => `<button class="btn ${primary ? 'btn-primary' : 'btn-secondary'}" data-act="${act}" ${attrs}>${label}</button>`;
  function preview(m) {
    const found = m.found;
    const card = (icon, title, sub) => `<div class="method"><span class="src-sq ${found.kind === 'server' ? 'c-server' : 'c-official'}">${ic(icon, 18)}</span><span class="row-main"><span class="row-title">${esc(title)}</span><span class="row-sub">${esc(sub)}</span></span></div>`;
    if (found.kind === 'server') return `<div class="dlg-title">扫到服务器登录码</div>${card('srv', found.name, MF.hostOf(found.url))}<div class="sync-demo-note">示例扫码结果 · 下一步核对服务器证书</div><div class="btn-row">${button('scan-again', '重新扫描')}${button('scan-go', '添加服务器', true)}</div>`;
    const loggedIn = S.auth.official.loggedIn;
    const phase = m.phase || 'ready';
    const notices = { loading: '正在读取电脑信息…', expired: '扫码请求已过期，请在电脑上重新生成。', error: '未能读取登录请求，请检查官方服务器状态。', approving: '确认中…', done: '已确认电脑登录，请返回电脑（原型示例）' };
    const isError = phase === 'expired' || phase === 'error';
    const canConfirm = !loggedIn || phase === 'ready';
    return `<div class="dlg-title">扫到电脑端登录码</div>${card('win', phase === 'ready' && loggedIn ? found.name : '电脑端登录', !loggedIn ? '请先登录官方账号，再扫描电脑上的二维码' : phase === 'ready' ? `将登录为 ${S.auth.official.account}` : isError ? '未能读取登录请求' : notices[phase])}
      ${loggedIn && phase === 'ready' ? '<div class="sync-verify">核对码 <strong>DEMO-42</strong><small>请与电脑上的核对码核对后确认。<br>账号登录核对码示例，不是远控配对码。</small></div>' : ''}
      ${loggedIn && notices[phase] ? `<div class="sync-footnote ${isError ? 'error' : ''}" role="status">${esc(notices[phase])}</div>` : ''}
      <div class="sync-demo-controls"><span>原型请求状态</span>${[['loading', '读取中'], ['ready', '待确认'], ['expired', '已过期'], ['error', '失败']].map(([key, label]) => `<button data-act="scan-phase" data-key="${key}" class="${phase === key ? 'on' : ''}">${label}</button>`).join('')}${phase === 'approving' ? '<button data-act="scan-phase" data-key="done">演示确认完成</button>' : ''}</div>
      <div class="btn-row">${button(isError ? 'scan-again' : 'close', isError ? '重新扫描' : '取消', false, phase === 'approving' ? 'disabled' : '')}${phase === 'done' ? button('close', '完成', true) : button(!loggedIn ? 'scan-login' : 'scan-go', !loggedIn ? '去登录' : phase === 'approving' ? '确认中…' : '确认登录', true, canConfirm ? '' : 'disabled')}</div>`;
  }

  MF.scanHtml = (m, still) => `<div class="scan sync-scan${still ? ' still' : ''}${m.found ? ' found' : ''}" aria-label="扫一扫"><div class="statusbar"><span class="num">${MF.clock()}</span><span class="sb-icons">${MF.statusIcons()}</span></div><div class="scan-head"><button class="scan-back" data-act="close" aria-label="返回">${ic('chev-l', 26, 2)}</button><b>扫一扫</b></div><div class="scan-view"><div class="sync-scan-placeholder">${ic('scan', 48, 1.4)}<strong>摄像头取景区域</strong><small>静态原型不访问摄像头<br>没有可扫描二维码</small></div><i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i>${!m.found ? '<i class="scan-line"></i>' : ''}</div><div class="scan-hint">服务器登录码、官方电脑登录码都能扫</div>
    ${!m.found ? `<div class="sync-scan-actions"><div class="sync-screen-note">请选择原型输入，不会扫描真实设备</div>${button('scan-example', S.scanKind === 'desktop' ? '演示电脑登录扫码结果' : '演示服务器扫码结果', true)}<div class="sync-demo-controls"><button data-act="scan-kind" data-key="server">服务器</button><button data-act="scan-kind" data-key="desktop">官方电脑</button></div>${m.notice ? `<p class="sync-scan-notice" role="status">${esc(m.notice)}</p>` : ''}</div>` : ''}
    <div class="scan-tools"><button data-act="scan-tool" data-title="手电筒"><i>${ic('bolt', 22, 1.7)}</i>手电筒</button><button data-act="scan-tool" data-title="相册"><i>${ic('image', 22, 1.7)}</i>相册</button></div>${m.found ? `<div class="scan-sheet" role="dialog" aria-label="扫描结果">${preview(m)}</div>` : ''}</div>`;

  A.scan = () => MF.open({ type: 'scan', found: null, phase: 'ready', notice: '' });
  A['scan-kind'] = (el) => { S.scanKind = el.dataset.key; MF.renderReview(); MF.update({ found: null, notice: '', phase: 'ready' }); };
  A['scan-example'] = () => MF.update({ found: S.scanKind === 'desktop' ? { kind: 'desktop', name: '示例电脑' } : { kind: 'server', ...MF.SAMPLE_CRED }, phase: 'ready', notice: '' });
  A['scan-again'] = () => MF.update({ found: null, phase: 'ready', notice: '' });
  A['scan-tool'] = (el) => MF.update({ notice: `${el.dataset.title}功能尚未开放` });
  A['scan-phase'] = (el) => MF.update({ phase: el.dataset.key });
  A['scan-go'] = () => {
    const m = MF.top(); const found = m.found; if (!found) return;
    if (found.kind === 'server') { MF.close(); return MF.open({ type: 'add-server', step: 2, url: found.url, fp: found.fp, name: found.name, username: '', pwd: '', certificate: '' }); }
    if (!S.auth.official.loggedIn) return A['scan-login']();
    if (m.phase !== 'ready') return;
    MF.update({ phase: 'approving' });
  };
  A['scan-login'] = () => { MF.closeAll(); A['login-official'](); };
})(window.MF);
