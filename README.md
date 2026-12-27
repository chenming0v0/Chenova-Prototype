# Chenova-Prototype · 辰夕易达 HTML 原型

下载并解压本仓库，双击根目录的 [index.html](index.html) 即可离线预览。页面使用本地素材和示例数据，无需安装依赖或启动服务器。

在左侧评审面板切换手机与 Windows、深浅主题和账号状态。窄屏下点右下角「评审」展开面板。选择「其他原型」中的链接，可在新标签页查看下列设计，当前评审状态会保留。

| 页面 | 本地入口 | 可以体验的内容 |
| --- | --- | --- |
| 双端客户端 | [index.html](index.html) | 设备、远程协助、服务器、设置、串流与键位编辑 |
| 下载中心 | [installer/download.html](installer/download.html) | 平台菜单、版本信息与下载提示 |
| Windows 安装程序 | [installer/index.html](installer/index.html) | 安装、升级、修复与卸载流程 |
| 简版安装向导 | [installer/wizard.html](installer/wizard.html) | 欢迎页、安装范围、进度与完成页 |
| 服务器图标 | [icons/index.html](icons/index.html) | 查看透明区域、缩放并复位 |

## 评审与维护

- 「场景直达」可切换登录失败、扫码过期、被控保护和远控等场景。点「重置示例状态」恢复初始演示数据。
- 登录、远控、下载与安装均为界面模拟。请使用示例输入。演示版本号和安装包大小不对应实际发行包。
- [界面与源码对照](docs/components.md)列出客户端脚本、样式和资源的位置。正式应用由 [Chenova-Oreach](https://github.com/chenming0v0/Chenova-Oreach) 维护，原生安装器由 [Chenova-Installer](https://github.com/chenming0v0/Chenova-Installer) 维护。
- [MoFo-Remote](https://github.com/chenming0v0/MoFo-Remote) 将这里的设计作为子模块保存。需要查看由客户端源码生成的预览时，请使用超仓的 [design-preview](https://github.com/chenming0v0/MoFo-Remote/tree/main/design-preview)。

## 离线检查

在本仓库根目录用 Node.js 运行以下命令，检查页面引用、场景切换和交互状态。

```sh
node --test scripts/prototype.test.cjs
```

项目代码采用 [AGPL-3.0](LICENSE)。
