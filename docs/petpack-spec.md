# PetPack v1 规范

宠物包是 Gesture Pet 的唯一分发单位。上传、分享、AI 生成、社区商店，全部产出同一格式。

## 1. 目录结构

```
mochi/
├─ manifest.json         必须，包描述
├─ thumb.png             建议，列表预览（512×512，透明背景）
├─ model/                引擎资源（示例：Live2D）
│  ├─ mochi.model3.json
│  ├─ mochi.moc3
│  └─ textures/
└─ audio/                可选，音效
```

解压后必须满足：`manifest.json` 在包根目录，`entry` 指向真实存在的文件。

## 2. manifest.json

```jsonc
{
  "spec": "petpack/1",
  "id": "com.mochi.cat",
  "name": "麻薯",
  "version": "1.0.0",
  "author": "your-name",
  "description": "一只灰白色的毛茸茸小猫",
  "license": "CC-BY-NC-4.0",
  "engine": "live2d",
  "entry": "model/mochi.model3.json",
  "thumbnail": "thumb.png",
  "size": { "width": 512, "height": 512 },
  "minAppVersion": "0.2.0",
  "gestures": {
    "Open_Palm":  { "reaction": "happy",  "cooldown": 3000 },
    "Closed_Fist": { "reaction": "scared", "cooldown": 4000 },
    "ILoveYou":   { "reaction": "love",   "cooldown": 5000 }
  },
  "emotions": ["idle", "happy", "scared", "love", "sleepy"],
  "sha256": "e3b0c442...",
  "homepage": "https://example.com/mochi"
}
```

### 字段

| 字段 | 必填 | 规则 |
|---|---|---|
| `spec` | ✅ | 固定 `petpack/1` |
| `id` | ✅ | `^[a-z0-9][a-z0-9._-]{1,63}$`，全局唯一，建议反域名 |
| `name` | ✅ | 展示名，≤ 32 字符 |
| `version` | ✅ | SemVer |
| `author` | ✅ | 作者或团队名 |
| `license` | ✅ | SPDX 标识；未填拒绝安装（版权兜底） |
| `engine` | ✅ | `live2d` \| `rive` \| `sprite` \| `video` |
| `entry` | ✅ | 相对包根的入口文件 |
| `thumbnail` | ❌ | 相对路径，建议 512×512 |
| `size` | ❌ | 建议展示尺寸（逻辑像素） |
| `minAppVersion` | ❌ | 低于此版本的客户端拒绝安装 |
| `gestures` | ❌ | 手势 → 反应映射，缺省用内置 |
| `emotions` | ❌ | 支持的动画状态，供状态机降级 |
| `sha256` | ❌ | 包内容哈希，分发时校验 |
| `homepage` | ❌ | 作者主页/仓库 |

## 3. 校验规则（安装时）

1. `manifest.json` 可解析，`spec` 必须为 `petpack/1`。
2. `id` 匹配上述正则，且不能与已安装包重复（除非显式覆盖）。
3. `entry` 存在且在包内（不允许 `../`）。
4. `engine` 在客户端支持列表内。
5. `minAppVersion` ≤ 当前版本，否则提示升级。
6. `license` 非空。
7. 若有 `sha256`，校验失败即拒绝。

## 4. 版本与兼容

- 规范版本在 `spec` 里，不兼容变更递增主版本（`petpack/2`）。
- 客户端遇到未知 `spec` 一律拒绝，不做猜测解析。
- 新增可选字段不升版本；客户端忽略未知字段。
- `engine` 是扩展点：新引擎只需客户端注册渲染器，包格式不变。

## 5. 分发与社区

### 索引文件

社区仓库（GitHub）维护 `registry.json`：

```jsonc
{
  "updatedAt": "2026-11-29T08:00:00Z",
  "pets": [
    {
      "id": "com.mochi.cat",
      "name": "麻薯",
      "version": "1.0.0",
      "author": "your-name",
      "license": "CC-BY-NC-4.0",
      "download": "https://github.com/<org>/<repo>/releases/download/mochi-1.0.0/mochi.zip",
      "sha256": "e3b0c442...",
      "thumbnail": "https://raw.githubusercontent.com/.../mochi.png"
    }
  ]
}
```

### 安装流程

```
客户端拉取 registry.json
  → 用户选择宠物
  → 下载 zip 到临时目录
  → 校验 sha256
  → 解压并校验 manifest
  → 写入 userData/pets/<id>/
  → 刷新列表
```

### 建议仓库布局

```
registry/
├─ registry.json
├─ pets/<pet-id>/manifest.json   # 供人工审核
└─ .github/ISSUE_TEMPLATE/       # 功能建议 / 宠物投稿
```

## 6. 安全与治理

- **签名**（M5+）：作者私钥签名 manifest，客户端内置公钥校验；签名可后置，先做 sha256。
- **审核**：新宠物进入 `pending` 列表，人工过一遍许可证与内容再合并。
- **举报下架**：registry 支持 `blocked: true`，客户端收到后禁用该包。
- **许可证**：强制填写，禁止上传无授权素材；CC-BY-NC 类协议需在 UI 展示。
- **隐私**：宠物包不得包含可执行脚本；`engine` 只允许白名单渲染器。

## 7. 最小示例

```
mochi/
├─ manifest.json
├─ thumb.png
└─ model/
   └─ placeholder.svg
```

```jsonc
{
  "spec": "petpack/1",
  "id": "com.example.mochi",
  "name": "示例麻薯",
  "version": "0.1.0",
  "author": "gesture-pet",
  "license": "CC0-1.0",
  "engine": "sprite",
  "entry": "model/placeholder.svg",
  "emotions": ["idle", "happy"]
}
```

视频宠物把 `engine` 换成 `video`，并用 `video` 字段声明循环片段：

```jsonc
{
  "engine": "video",
  "entry": "loop.mp4",
  "thumbnail": "poster.jpg",
  "video": { "idle": "loop.mp4" }
}
```

视频必须无音轨、首尾尽量无缝；客户端用 `loop + muted` 播放。
