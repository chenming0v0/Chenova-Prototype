// 静态测速示例。只更新界面中的固定样例，不请求服务器。
window.MF = window.MF || {};

(function (MF) {
  const S = MF.state;

  /* —— 测量场景：静态原型只在显式操作后展示固定样例，不伪装为后台实时测速 —— */
  function sample() {
    MF.lines().forEach((l) => {
      if (l.base == null) return;
      const v = l.base;
      MF.cur[l.id] = v;
      const h = (MF.hist[l.id] = MF.hist[l.id] || []);
      h.push(v);
      if (h.length > 24) h.shift();
    });
  }

  function patchLatency() {
    document.querySelectorAll('[data-lat]').forEach((el) => {
      const l = MF.line(el.dataset.lat);
      if (!l) return;
      el.className = MF.latClass(l);
      el.innerHTML = MF.latInner(l);
    });
    const hero = document.querySelector('[data-hero-lat]');
    if (hero) {
      const l = MF.line(hero.dataset.heroLat);
      if (l) {
        hero.className = `rc-lat lv-${MF.level(MF.latOf(l))}${MF.measuring ? ' measuring' : ''}`;
        hero.innerHTML = MF.heroLatInner(l);
      }
    }
    const spark = document.querySelector('[data-spark]');
    if (spark) spark.innerHTML = MF.sparkPaths(spark.dataset.spark);
  }

  MF.sample = sample;

  MF.remeasure = function () {
    if (MF.measuring) return;
    MF.measuring = true;
    MF.renderOverlay();
    patchLatency();
    setTimeout(() => {
      S.latencyState = 'ready';
      sample();
      MF.measuring = false;
      MF.refresh();
      MF.toast('已显示测速结果示例；原型没有请求服务器');
    }, 1300);
  };


})(window.MF);
