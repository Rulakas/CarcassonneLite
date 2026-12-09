# 联机配置与安全（v0.7.0）

## 默认 EMQX Serverless

1. 在 https://www.emqx.com/zh/cloud/serverless-mqtt 创建自己的 Serverless 实例，选择可用的大陆节点（如杭州），并核对免费额度、消费上限及长期不活跃停用规则。
2. 在实例控制台「访问控制 / 客户端认证」创建专用于游戏的用户名和密码。不要使用管理账号、API 密钥。可按需限制 ACL 至 `cc7/#`（按平台具体授权规则配置，需允许该命名空间内发布与订阅）。
3. 在游戏「设置 → 网络与联机」选择 EMQX Serverless，填写实例提供的 WSS 地址（例如 `wss://YOUR-INSTANCE:8084/mqtt`）、用户名与密码，保存。真实地址不是公共测试 broker。
4. 设置远程人数并创建房间；连接成功后复制邀请链接。好友打开同一版本网页，确认昵称并点「加入房间」。不必再次配置凭证。
5. MQTT 使用 clean session、QoS 1、retain false，游戏不依赖云端存档。云中继心跳间隔 60 秒，检测超时约 150 秒。中继丢失局面可通过快照重新同步。

官方： https://docs.emqx.com/zh/cloud/latest/create/serverless.html
JavaScript： https://docs.emqx.com/zh/cloud/latest/connect_to_deployments/js_sdk.html

## GoEasy

在 https://www.goeasy.io/ 创建应用，取得对应节点的 Common Key（双向收发）。选择 GoEasy 并填写节点、Key，保存后与 EMQX 使用相同邀请流程。使用 PubSub，非 IM。消息 QoS 0，不依赖离线补发；加密消息保守按 1000 字符载荷分片，实际平台消息限制、计数和网络吞吐需实测。GoEasy SDK 可能在同一页面复用实例，切换不同应用 Key 后如不能连接请刷新页面。
官方 SDK：https://docs.goeasy.io/2.x/pubsub/sdk/sdk_initial
官方连接：https://docs.goeasy.io/2.x/pubsub/connection/connect

## PeerJS

沿用协议 4 的 PeerJS 1.5.5；可以留空使用公共信令，也可配置自己的信令服务器、STUN/TURN。新邀请包含信令配置，包括配置的客户端 TURN 凭证。旧 64 位邀请需要双方手动选择 PeerJS 和相同信令配置。跨运营商 NAT 穿透仍不保证。

## 局域网手动直连

1. 房主选择局域网手动直连，创建房间并复制邀请链接/代码。
2. 好友打开邀请并加入，复制自动生成的请求码给房主。
3. 房主点击「粘贴对方连接码」，粘贴请求码，然后复制应答码给对应好友。
4. 好友粘贴应答码，等待座位在线。逐一重复；全部远程座位在线后开局。
5. 断线后重新交换新请求码和应答码。手动信令等待时间约 5 分钟。无外部信令、STUN/TURN，要求同一可互通 LAN，且浏览器 WebRTC/ICE 能力可用。AP 隔离、mDNS 限制可能导致失败。房间邀请不等于已建立数据连接。

## SDK 与静态部署

本 ZIP 不内置第三方 SDK（当前环境无法下载并核验其发行物）。网页先尝试 `js/vendor/` 中本地 SDK，再尝试 CDN；本地游戏与局域网手动模式不加载 SDK。为提高大陆可靠性，建议部署者在可联网的开发电脑执行：

```sh
npm install --no-save --package-lock=false mqtt@5.10.4 peerjs@1.5.5 goeasy-lite@2.13.24 esbuild@0.25.0
npm run vendor
```

该辅助脚本将浏览器 SDK 构建/复制到 `js/vendor/`；部署完整静态目录即可，不需要 Node.js 后端。安装脚本与 CDN 尚未真实联网验证。请核对 SDK 分发来源和许可，不要分发未获授权的专有 SDK。也可手动放入相同版本的浏览器构建文件：`mqtt.min.js`、`peerjs.min.js`、`goeasy-lite.min.js`。GoEasy 需暴露 `globalThis.GoEasy`，MQTT 需暴露 `globalThis.mqtt`。

建议 HTTPS 静态站点或 localhost。通过 file:// 打开时，复制链接按钮回退为便携邀请代码；另一设备需要已经拥有网页文件。普通非 localhost HTTP 可能没有 WebCrypto，无法联机。

## 安全和恢复

邀请 CC7 包含 128 位房间 ID、128 位邀请秘密、联机方式及配置，经 Base64URL 编码（不是加密）。邀请链接将其放在 URL fragment，不随正常 HTTP 请求发送；页面读取后清除地址栏。不要公开任何邀请码；网页源码不内置账号。设置和恢复记录中保留连接凭证，浏览器本机必须可信。建议使用独立低权限账号，泄露后轮换凭证。

云传输使用 P-256 ECDH、邀请 HMAC 握手、HKDF 派生方向密钥、AES-GCM 加密和序列号防重放。仍要求房主、获邀玩家、网页和供应商 SDK 可信；持有邀请的人能建立自己的连接，持有云凭证的人能消耗额度，房间共享秘密不构成公开匹配所需的独立身份系统。云端可能留存短期加密消息或元数据，本项目不读取云历史。不要同时运行同一个恢复房间的两个房主。

房主完整存档保留在原有 localStorage，客人座位令牌保留在 sessionStorage。恢复房主和重新连接会使用记录中的联机配置，已开始游戏只允许原座位重连。房主关闭页面后对方通常在心跳超时后检测到断线；无需云持久化。原有规则、真实牌库与游戏 ID/epoch 校验保持不变。

## 实网验收

发布前验证中国移动/联通/电信跨网、5 个远程座位、手机切网/锁屏、完整对局、重连、分包、额度计数和云实例恢复。模拟 SDK 测试不等同于生产验证。
