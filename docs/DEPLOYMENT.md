# 部署与正式发行

仓库：https://github.com/Rulakas/CarcassonneLite

## 本地

Node.js 22 推荐。源码可直接打开，构建不访问互联网：
`npm ci` → `npm test` → `npm run build`。只提交源码与已固定、许可核实的 SDK，不提交 `dist/`。
`dist/` 是经哈希和资源检查的完整站点。可将它上传至任意静态托管。

## GitHub Pages

1. Fork 或提交至 main。
2. Settings → Pages → Build and deployment → GitHub Actions。
3. 在 Settings → Environments → github-pages 检查部署分支/标签规则，允许默认分支及稳定版本标签 `v*`（首次运行可先创建该环境）。确认 Actions 已启用；Actions → Release and Pages → Run workflow，选择默认分支。
4. 根据 Pages 部署结果访问站点。默认分支手动部署不创建 Release。

## 正式发行

PR/main 的 `ci.yml` 只测试和构建。正式 tag 的 `release.yml` 测试后构建一次，生成同一站点的离线包、SHA-256 和自动 Release Notes，再部署 Pages。只接受稳定的 `vX.Y.Z` 标签，必须匹配 package.json。

确保工作树干净、测试通过、版本提交位于主分支：

```sh
npm version patch
git push origin main --follow-tags
```

也可通过手动更新 package.json 和 lockfile、执行 `npm run i18n`、提交、创建匹配 tag 发布。不要覆盖已有 Release。标签创建权限应受保护。默认分支手动部署供 Fork 和必要恢复使用；旧版本发布不会被部署覆盖更新的稳定版本（检查已有稳定 Release）。若 Release 已成功但 Pages 失败，检查原因后从包含该版本的默认分支手动部署。

GitHub 自动说明主要依据 PR；建议使用 feature、enhancement、network、bug、docs、maintenance 标签。直接提交不保证完整出现在自动说明中，必要时在 Release 中补充摘要。
无需个人访问令牌，工作流使用仓库 GITHUB_TOKEN 和 Pages OIDC。首次部署之前必须启用 Pages。

## SDK

PeerJS 1.5.5 与 MQTT.js 5.10.4 是从原发行物校验复用的固定浏览器 SDK，带第三方 notices 和 SHA-256 清单。默认按需同源加载，备用 CDN 固定版本并校验 SRI。GoEasy 不随包分发，使用时尝试供应商官方 SDK；服务和可达性需实际验证。
