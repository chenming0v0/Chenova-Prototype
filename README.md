# Chenova-Prototype · 辰夕易达客户端原型

双击 [index.html](index.html) 即可离线预览手机和 Windows 客户端。页面使用示例数据，无需安装依赖或启动服务器。

在评审面板切换设备、主题与账号状态，通过「场景直达」查看远程协助、串流、设置等界面。窄屏下点右下角「评审」展开面板。

- [js](js) 管理交互和示例数据，评审入口在 [app.js](js/app.js)。
- [css](css) 管理样式，主题变量在 [tokens.css](css/tokens.css)。
- [assets](assets) 存放客户端图标、头像和横竖屏背景。

用 `node --test scripts/prototype.test.cjs` 运行离线回归测试。
