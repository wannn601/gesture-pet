# Registry

社区宠物索引。客户端通过 `GET /api/registry`（后续实现）读取该文件。

## 文件

- `registry.json` — 客户端读取的索引，结构见 [docs/petpack-spec.md](../docs/petpack-spec.md#5-分发与社区)
- `pets/<pet-id>/manifest.json` — 每只宠物的 manifest 副本，供人工审核与 diff

## 收录流程

1. 作者按 [宠物投稿](../.github/ISSUE_TEMPLATE/pet-submission.yml) 模板提交 Issue。
2. 维护者校验：许可证、SHA-256、预览图、是否含脚本。
3. 合并 PR，把条目追加到 `registry.json` 的 `pets` 数组并更新 `updatedAt`。
4. 有问题需要下架时，在条目上加 `"blocked": true`。

## 当前状态

索引为空。M5 开始收录。
