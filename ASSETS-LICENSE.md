# 素材与模型许可说明

本仓库的 **代码** 使用 [MIT License](LICENSE)。宠物素材、3D/2D 模型、音效**不适用** MIT，各自遵循其原始许可。

## 1. 本仓库包含的内容

| 内容 | 是否入库 | 说明 |
|---|---|---|
| 手势识别模型（`gesture_recognizer.task`） | ❌ 运行时下载 | 来自 MediaPipe，遵循其 Apache-2.0 许可 |
| MediaPipe wasm 运行时 | ❌ 安装时复制 | 来自 `@mediapipe/tasks-vision` |
| 占位宠物（`src/pet/Pet.tsx` 中的 SVG） | ✅ | 本项目原创，随代码 MIT 发布 |
| 用户上传/社区宠物 | ❌ 独立分发 | 由作者声明许可，见下 |

## 2. 宠物包（PetPack）的许可要求

每个宠物包必须在 `manifest.json` 里填写 `license` 字段（SPDX 标识），例如：

- `CC0-1.0` — 公共领域
- `CC-BY-4.0` — 署名
- `CC-BY-NC-4.0` — 署名 + 非商业
- `LicenseRef-Proprietary` — 作者保留全部权利（需在 `homepage` 说明获取方式）

**未填写许可的包一律拒绝安装。** 这是为了避免社区里出现来源不明的素材。

## 3. Live2D 特别说明

如果宠物包使用 Live2D Cubism 模型：

- 模型作者必须拥有 Cubism SDK 的相应使用权限。
- Live2D 官方示例模型（如 Hiyori）通常**仅限非商业用途**，需遵守其随附条款。
- 商业分发前请阅读 [Live2D Cubism SDK 许可](https://www.live2d.com/en/sdk/license/)，其中对年营收有门槛。

## 4. 社区投稿

提交宠物到 `registry` 时，作者需确认：

1. 拥有模型、贴图、音效的完整权利，或已获得授权。
2. 许可条款允许再分发。
3. 不包含可执行脚本、不包含他人肖像/商标。

违反上述条款的内容会被下架，账号可能被限制投稿。
