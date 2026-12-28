// 本地偏好持久化。无痕模式或损坏记录都只影响本地显示偏好。
window.MF = window.MF || {};

(function (MF) {
  const S = MF.state;
  MF.savePrefs = function () {
    try {
      localStorage.setItem('mofo-proto-3', JSON.stringify({ device: S.device, theme: S.theme, motion: S.motion }));
    } catch (e) {
      /* 无痕模式等场景存不了，忽略 */
    }
  };

  MF.loadPrefs = function () {
    try {
      const p = JSON.parse(localStorage.getItem('mofo-proto-3') || '{}');
      if (p.device === 'phone' || p.device === 'desktop') S.device = p.device;
      if (p.theme === 'dark' || p.theme === 'light') S.theme = p.theme;
      if (typeof p.motion === 'boolean') S.motion = p.motion;
    } catch (e) {
      /* 忽略损坏的本地记录 */
    }
  };
})(window.MF);
