# 自定义联机适配器接口

不需要修改规则、AI、session.js、棋盘或样式。将实现放在 `js/custom-transports.js` 或在此处加载本地实现。不能在邀请中携带并执行远程 JavaScript；所有设备必须事先安装同名适配器。

```js
CC.transport.register('my-server', async context => {
  // context.host: boolean
  // context.roomId / context.invite: 32 位十六进制字符串
  // context.network.params: JSON 对象（设置、邀请传入）
  // context.onManualUpdate(): 可通知 UI
  return new MyPeer(context);
});
```

设置中选「其他自定义方案」，填适配器 ID `my-server` 与 JSON 参数，例如 `{"url":"wss://your-server.example/ws"}`。邀请会自动携带 ID 和 JSON 参数。不要放管理密钥。此版本只提供接口，不包含自建服务器或远程代码执行功能。

## Peer-like 契约

工厂可以返回 Promise，必须在 Room 绑定事件后再异步发出事件（例如 `setTimeout(...,0)`）。可继承 `CC.transport.Events`。

- `.on(event, handler)`：事件注册。
- `open`：服务连接与订阅已就绪；每次恢复可再次触发。
- `connection(conn)`：房主收到入站虚拟连接；在其 data 事件之前发出。
- `disconnected`：服务失联；对应连接按情况关闭。
- `error(Error)`：错误。
- `.connect(peerId, options)`：客人创建连接并返回 Connection；peerId 为旧协议兼容标识 `cc-lite4-<roomId>`，可自行映射。
- `.disconnected`、`.destroyed`、`.reconnect()`、`.destroy()`：生命周期，destroy 必须清理连接和监听。

Connection：
- `.open: boolean`、`.on('open'|'data'|'close'|'error', handler)`。
- `.send(object)`：发送 JSON 兼容对象；同步抛出立即错误，异步错误触发 error；在 open 后才可发送。
- `.close()`：幂等关闭，并触发 close；必要时通知另一端。
- 可选 `.dataChannel.bufferedAmount`。
- 可靠有序传递，能容纳最大 512 KiB 的应用消息；必要时分包。Room 已有认证、版本、请求 ID 和完整快照逻辑；适配器负责连接身份隔离、机密性、传输完整性、防重放和资源上限。若使用自建消息中继，可参考 RelayPeer + 自定义 Bus（`.on('ready'|'down'|'message'|'error')`、`.send(address,string): Promise`、`.close()`、`.chunk`）；必须保证 ready 在订阅完成后再发出。

服务器权威模式不属于当前传输接口：当前 Room 的房主浏览器仍为唯一权威。如果需要服务器执行规则，则应另行实现 Session 接口；无需改变棋盘 UI。
