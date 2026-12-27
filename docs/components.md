# 界面与源码对照

[返回原型目录](../README.md)

## 客户端

[index.html](../index.html) 按顺序加载样式和普通脚本。各脚本通过 `window.MF` 共享状态。新增场景时，在对应模块登记页面与动作，再到评审面板添加入口。

| 编辑内容 | 原型源码 | 客户端对照 |
| --- | --- | --- |
| 示例数据、账号和设备状态 | [data.js](../js/data.js)、[core.js](../js/core.js) | 账号与设备的界面状态 |
| 手机设备、详情和我的 | [pages.js](../js/pages.js)、[page-device.js](../js/page-device.js) | PhoneDevicesPage、PhoneDevicePage、PhoneMinePage |
| 协助发起、被控端和收藏 | [assist.js](../js/assist.js)、[assist-host.js](../js/assist-host.js)、[favorites.js](../js/favorites.js) | PhoneAssistPage、DesktopAssistPage、DeviceLibrary |
| 桌面窗口、设备和设置 | [desktop-shell.js](../js/desktop-shell.js)、[desktop-pages.js](../js/desktop-pages.js) | DesktopShell、DesktopDevicePage、DesktopSettingsPage |
| 服务器、线路与测速示例 | [page-servers.js](../js/page-servers.js)、[modal-route.js](../js/modal-route.js) | ServersPage、RouteDialogs |
| 登录、注册、扫码和 Tailscale | [modal-auth.js](../js/modal-auth.js)、[scan.js](../js/scan.js) | 双端登录弹窗、OfficialQrLogin、ScanScreen |
| 手机设置、特权管理、保护和诊断 | [modal-misc.js](../js/modal-misc.js)、[system-scenes.js](../js/system-scenes.js) | PhoneSettingsPage、PhonePrivilegePage、HostProtectionScreen |
| 连接前、当前及下次串流偏好 | [stream-config.js](../js/stream-config.js) | PreconnectStreamConfiguration、RemoteCurrentStreamControls、RemoteNextStreamControls |
| 远控面板、键盘与键位 | [session.js](../js/session.js)、[phone-session.js](../js/phone-session.js)、[control-center.js](../js/control-center.js)、[keymap.js](../js/keymap.js) | DesktopRemoteWindow、PhoneRemoteScreen、Keymap |
| 评审入口、场景与事件分发 | [app.js](../js/app.js)、[sync.css](../css/sync.css) | 原型评审面板独立于应用界面 |

主题变量在 [tokens.css](../css/tokens.css)，窗口外框在 [shell.css](../css/shell.css)。调整单个场景时，先查看 [css](../css) 下对应的样式文件和 `index.html` 中的加载顺序。

## 下载与安装

[installer](../installer) 下每个页面都有同名的 HTML、CSS 和 JavaScript 文件。`index` 是带升级和维护模式的完整安装程序，`wizard` 是简版向导，`download` 是下载中心。原生安装器用于截图对比的快照由安装器仓库独立维护。

## 素材与同步

[assets](../assets) 集中存放客户端图标、横竖背景、头像和角色插画。客户端、完整安装程序与简版向导分别使用 `oreach-logo.png`、`installer-logo.png` 和 `wizard-logo.png`。下载中心沿用简版向导的标志。[服务器 SVG](../icons/icon.svg) 可在[独立预览页](../icons/index.html)查看，客户端图标绘制逻辑在 [icons.js](../js/icons.js)。

页面使用相对路径。修改后从本地文件打开入口，核对两种设备形态以及浅色、深色主题。账号、设备与串流状态由原型模拟，评审通过的改动需单独移植到相应客户端或安装器组件。
