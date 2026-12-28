// 全局交互事件和外框缩放。所有页面继续通过 data-act 交给统一动作表。
window.MF = window.MF || {};

(function (MF) {
  const S = MF.state;
  const A = MF.actions;
  const $ = (sel) => document.querySelector(sel);

  /* —— 事件 —— */
  document.addEventListener('click', (e) => {
    const scrim = e.target.closest('[data-scrim]');
    if (scrim && e.target === scrim) return MF.close();
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const fn = A[el.dataset.act];
    // 弹出菜单里的项：先收起菜单再执行（标了 data-keep 的除外）
    if (el.closest('.popover') && !el.hasAttribute('data-keep') && MF.top() && MF.top().type === 'pop') MF.close();
    if (fn) fn(el, e);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && e.target.id === 'partner-device-code' && MF.top()?.type === 'assist-code') return A['assist-confirm']();
    if (e.key === 'Escape' && MF.top()) return MF.close();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role="button"][data-act]')) {
      e.preventDefault();
      e.target.click();
    }
  });

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.bind) {
      const field = t.dataset.bind;
      if (field === 'partnerId') {
        t.value = MF.fmtId(t.value);
        if (t.value !== S.partnerId) S.assistProfileId = null;
      }
      S[field] = t.value;
      document.querySelectorAll('[data-ready-btn]').forEach((btn) => { btn.disabled = !MF.assistReady(); });
    } else if (t.dataset.mbind && MF.top()) {
      MF.top()[t.dataset.mbind] = t.value;
      if (t.dataset.mbind === 'customCode') MF.updateCodeRules(t);
    }
  });

  /* —— 按视口等比缩放外框 —— */
  MF.fit = function fit() {
    const stage = $('#stage');
    const frame = $('#fit').firstElementChild;
    if (!frame) return;
    const pad = 48;
    const k = Math.min(1, (stage.clientWidth - pad) / frame.offsetWidth, (stage.clientHeight - pad) / frame.offsetHeight);
    $('#fit').style.transform = `translate(-50%, -50%) scale(${Math.max(0.3, k)})`;
  }

  window.addEventListener('resize', MF.fit);


})(window.MF);
