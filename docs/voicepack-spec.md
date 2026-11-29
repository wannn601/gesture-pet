# 语音包格式（voicepack/1）

一个语音包就是一个文件夹，根目录放 `manifest.json` 和音频文件。

## 目录

```
my-cat/
├─ manifest.json
├─ idle.mp3
├─ pet.mp3
├─ happy.mp3
└─ sleep.mp3
```

## manifest.json

```json
{
  "spec": "voicepack/1",
  "id": "my-cat",
  "name": "我家猫",
  "sounds": {
    "idle": "idle.mp3",
    "pet": "pet.mp3",
    "happy": "happy.mp3",
    "sleep": "sleep.mp3"
  }
}
```

| 字段 | 说明 |
|---|---|
| `spec` | 固定 `voicepack/1` |
| `id` | 唯一标识，建议小写字母 + 连字符 |
| `name` | 显示名称 |
| `sounds` | 状态 → 文件名；`idle` 是兜底 |

## 支持的状态

| key | 触发时机 |
|---|---|
| `idle` | 待机 / 未匹配到具体状态 |
| `pet` | 被抚摸 |
| `happy` | 开心、打招呼 |
| `sleep` | 睡觉、打哈欠 |

## 音频要求

- 格式：mp3 / wav / ogg / m4a
- 建议单条 < 1 MB、时长 < 3 秒
- 会按「音量」滑杆统一缩放

## 安装

桌面 → 声音 → 导入语音包 → 选择文件夹。导入后会出现在语音包列表里，点一下切换。
