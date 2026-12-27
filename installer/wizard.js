const panels = ['welcome', 'options', 'installing', 'complete'];
let current = 0,
  timer = null;
const next = document.getElementById('next'),
  back = document.getElementById('back'),
  foot = document.getElementById('footnote');
function show(index) {
  current = index;
  panels.forEach((id, i) => document.getElementById(id).classList.toggle('show', i > 0 && i === index));
  document.getElementById('welcome').style.display = index === 0 ? 'flex' : 'none';
  document.querySelectorAll('.step').forEach((el, i) => {
    el.classList.toggle('active', i === index);
    el.classList.toggle('done', i < index);
  });
  back.hidden = index === 0 || index >= 2;
  next.hidden = index === 2;
  next.innerHTML =
    index === 3
      ? '完成<span class="arrow">✓</span>'
      : index === 1
        ? '安装<span class="arrow">→</span>'
        : '开始安装<span class="arrow">→</span>';
  foot.textContent = index === 3 ? '感谢你选择辰夕易达' : '版本 1.0.0　·　约需 1 分钟';
}
function startInstall() {
  show(2);
  const bar = document.getElementById('bar'),
    percent = document.getElementById('percent'),
    text = document.getElementById('installText');
  let value = 0;
  const messages = ['正在复制程序文件…', '正在配置远程连接组件…', '正在创建快捷方式…', '正在完成最后设置…'];
  timer = setInterval(() => {
    value = Math.min(100, value + Math.ceil(Math.random() * 8));
    bar.style.width = value + '%';
    percent.textContent = value + '%';
    text.textContent = messages[Math.min(3, Math.floor(value / 27))];
    if (value >= 100) {
      clearInterval(timer);
      setTimeout(() => show(3), 700);
    }
  }, 360);
}
next.addEventListener('click', () => {
  if (current === 0) show(1);
  else if (current === 1) startInstall();
  else if (current === 3) show(0);
});
back.addEventListener('click', () => show(Math.max(0, current - 1)));
document.getElementById('changePath').addEventListener('click', (e) => {
  e.currentTarget.textContent = e.currentTarget.textContent === '更改位置' ? '已选择其他位置' : '更改位置';
});
