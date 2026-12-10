<div align="center">
  <img src="assets/logo.svg" width="240" alt="小小卡卡颂 · Carcassonne Lite">
  <h1>小小卡卡颂</h1>
  <p>Carcassonne Lite · 轻量、开源、无需安装的非官方卡卡颂网页游戏</p>

  <a href="https://github.com/Rulakas/CarcassonneLite/stargazers"><img src="https://img.shields.io/github/stars/Rulakas/CarcassonneLite?style=flat-square" alt="Stars"></a>
  <a href="https://github.com/Rulakas/CarcassonneLite/releases/latest"><img src="https://img.shields.io/github/v/release/Rulakas/CarcassonneLite?style=flat-square" alt="Release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/code%20license-MIT-green?style=flat-square" alt="Code MIT"></a>
  <a href="https://github.com/Rulakas/CarcassonneLite/actions/workflows/ci.yml"><img src="https://github.com/Rulakas/CarcassonneLite/actions/workflows/ci.yml/badge.svg" alt="CI"></a>

  <p><a href="https://rulakas.github.io/CarcassonneLite/"><strong>在线试玩</strong></a> · <a href="https://github.com/Rulakas/CarcassonneLite/releases/latest"><strong>下载游戏</strong></a> · <a href="docs/DEPLOYMENT.md">自行部署</a> · <a href="README.en.md">English</a></p>
</div>

<!-- 游戏截图：待补充 -->

## 特色

- 2–5 人游戏：人机、本地多人、好友联机及混合对局。
- P2P联机，好友点击邀请即可加入；支持局域网与高级联机方式。
- 基础版、河流 I、AI 对手、交互教学、自动存档。
- 中文 / English；原生 HTML、CSS、JavaScript，无前端框架。
- 完整离线游戏，无需安装或自建后端。

## 快速开始

**在线：** 打开 [游戏页面](https://rulakas.github.io/CarcassonneLite/)，选择游戏模式。

**离线：** 从 [Releases](https://github.com/Rulakas/CarcassonneLite/releases/latest) 下载 `CarcassonneLite-vX.Y.Z.zip`（不是 Source code），完整解压后打开 `index.html`。本地游戏不需要网络；好友联机推荐 HTTPS 或 localhost。

**好友：** 创建房间，复制邀请链接，等待好友加入。仅向可信好友分享邀请。P2P 穿透不保证成功，详见[联机指南](docs/NETWORK.md)。

## 开发与部署

源码可直接打开 `index.html`；推荐通过静态 HTTP 服务预览（例如 `python -m http.server 8000`）。Node.js 22 用于测试和构建：

```sh
npm ci
npm test
npm run build
```

构建生成 `dist/`。Fork 后启用 Actions 和 Pages，手动运行 Release and Pages 即可部署。正式 Tag 自动生成离线 ZIP、SHA-256、Release Notes 和 Pages 站点。

[部署与发行](docs/DEPLOYMENT.md) · [架构](docs/ARCHITECTURE.md) · [联机](docs/NETWORK.md) · [扩展](docs/EXTENDING.md) · [翻译](docs/I18N.md)

欢迎 Issue、PR 和翻译贡献。请避免上传邀请、凭证或私有房主存档。

## 许可

程序：[MIT](LICENSE)（Rulakas）；地块及米宝等美术：[CC BY-SA 4.0](assets/LICENSE.md)（Mliu92、Rulakas）。第三方SDK独立许可，见 [vendor notices](js/vendor/THIRD-PARTY.txt)。Logo 为项目提供的原文件；本项目与原桌游权利人无官方关联。

生成式人工智能披露：html编写样式、js程序实现由LLM完成。

<div align="center">喜欢小小卡卡颂？欢迎 Star ⭐</div>
