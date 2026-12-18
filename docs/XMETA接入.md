# XMETA 与 WebRTC 联机

这个入口用于 B 站 Toy 环境。玩家在联机大厅主动授权。XMETA 提供房间发现和连接信息交换，房主浏览器运行对局规则，其他玩家通过 WebRTC 数据通道发送操作。独立部署 Node.js 房间服务可参阅[另一种联机方式](联机服务部署.md)。

## 用自己的作品构建

工程不含原发布者的作品标识、授权票据或账号配置。为你的作品准备两个公开参数。

| 构建变量 | 填写内容 |
| --- | --- |
| `XMETA_CLIENT_ID` | 该作品的公开客户端标识，以 `xmeta_` 开头 |
| `TOY_SLUG` | 该作品在 Toy 页面路径中的标识，只填标识本身 |

这两个值都会写入浏览器脚本。不要填写密钥、授权码、Cookie 或访问令牌。以下均为格式示例，请换成实际值。构建工具读取当前终端的环境变量。

### Windows PowerShell

```powershell
$env:XMETA_CLIENT_ID = 'xmeta_REPLACE_ME'
$env:TOY_SLUG = 'REPLACE_ME'
npm run build:xmeta
```

### macOS 或 Linux

```sh
XMETA_CLIENT_ID=xmeta_REPLACE_ME TOY_SLUG=REPLACE_ME npm run build:xmeta
```

输出位于 `dist-xmeta/` 和 `terra-xmeta.zip`。两项都留空时可预览单机玩法，进入联机大厅会显示配置说明。只填一项或格式不符时构建会报错。修改配置后需重新构建。

如果作品认领流程需要在页面内嵌验证标签，可先用 `npm run build:solo` 生成自己的单机包，再执行 `npm run xmeta:claim -- terra-solo.zip`，按提示输入完整的 `<meta name="xmeta-verify" ...>` 标签。工具只在本地生成 `terra-verify.zip`，不会修改输入文件或上传作品。使用该包完成对应作品的验证后，用正式参数重新构建。请勿把含验证信息的包提交到仓库。

## 连接与排查

1. `src/xmeta-client.js` 在准备授权时调用 [Toy SDK 加载器](../src/toy-sdk.js)。`src/xmeta.js` 借助 `toy.navigate` 打开授权页面，返回后与 `https://www.oxth.com:8443` 交换票据。运行环境需允许相关网络请求及本地存储。访问令牌只在内存中保存。若授权返回后仍提示登录，请检查页面路径是否以 `/toy/<TOY_SLUG>/` 开头，并确认两个构建变量来自同一作品。
2. 房主创建房间并保持页面打开，访客刷新大厅后加入。房间和席位信息会在大厅公开。房主可见完整对局数据，请与信任的玩家联机。
3. `src/xmeta-rooms.js` 负责大厅、信令和直连。当前没有配置 STUN 或 TURN，部分网络无法直连。可先在能互通的局域网内测试。房主关闭或刷新页面会结束房间。刷新后需重新授权。
4. 若需要验证实际接入，请在自己的作品环境中用两个账号检查授权返回、发现房间、加入及双方行动。还要确认平台允许加载 Toy SDK、访问 XMETA 并使用 WebRTC。

## 投币皮肤与联机

投币外观通过 Toy SDK 单独核验，无需登录 XMETA。普通网页、纯单机和 XMETA 版本都保留免费预览和默认外观。在支持该功能的 Toy 环境中，查看投币外观时会查询本作品作者近一年的投稿和当前玩家的投币记录。往期稿件可以输入 BV 号或视频链接。打开视频需要玩家点击，回到游戏后会重新核验。没有平台支持或核验失败时，仍可用默认外观游玩。

[投币核验](../src/coin-skin.js)只把玩家选择的稿件 BV 号写入本地偏好。再次进入游戏时需要重新核验。装备状态、稿件 BV 号和互动记录均不进入对局存档、联机房间或 XMETA 大厅。发布者无需在源码中填写账号、视频地址或 UID。

## 本地回归

安装依赖后执行 `node --test tests/xmeta.mjs tests/coin-skin.mjs`，可在本地检查未配置时的行为、SDK 共用与重试、登录返回、投币回执和换装。

安装 Chrome 或 Chromium 后运行 `npm run test:xmeta` 和 `npm run test:webrtc`。若浏览器安装在自定义位置，请把 `CHROME` 设为可执行文件的路径。第一项单独构建到 `.test-build/xmeta/`，使用测试标识和模拟的 Toy 与 XMETA 服务。第二项在浏览器中验证 WebRTC 数据通道。这些检查无需生产凭证。正式平台的授权、投币回执和公网连通性需在实际环境中验证。
