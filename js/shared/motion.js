// 动效脚本：分段控件 / 标签页的选中滑块——记住上一次的位置，换选项时用弹簧曲线滑过去。
// 各处渲染完会改 DOM，这里用 MutationObserver 统一补上，不用改每个渲染函数。
window.MF = window.MF || {};

(function (MF) {
  const KINDS = [
    ['.seg, .ps-seg, .kb-seg', 'pill'],
    ['.ps-kb-head, .km-tabs, .dk-tabs', 'line'],
  ];
  const last = new Map(); // 控件 key → 滑块上次的位置
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const spring = () => getComputedStyle(document.documentElement).getPropertyValue('--ease-spring').trim() || 'ease-out';

  // 同一个控件每次重绘都是新节点，用第一个按钮的动作和参数认出它
  function keyOf(box) {
    const b = box.querySelector(':scope > button');
    if (!b) return null;
    const d = b.dataset;
    return [box.classList[0], d.act, d.key || d.tab || d.side || ''].join('|');
  }

  function place(box, kind) {
    const on = box.querySelector(':scope > button.on');
    let g = box.querySelector(':scope > .glide');
    if (!on || !on.offsetWidth) {
      if (g) g.remove();
      return;
    }
    box.classList.add('has-glide');
    if (!g) {
      g = document.createElement('i');
      g.className = 'glide ' + kind;
      box.prepend(g);
    }
    const h = kind === 'pill' ? on.offsetHeight : 2.5;
    const to = { x: on.offsetLeft, y: kind === 'pill' ? on.offsetTop : on.offsetTop + on.offsetHeight - h, w: on.offsetWidth, h };
    const key = keyOf(box);
    const from = key && last.get(key);
    Object.assign(g.style, { width: to.w + 'px', height: to.h + 'px', transform: `translate(${to.x}px, ${to.y}px)` });
    if (from && (from.x !== to.x || from.y !== to.y || from.w !== to.w) && !reduce.matches) {
      g.animate(
        [
          { transform: `translate(${from.x}px, ${from.y}px)`, width: from.w + 'px', height: from.h + 'px' },
          { transform: `translate(${to.x}px, ${to.y}px)`, width: to.w + 'px', height: to.h + 'px' },
        ],
        { duration: 620, easing: spring() },
      );
    }
    if (key) last.set(key, to);
  }

  // 桌面侧栏的选中指示条：整个侧栏共用一根，换选中项时从上一个位置滑过去
  let sideY = null;
  function sideBar(slide) {
    const nav = document.querySelector('.side');
    if (!nav) return;
    let bar = nav.querySelector(':scope > .side-bar');
    const on = nav.querySelector('.side-item.on');
    const sc = on && on.closest('.side-scroll');
    const y = on ? on.offsetTop - (sc ? sc.scrollTop : 0) + 12 : 0;
    // 选中项所在分组收起了，或者滚出了列表，就不显示
    if (!on || (sc && (y < sc.offsetTop || y + on.offsetHeight - 24 > sc.offsetTop + sc.clientHeight))) {
      if (bar) bar.remove();
      sideY = null;
      return;
    }
    if (!nav.dataset.barScroll) {
      nav.dataset.barScroll = '1';
      nav.addEventListener('scroll', () => sideBar(false), true);
    }
    if (!bar) {
      bar = document.createElement('i');
      bar.className = 'side-bar';
      nav.append(bar);
    }
    bar.style.height = on.offsetHeight - 24 + 'px';
    bar.style.transform = `translateY(${y}px)`;
    if (slide && !reduce.matches) {
      if (sideY === null) bar.animate([{ transform: `translateY(${y}px) scaleY(0)` }, { transform: `translateY(${y}px)` }], { duration: 500, easing: spring() });
      else if (sideY !== y) {
        // 先慢后快：起步蓄力、中段加速并拉长，到位时收回原长
        const h = on.offsetHeight - 24;
        const d = y - sideY;
        const stretch = Math.min(Math.abs(d) * 0.3, 28);
        bar.animate(
          [
            { transform: `translateY(${sideY}px)`, height: h + 'px' },
            { transform: `translateY(${sideY + d * 0.6 - stretch / 2}px)`, height: h + stretch + 'px', offset: 0.6 },
            { transform: `translateY(${y}px)`, height: h + 'px' },
          ],
          { duration: 460, easing: 'cubic-bezier(.7, 0, .25, 1)' },
        );
      }
    }
    sideY = y;
  }

  let queued = false;
  function sync() {
    queued = false;
    KINDS.forEach(([sel, kind]) => document.querySelectorAll(sel).forEach((box) => place(box, kind)));
    sideBar(true);
    mo.takeRecords(); // 自己插入的滑块不再触发一轮
  }

  const mo = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(sync);
  });
  mo.observe(document.body, { childList: true, subtree: true });
  MF.motionSync = sync;
})(window.MF);
