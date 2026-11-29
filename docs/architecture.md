# 架构说明

## 1. 进程与职责

```
Electron main (Node)
├─ BrowserWindow：透明 / 无边框 / 置顶 / 点击穿透
├─ 本地 HTTP API：127.0.0.1:47821（可配置，占用自动 +1）
├─ 状态存储：userData/state.json（M3 迁移 SQLite）
├─ 事件日志：userData/events.jsonl
├─ 宠物目录：userData/pets/<pet-id>/
└─ IPC：settings / pet:event / window 控制

Renderer (React + Vite)
├─ MediaPipe GestureRecognizer（VIDEO 模式，15fps）
├─ 手势去抖 + 冷却
├─ 情绪状态机
└─ 宠物渲染（M1 SVG 占位 → M2 Live2D）
```

主进程不碰摄像头和推理；渲染进程不碰文件系统。所有持久化走 IPC 或本地 API。

## 2. 关键决策

| 决策 | 选择 | 理由 |
|---|---|---|
| 桌面壳 | Electron | 透明窗口、点击穿透、托盘、摄像头权限在 Windows 上最成熟 |
| 手势 | MediaPipe GestureRecognizer | 现成 7 类手势，CPU 可跑，无需训练 |
| 渲染 | Canvas/WebGL（Live2D） | 后续换模型不动主流程 |
| 本地通信 | HTTP + IPC | HTTP 给外部工具/插件，IPC 给界面 |
| 存储 | JSON → SQLite | M1 先跑通，M3 有复杂查询再迁移 |
| 生产加载 | 本地 HTTP 而非 `file://` | `http://127.0.0.1` 是可信来源，摄像头权限稳定 |
| 宠物格式 | PetPack v1 | 上传/分享/AI 生成共用一套契约 |

## 3. 手势管线

```
getUserMedia(640x480)
  → 每 66ms 抽一帧（15fps，足够）
  → GestureRecognizer.recognizeForVideo
  → 置信度过滤（默认 ≥ 0.6）
  → 稳定性缓冲：连续 5 帧同类才算一次
  → 全局最小间隔 600ms
  → 状态机（每手势冷却默认 3s）
  → 情绪动画
```

三层防误触：**置信度** + **连续帧** + **冷却**。缺一层都会出现「手一抬就疯狂触发」。

性能预算：推理 ≤ 20ms/帧，渲染 60fps，两者不在同一循环里互相阻塞。

## 4. 情绪 / 记忆 / 成长

### 数据模型（M3 落 SQLite）

```sql
pet(id, pack_id, name, level, exp, affection, energy, mood, created_at)
interaction(id, pet_id, gesture, reaction, confidence, ts)
memory(id, pet_id, kind, content, weight, last_seen, expires_at)
settings(key, value)
```

### 规则

- **情绪**：`mood ∈ [-100, 100]` + `energy ∈ [0, 100]`。互动改变 mood，时间衰减，低能量进入 sleepy。
- **记忆**：只保留最近 N 条 + 按天衰减；提供「遗忘」能力，避免无限增长。
- **成长**：经验递增但收益递减；等级解锁动作/装饰，不影响核心交互。
- **开关语义**：关闭 = 不计算、不写入、不展示。不是只隐藏 UI。

## 5. 本地 API 安全

- 只绑定 `127.0.0.1`，不监听 `0.0.0.0`。
- 除 `/api/health` 外强制 `x-api-token`，token 每次安装生成。
- 所有文件路径 `path.resolve` 后校验前缀，拒绝目录穿越。
- 请求体上限 1 MB。
- 静态资源只服务 `dist/`，SPA 回退到 `index.html`。

## 6. 扩展点

| 扩展点 | 现状 | 规划 |
|---|---|---|
| 宠物包 | 目录安装 | zip + 签名 + 版本兼容检查 |
| 渲染引擎 | SVG | `engine` 字段分发：live2d / rive / sprite |
| AI 生成 | 无 | `PetGenerator` 插件接口，先做模板换皮 |
| 社区 | 无 | GitHub registry.json + Releases |
| 插件 | 无 | 后续开放本地 API + 事件订阅 |

## 7. 目录约定

```
electron/     主进程（CommonJS，Electron 直接加载，无需编译）
src/          渲染进程（TypeScript）
src/lib/      跨层类型与契约
scripts/      构建辅助与自检
public/       运行时资源（模型、wasm，不入 git）
docs/         产品与架构文档
```

## 8. 后续需要补的技术债

- 打包与自动更新（electron-builder / squirrel）。
- 崩溃与日志收集（本地日志 + 可选匿名上报）。
- 多显示器与 DPI 缩放下的窗口定位。
- 摄像头设备热插拔与占用冲突处理。
- 模型下载的断点续传与完整性校验。
