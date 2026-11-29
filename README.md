# Gesture Pet

隔空手势驱动的 Windows 桌面宠物。对着摄像头比手势，毛茸茸的小猫会用情绪和动作回应你。

> 当前是 **M1 垂直切片**：MediaPipe 手势识别 + 一只占位小猫 + 透明置顶窗口 + 本地 API。
> 美术占位是 SVG，正式版会替换为 Live2D / 3D 模型（参考图风格：拟真毛茸茸幼猫）。

## 快速开始

```bash
npm install        # 安装依赖，并自动把 MediaPipe wasm 复制到 public/wasm
npm run fetch:model # 下载手势模型到 public/models（约 8 MB）
npm run dev        # 启动 Vite + Electron
```

首次启动会弹出摄像头权限，允许后站在摄像头前 40–80cm，手势保持 0.5 秒左右。

生产模式验证：

```bash
npm run preview    # 构建产物 + Electron（通过本地 HTTP 端口加载，摄像头可用）
```

## 手势 → 反应

| 手势 | 反应 |
|---|---|
| 张开手掌 | 开心、摇尾巴 |
| 握拳 | 害怕、缩起来 |
| 比心 (🤟 ILoveYou) | 爱心、转圈 |
| 比耶 | 想玩、蹦跳 |
| 点赞 | 被夸、冒星星 |
| 点踩 | 委屈、掉眼泪 |
| 指向 | 好奇、歪头 |
| 捏合（拇指+食指） | 凑近看看 |
| OK | 收到、开心 |
| 数字 1 | 好奇 |
| 数字 2 | 比个二、想玩 |
| 数字 3 | 打招呼 |
| 摇滚 🤘 | 蹦跳 |
| 手枪 / 六 / 数字四 | 玩、打招呼、好奇 |
| 向下指 | 好奇 |
| 左右挥 / 推掌 / 挥手 | 玩、受惊、打招呼 |

前 7 个来自 MediaPipe 模型，其余在 21 个关键点上做规则 + 轨迹判定（静态手势看手指伸直角度和捏合距离，动态手势看 0.7 秒内的轨迹）。一共 **21 种**，完整列表在 `src/lib/presets.ts`。

调试面板里提供「手动测试」按钮，不接摄像头也能看动画；面板还会显示每根手指的伸直状态和捏合距离，方便调阈值。

## 界面

- **桌宠窗**：透明置顶，只有宠物和状态。顶栏 `▤` 打开管理界面，`⚙` 展开调试面板。
- **管理窗**：启动时自动打开，包含「我的宠物 / 发现 / 设置 / 关于」四页。关闭窗口会隐藏到托盘，程序继续运行。
- **调试面板**：摄像头预览、实时手势、手动测试按钮、功能开关、最近互动记录。
- **宠物**：内置「麻薯」（7 段生成视频：待机呼吸、歪头、挥爪、蜷缩睡觉、吃饭、玩毛线、纸箱待机）和「橘子」（循环视频），在右侧列表点一下即时切换，桌宠同步更新。
- **桌面**：桌宠尺寸（70%–140%）、音效 / 震动开关、自动串演（开关 + 间隔）、音量与语音包、四种状态（待机 / 被抚摸 / 开心 / 睡觉）预览。
- **语音包**：内置「电子音 / 柔和音」两套合成音，也可以导入自己的音频包（格式见 `docs/voicepack-spec.md`），按状态播放。
- **手势校准**：按提示做「张开手掌 / 握拳 / 捏合」三个动作，自动算出适合你的伸直角度、捏合距离和食指伸展阈值。
- **配置流程**：选择宠物 → 选择手势（21 种）→ 选择反馈（4 种状态）→ 预览测试 → 保存，内置「默认 / 粘人 / 高冷 / 活泼」四套模板，也支持上传 4 张图片做自定义宠物。

## 快捷键

| 快捷键 | 作用 |
|---|---|
| `Ctrl+Alt+P` | 切换点击穿透（宠物不挡鼠标） |
| `Ctrl+Alt+Q` | 退出 |

## 托盘与常驻

关闭窗口只是隐藏，程序继续在托盘运行：

- 单击托盘图标：显示桌宠
- 右键菜单：显示桌宠 / 管理界面 / 点击穿透 / 开机自启 / 退出
- 真正退出用托盘菜单的「退出」或 `Ctrl+Alt+Q`

## 本地 API

应用启动后监听 `127.0.0.1:47821`（被占用会自动顺延），用于后续的模型上传、插件和社区集成。

```bash
curl http://127.0.0.1:47821/api/health
```

除 `/api/health` 外都需要 `x-api-token` 请求头。Token 路径会打印在启动日志里，也可以在
`%APPDATA%/gesture-pet/api-token.txt` 找到。

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/health` | 探活，公开 |
| GET | `/api/settings` | 读取设置（含功能开关） |
| PUT | `/api/settings` | 局部更新设置 |
| GET | `/api/pets` | 已安装宠物列表 |
| POST | `/api/pets/install` | `{ "sourcePath": "D:/pets/mochi" }` 安装宠物包 |
| DELETE | `/api/pets/:id` | 卸载 |
| POST | `/api/events` | 上报互动事件 |

自检脚本：`npm run test:api`

## 目录结构

```
gesture-pet/
├─ electron/         主进程：窗口、托盘、本地 API、设置持久化
├─ src/
│  ├─ gesture/       MediaPipe 封装 + 去抖 + 冷却
│  ├─ pet/           情绪状态机 + 占位宠物渲染
│  ├─ components/    调试面板
│  └─ lib/           类型与契约
├─ scripts/          wasm 复制、模型下载、API 自检
├─ public/           模型与 wasm（不入 git）
└─ docs/             PRD、架构、PetPack 规范
```

## 设计文档

- [docs/prd.md](docs/prd.md) — 产品需求与里程碑
- [docs/architecture.md](docs/architecture.md) — 架构与技术决策
- [docs/petpack-spec.md](docs/petpack-spec.md) — 宠物包格式（分享 / 上传 / AI 生成的基础）

## 参与贡献

- [CONTRIBUTING.md](CONTRIBUTING.md) — 开发环境、分支规范、提交约定
- [SECURITY.md](SECURITY.md) — 安全问题如何私下报告
- [ASSETS-LICENSE.md](ASSETS-LICENSE.md) — 代码与宠物素材的许可边界
- 功能建议、Bug、宠物投稿都有对应的 Issue 模板

## 常见问题

**Electron 没装上 / `electron.exe` 不存在**

`npm install` 时 Electron 二进制可能因网络或 npm 可选依赖 bug 失败。用内置脚本补装：

```powershell
npm run fix:electron
```

脚本会从 npmmirror 下载对应版本并解压到 `node_modules/electron/dist`。

**摄像头打不开**

- 检查 Windows 设置 → 隐私 → 摄像头，允许桌面应用访问。
- 生产模式必须通过本地端口加载（`npm run preview`），直接开 `file://` 拿不到摄像头。
- 摄像头被会议软件占用时，先关掉占用方再点「开启摄像头」。

**识别不稳定**

- 手离摄像头 40–80cm，正面光，背景别太乱。
- 调试面板可看到实时 fps 与置信度；必要时调低 `minConfidence`。

## 已知限制（M1）

- 宠物是 SVG 占位，不是最终美术。
- 记忆用 `events.jsonl` 追加，成长/情绪是简化模型；SQLite 迁移在 M3。
- 模型上传只接受**目录**，zip 解压与安全校验在 M2。
- 未做打包（installer）、托盘、开机自启，M4 处理。
- 识别依赖光照和距离，逆光/太远会掉帧。
