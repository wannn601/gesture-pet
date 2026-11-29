# 贡献指南

## 开发环境

- Windows 10/11
- Node.js ≥ 22
- 一个摄像头

```powershell
npm install
npm run fix:electron   # 如果 npm install 没装上 Electron 二进制
npm run fetch:model    # 下载手势模型
npm run dev
```

## 常用命令

| 命令 | 作用 |
|---|---|
| `npm run dev` | Vite + Electron 开发模式 |
| `npm run build` | 类型检查 + 生产构建 |
| `npm run check` | 类型检查 + 构建 + API 自检 |
| `npm run test:api` | 只跑本地 API 冒烟测试 |

提交前请至少跑一次 `npm run check`。

## 分支与提交

- `main` 受保护，所有改动走 PR。
- 分支命名：`feat/xxx`、`fix/xxx`、`docs/xxx`。
- 提交信息用 Conventional Commits：`feat: add petpack import`。
- 合并方式：Squash merge。

## 代码约定

- TypeScript 严格模式，不用 `any` 逃避类型。
- 主进程代码是 CommonJS（`.cjs`），渲染层是 ESM + TS。
- 新增 API 端点必须同时更新 README 的接口表和 `scripts/smoke-api.mjs`。
- 新增设置项必须写进 `electron/store.cjs` 的默认值，并在设置面板暴露。

## 提交宠物

1. 按 [docs/petpack-spec.md](docs/petpack-spec.md) 打包。
2. 用「宠物投稿」Issue 模板提交，附上预览图和许可说明。
3. 审核通过后进入 `registry/registry.json`。

## 报告问题

用 Issue 模板。涉及安全问题的请不要公开提交，见 [SECURITY.md](SECURITY.md)。
