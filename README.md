# 泰拉争霸 · Arknights Terra Conquest

《明日方舟》非官方同人六角战棋。游戏使用 JavaScript、Three.js 和 Web Audio，支持单机、独立房间服务器联机、XMETA 配合 WebRTC 直连。两种联机方式共用战棋规则，分别构建前端。

> [!IMPORTANT]
> **版权素材说明**
>
> 本仓库和配套源码压缩包已移除《明日方舟》的原版配乐、音效录音及原始美术素材。**如需这些素材，请自行寻找，并确认已获得相应的使用和分发授权。** 本项目不提供原始素材下载。
>
> 本版保留角色名称和自制的低多边形模型。原作角色形象等相关权利归相应权利人所有。项目的 [MIT 许可证](LICENSE) 仅适用于可授权的原创代码。

无需另找素材即可编译和游玩。游戏没有背景音乐，界面、战斗和地图环境音效由 Web Audio 实时合成，可在游戏中调节音量或静音。

## 第一次运行

安装 Node.js 22.12 或更高版本和 npm。在包含 `package.json` 的目录中执行以下命令。

```sh
npm ci
npm run dev
```

浏览器需支持 WebGL 2。打开 [http://localhost:4173/](http://localhost:4173/)。可直接进行单人游戏，也可在两个标签页中分别创建和加入同一房间。`Ctrl+C` 停止服务。

`npm run dev` 会先构建网页再启动服务。修改前端后，另开终端执行 `npm run build` 并刷新页面。修改规则或服务端后，重新运行 `npm run dev` 以保持客户端和房间服务版本一致。服务重启会清空内存房间。

## 构建与联机

| 目标 | 命令 | 输出 | 适用场景 |
| --- | --- | --- | --- |
| 常规网页 | `npm run build` | `dist/`、`terra-web.zip` | 用 `npm start` 在同一端口提供游戏与房间接口 |
| 独立后端 | `npm run build:server` | `terra-server.zip` | 将房间服务与网页分开部署 |
| XMETA 网页 | `npm run build:xmeta` | `dist-xmeta/`、`terra-xmeta.zip` | Toy 授权、房间发现与 WebRTC 直连 |
| 纯单机网页 | `npm run build:solo` | `dist-solo/`、`terra-solo.zip` | 离线游玩，移除联机入口 |

- **自建服务**默认使用同源的 `/drift-api`。异地部署时，在构建前端时设置 `DUEL_URL`，启动服务端时设置 `ALLOWED_ORIGIN`。详见[联机服务部署](docs/联机服务部署.md)。
- **XMETA 联机**由房主浏览器运行对局，需在构建时填写自己作品的 `XMETA_CLIENT_ID` 和 `TOY_SLUG`。未配置时会显示接入提示。详见[XMETA 接入与测试](docs/XMETA接入.md)。
- **海嗣基地换肤**可以在图鉴中预览。装备与恢复投币外观时，游戏在支持的 Toy 环境中按需调用平台 SDK。普通单机对战及基础外观不依赖该服务。

## 从哪里开始修改

| 想改什么 | 主要文件 |
| --- | --- |
| 阵营、棋子属性、技能、战术牌 | `src/roster.js`、`src/skills.js`、`src/tactical-cards.js`、`src/spells.js` |
| 编队、电脑牌组和决策 | `src/loadout.js`、`src/formations.js`、`src/ai.js`、`src/ai/` |
| 地图、六角格、战斗与经济 | `src/rules.js`、`src/rules/`、`src/terrain.js` |
| 海嗣围剿 | `src/raid.js` |
| 菜单、界面、镜头与模型 | `src/main.js`、`src/ui.js`、`src/*.css`、`src/view.js`、`src/models/` |
| 动作时间、战斗特效与换肤 | `src/fx/`、`src/effects.js`、`src/coin-skin.js`、`src/skin-panel.js` |
| 合成音效与音量 | `src/sound.js`、`src/audio/` |
| 联机规则与两种传输方式 | `src/rooms.js`、`server.mjs`、`src/client.js`、`src/xmeta*.js` |
| 存档、构建和自动化测试 | `src/persist.js`、`tools/`、`tests/` |

例如，要调整棋子费用，可先在 `src/roster.js` 搜索显示名并修改对应费用，保留内部 ID 以兼容现有编队。然后执行 `npm run docs:roster` 重新生成[棋子与战术速查](docs/敌人参考.md)，执行 `npm test` 检查规则，最后重新构建并在游戏中试一局。更改技能效果时，同步更新技能描述与对应测试。

## 验证修改

`npm test` 执行 Node.js 测试。下列命令可按需单独运行。浏览器测试需要本机安装 Chrome 或 Chromium，若未被自动找到，请用环境变量 `CHROME` 指向浏览器可执行文件。测试生成的报告位于 `reports/`。

| 先执行 | 再执行 | 检查范围 |
| --- | --- | --- |
| `npm run build` | `npm run test:lineup`、`npm run test:sound` | 阵容、地图、音效合成、音量保存和静音 |
| `npm run build:server` | `npm run test:server` | 解压并启动独立房间服务，验证房间和回合 |
| `npm run build:solo` | `npm run test:solo`、`npm run test:skin` | 四种单机玩法、读档和模拟 SDK 下的换肤交互 |
| `npm ci` | `npm run test:xmeta`、`npm run test:webrtc` | 使用本地模拟服务和真实浏览器数据通道，无需实际账号 |

## 署名和使用范围

- 本项目为爱好者制作的非官方同人作品。原作《明日方舟》的名称、角色形象、世界观及相关内容归上海鹰角网络科技有限公司和相应权利人所有。敌方单位资料参考 [PRTS Wiki](https://prts.wiki/w/敌人一览)。
- 本项目可授权的原创代码使用 [MIT](LICENSE)，署名为 Terra Conquest contributors。请保留许可证及版权声明。原作名称、角色造型及其他第三方内容不在本项目的 MIT 授权范围内。
- 第三方依赖各自保留其许可证。Three.js、fflate 和 esbuild 使用 MIT，playwright-core 使用 Apache-2.0。`npm ci` 后可在相应依赖目录查看许可证。前端构建会将本项目和运行库的许可证写入 `index.html` 注释。
