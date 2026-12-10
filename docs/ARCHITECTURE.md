# v0.7.1 架构

无构建的经典脚本，使用 CC 命名空间。地块/扩展 → core → rules → AI/search/scenario → 会话与传输 → UI。基础规则和 lite0.5 AI 原字节保持不变。

- `CC.session.create(config, network)`：按人数返回本地或联机会话，`connect()` 负责联机初始化；`join(code,name,network)`、`recover(record,name,network)`、`restore(raw)`、`fromScenario(raw)`、`tutorial(id)` 返回统一 Session。
- Session 提供 `getState()`（公开快照，按权威版本缓存）、`getSeats()`、`canAct()`、`getLegalActions()`（按快照和权限缓存）、`dispatch(action)`、`subscribe(fn)`（返回退订函数）、`start()`、`exportScenario()`、`close()`。调用方不得修改返回快照。AI 使用原子联合动作；单一搜索队列避免过期任务提交及 Worker/主线程并发搜索，已有 Worker 模块不改算法。全 AI 提供 `setPaused`、`step`、`delay`。
- `CC.Room` 管理权威房主、身份认证、固定座位、快照和操作确认。房主不必占座，远程玩家的权限由连接与座位绑定。传输由 CC.transport 统一适配，默认 PeerJS / P2P，可选 GoEasy、PeerJS、LAN 手动 WebRTC、自定义适配器。房主私有快照不会被广播；访客只收到公开状态和必要扩展定义。参见 NETWORK.md。
- `CC.BoardView`：固定逻辑坐标，CSS 背景网格，地块与合法位置分别按坐标复用；米宝变化只重建相应地块的覆盖层。视口变换与规则计算分离，requestAnimationFrame 合并视角绘制，Pointer Events 实现拖动与双指缩放。UI 通过会话订阅调度渲染，预览/计分/日志分别缓存。
- `CC.tutorial.register(course)` 注册声明式课程。教学使用正常规则引擎建立确定性检查点、验证目标并保存进度。小型末张牌教学可声明独立短牌库，不影响正常游戏。
- `CC.storage` 隔离本地棋局、设置、教程、房主恢复及访客标签页重连记录。版本 1 的本地存档、schema 1 公开局面保持兼容；应用层仍使用协议 4；新 CC7 邀请封装包含传输配置，旧版仅可手动使用兼容 PeerJS 连接。

现有 AI 搜索参数、预算、特征版本保持不变。完整 Training Lab 和特殊机制扩展未包含在本版中。


UI 新增模式预设和邀请专用入口；`js/sdk.js` 统一按需加载，`assets/i18n.csv` 为中文优先译文源，构建生成经典脚本字典。规则、AI、会话和协议格式不变。
