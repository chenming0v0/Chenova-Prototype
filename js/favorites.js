// 协助收藏只包含伙伴设备。可选验证码留在本次原型页面内，随收藏条目释放。
(function (MF) {
  const { state: S, actions: A, esc, ic } = MF;
  const codes = new WeakMap();
  MF.favoriteCode = (entry) => codes.get(entry) || '';
  const compactId = (id) => String(id || '').replace(/\s/g, '');
  MF.isOwnDevice = (id) => {
    const value = compactId(id);
    return value === S.host.id || MF.DEVICES.some((device) => compactId(device.did) === value);
  };
  MF.ownDeviceMessage = '这是你名下的设备，请在「我的设备」中查看';
  MF.isPartnerEntry = (entry) => !!entry?.id && !entry.device && !MF.isOwnDevice(entry.id);

  MF.favoriteRows = () => S.favorites.map((entry, i) => {
    if (!MF.isPartnerEntry(entry)) return '';
    const peer = MF.PARTNERS.find((p) => p.id === entry.id);
    const note = entry.name && compactId(entry.name) !== compactId(entry.id) ? entry.name : '';
    const label = note || peer?.name || `伙伴设备 ${i + 1}`;
    return `<div class="dk-row favorite-row">
      <span class="src-sq" style="--c:#f5a524">${ic('star', 17, 2)}</span>
      <span class="dk-row-name" title="${esc(label)}">${esc(label)}</span>
      <button class="btn btn-primary dk-sm" data-act="fav-connect" data-i="${i}">连接</button>
      <button class="icon-btn favorite-more" data-act="pop" data-pop="favorite" data-i="${i}" aria-label="更多操作" aria-haspopup="true">${ic('more', 19)}</button>
    </div>`;
  }).join('');

  MF.pops.favorite = {
    align: 'right', cls: 'favorite-menu', height: 76,
    html: ({ index }) => `<button class="pop-item" data-act="fav-edit" data-i="${index}">${ic('pencil', 17)}编辑</button>
      <button class="pop-item danger" data-act="fav-remove" data-i="${index}">${ic('trash', 17)}删除设备</button>`,
  };
  MF.modals.favorites = () => `<div class="dlg-title">收藏设备</div>
    <div class="dialog-body favorite-list">${MF.favoriteRows() || '<div class="footnote">还没有收藏设备</div>'}</div>
    <div class="btn-row"><button class="btn btn-secondary" data-act="fav-new">添加</button><button class="btn btn-primary" data-act="close">关闭</button></div>`;

  MF.modals['fav-new'] = (m) => {
    const editing = !!m.entry;
    return `<div class="dlg-title">${editing ? '编辑' : '添加收藏设备'}</div>
      <div class="dialog-body favorite-form">
        <label>伙伴的设备 ID<input class="input num" inputmode="numeric" data-mbind="id" value="${esc(m.id)}" placeholder="请输入设备 ID" autocomplete="off" ${editing ? 'readonly' : ''}></label>
        <label>设备验证码（可选）<input class="input" type="password" data-mbind="verification" value="${esc(m.verification)}" placeholder="请输入验证码" maxlength="16" autocomplete="off"></label>
        <label>备注名称（可选）<input class="input" data-mbind="name" value="${esc(m.name)}" placeholder="请输入备注名称" autocomplete="off"></label>
        ${m.err ? `<div class="field-err" role="alert">${esc(m.err)}</div>` : ''}
      </div>
      <div class="btn-row"><button class="btn btn-primary" data-act="fav-save">${editing ? '保存修改' : '添加'}</button>
        <button class="btn btn-secondary" data-act="close">取消</button></div>`;
  };
  A.favorites = () => MF.open({ type: 'favorites' });
  A['fav-new'] = () => MF.open({ type: 'fav-new', id: '', name: '', verification: '' });
  A['fav-edit'] = (el) => {
    const entry = S.favorites[el.dataset.i];
    if (!MF.isPartnerEntry(entry)) return;
    MF.open({ type: 'fav-new', entry, id: entry.id, name: entry.name, verification: MF.favoriteCode(entry) });
  };
  A['fav-save'] = () => {
    const m = MF.top();
    const rawId = compactId(m.entry?.id || m.id);
    if (MF.isOwnDevice(rawId)) return MF.update({ err: MF.ownDeviceMessage });
    if (!/^\d{9}$/.test(rawId)) return MF.update({ err: '请输入九位设备 ID' });
    const id = MF.fmtId(rawId);
    if (S.favorites.some((f) => f !== m.entry && f.id === id)) return MF.update({ err: '这台设备已收藏' });
    if (m.verification && !MF.validAssistCode(m.verification)) return MF.update({ err: '验证码需包含数字和字母，共 8–16 位' });
    const peer = MF.PARTNERS.find((p) => p.id === id);
    const profileId = m.entry?.profileId || peer?.profileId || MF.assistanceProfiles()[0]?.key;
    if (!profileId) return MF.update({ err: '请先登录服务器' });
    const entry = m.entry || { id, profileId };
    entry.name = m.name.trim();
    if (m.verification) codes.set(entry, m.verification);
    else codes.delete(entry);
    if (!m.entry) S.favorites.push(entry);
    MF.close();
    MF.refresh();
  };
  A['fav-remove'] = (el) => {
    S.favorites.splice(Number(el.dataset.i), 1);
    MF.refresh();
  };
  A['fav-connect'] = (el) => {
    const entry = S.favorites[el.dataset.i];
    if (!MF.isPartnerEntry(entry)) return;
    MF.closeAll();
    S.partnerId = MF.fmtId(entry.id);
    S.assistProfileId = entry.profileId;
    MF.setTab('assist');
    A['assist-start']();
  };
  A['chip-fav'] = (el) => {
    const entry = S.recent[el.dataset.i];
    if (!MF.isPartnerEntry(entry)) return;
    const index = S.favorites.findIndex((f) => f.id === entry.id);
    if (index < 0) {
      const { name, id, profileId } = entry;
      S.favorites.push({ name: name === id ? '' : name, id, profileId });
    } else S.favorites.splice(index, 1);
    MF.renderPage();
  };
})(window.MF);
