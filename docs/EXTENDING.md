# v0.5 扩展接口

目前实际支持基础版、河流 I 和标准规则附加地块。特殊计分、特殊米宝、额外回合等新机制尚未实现；不得把它们伪装成标准地块。保留声明式扩展的原有格式，不引入可执行的不受信任插件。

## 添加标准地块

参考 `examples/standard-tile-pack.json`。通过 `CC.extensions.register(definition)` 注册（ID 唯一；计分规则为 standard；边与端口、锚点、城市关联及本地素材路径经过校验）。使用 `CC.rules.makeGame(players, river, random, {packs:[id]})` 开局，或者导入包含 `packDefinitions` 的公开局面。现有原始 HTML 没有新增 DLC 选择器。多包和局面导入通过事务校验：若任何包或局面不合法，则回滚此次新注册内容。目录变动令旋转、匹配和对称缓存失效。

## 未来特殊机制

`js/core/` 管理几何、连通、计分和公开信息；`rules.js` 管理回合。新增规则时需要实现真实的资源类型、占领权重、动作和计分，并同步扩展公开信息契约、序列化、UI、联机和 Worker。AI 评估模块可按项目、资源、控制权分别扩展。

`CC.search.registerAdapter(id, adapter)` 是供可信开发代码使用的搜索适配接口（参见 ai-search.js 的 standardAdapter 和 engine.test.cjs 的独立动作类型测试）。搜索调度可独立于标准地块动作复用。浏览器游戏本身仍使用标准规则控制器；注册搜索适配器不等于已完成特殊 DLC 的完整游戏支持。

新增内容务必覆盖 2–5 人、回合与资源守恒、真实计分、公开牌库、Worker 注册与状态迁移测试。

## v0.6 教学扩展

可信开发者可新增一个经典脚本，在 `js/tutorial.js` 之后注册：`CC.tutorial.register({id,title,description,requires:['pack-id'],steps:[...]})`。课程会自动出现在菜单。每个步骤包含 `text`、`hint`、`goal`（place/finish/claim/score/end）与 `setup`；可选 `featureType`、`scoreDelta`。`setup` 支持 `river`、`packs`、`current`、`moves`（每项 current/place/feature）、`finalCurrent`、`phase:'claim'`、`place`、`shortDeck`（教学专用有限牌库）。参考 `js/tutorials/base.js`。所有动作通过真实规则执行，不允许数据定义任意可执行代码。新增课程应验证所有检查点可恢复且目标可达；特殊机制仍须先实现对应规则适配。
