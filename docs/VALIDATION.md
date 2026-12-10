# v0.7.0 验证报告

## 本次实际执行

- rules：16 组，包括 60 局固定种子完整基础/河流对局，通过。
- assets：34 个 ID、33 个原始 SVG、五色米宝、原始哈希，通过。
- network：52 种合法人数配置、混合与全远程、房主观战、满员、互认证、规则与版本、重连恢复，通过（模拟 PeerJS）。
- transport：EMQX MQTT.js 和 GoEasy SDK 的确定性模拟，使用真实 WebCrypto P-256 ECDH / HKDF / AES-GCM；邀请链接/代码、三人房间开局与落子、公开牌库隔离、18 KB 中文消息分片、重放拒绝、重连和房主恢复，通过。另测试 LAN 信令码签名校验与篡改拒绝、五种邀请模式和自定义工厂。
- ai：9 组，通过。
- engine：8 组，通过。
- runtime：经典脚本加载次序、Worker 处理器 VM、合法联合动作，通过。
- session：会话缓存、9 门课程/13 个检查点、旧存档、教学隔离、2–5 全电脑调度，通过。
- 原 CSS、棋盘渲染、规则引擎、AI、存储及全部素材逐字节比对不变。
- 所有修改的 JS 语法检查通过。新增网络控件复用原生表单和原 CSS。

初次串行 npm test 在 runtime VM 中缺失 TextEncoder；补充标准 Web API 模拟环境后 runtime、session 和修改后的 transport 单独重跑均通过。所有测试套件已实际通过，但不把第一次失败的串行命令记作整体成功。

## 尚未验证

真实 EMQX/GoEasy 应用与凭证、SDK 下载和本地构建脚本、真实公网 PeerJS、真实浏览器局域网 ICE、手机锁屏与跨运营商切网、本版页面实机截图、长期负载和安全审计。新云中继与 LAN 不是生产实网认证；上线前按 NETWORK.md 验收。第三方 SDK 分发物未内置，需要可达 CDN 或本地安装。


以上为 v0.7.0 历史验证记录，不代表新版。v0.7.1 验证见下文。

## v0.7.1 本次验证

- Node.js 22.16.0：完整 `npm test`（10 个套件）通过，包括 60 个固定种子完整对局、52 种人数配置、模拟网络、两种云中继的加密分片和重放、恢复、AI、9 门课程/13 个检查点、SDK 文件 SHA-256、CSV 生成及回退。
- Chromium 内联页面测试（将本地 HTML/CSS/JS 内联以验证 DOM 逻辑）：首次界面、人机开局、落子、双语切换、恢复入口、教学、默认 PeerJS、邀请专用入口、390px 窄屏、无未捕获脚本异常。此测试不是实际 file:// 或公网托管访问测试。
- `npm run build`：离线构建，验证静态资源引用、原始 SDK 哈希、许可文件、安全替换和无 GoEasy 再分发文件。
- GitHub Actions YAML 解析检查；真实 GitHub runner、Pages 发布、Release 上传及真实公网 PeerJS / TURN / MQTT / GoEasy 尚未执行。
- 本环境的 Chromium 管理策略禁止 `file://` 与 localhost 正常导航，因此不能将内联检查视为完整的真实浏览器部署验收；上线前应以正式 ZIP 的 file:// 和 HTTPS 网站验证资源加载、AI Worker、浏览器持久存储、手机操作及真实跨网联机。
- P2P 使用 WebRTC DTLS 加原有 HMAC 邀请验证，未新增自行实现的密码算法，也未宣称抵御恶意信令中间人。应用层云传输加密保持原实现。
