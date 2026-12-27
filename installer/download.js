const toast = document.getElementById('toast'),
  toastText = document.getElementById('toastText');
let toastTimer;
function notify(message) {
  toastText.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}
document
  .getElementById('downloadButton')
  .addEventListener('click', () => notify('下载已准备就绪 · Windows x64 · v1.8.2'));
const toggle = document.getElementById('platformToggle'),
  menu = document.getElementById('platformMenu');
toggle.addEventListener('click', () => {
  const open = menu.classList.toggle('show');
  toggle.setAttribute('aria-expanded', String(open));
});
menu.querySelectorAll('button').forEach((button) =>
  button.addEventListener('click', () => {
    notify(button.dataset.platform + ' 版本正在准备中');
    menu.classList.remove('show');
    toggle.setAttribute('aria-expanded', 'false');
  }),
);
document.addEventListener('click', (event) => {
  if (!menu.contains(event.target) && event.target !== toggle) {
    menu.classList.remove('show');
    toggle.setAttribute('aria-expanded', 'false');
  }
});
document.querySelectorAll('[data-mirror]').forEach((link) =>
  link.addEventListener('click', (event) => {
    event.preventDefault();
    notify(link.dataset.mirror + ' · Windows x64 · v1.8.2');
  }),
);
document.querySelectorAll('a[href="#release"]').forEach((link) =>
  link.addEventListener('click', (event) => {
    event.preventDefault();
    notify('原型演示：版本日志将在正式发布时提供。');
  }),
);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    menu.classList.remove('show');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.focus();
  }
});
