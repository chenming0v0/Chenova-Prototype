// 原型启动入口。各职责模块加载完成后只在这里恢复偏好并首次渲染。
window.MF = window.MF || {};

(function (MF) {
  const S = MF.state;
  MF.loadPrefs();
  const fromHash = location.hash.slice(1);
  if (MF.TABS.some((t) => t.key === fromHash)) S.tab = fromHash;
  else S.tab = 'devices';
  document.documentElement.dataset.theme = S.theme;
  MF.renderReview();
  MF.renderShell();
})(window.MF);
