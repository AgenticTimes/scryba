# Spike:m4a 解码(decodeAudioData)在 Chrome / Safari

> Task 4 · 结论直接影响 T5 重采样方案与错误处理策略。
> 本文档为诚实占位:表格数据待本机浏览器实测后回填。

## 目的

验证 Web Audio `decodeAudioData` 对 iPhone 语音备忘录 m4a(AAC)的原生支持,
确认时长精度(验收容差 ±0.5s)与跨浏览器一致性。

## 方法

1. `npm run dev` 打开 http://localhost:5173
2. 准备样本:iPhone 语音备忘录导出的 m4a(建议 1–3 分钟),以及同源的 mp3/wav 对照
3. 拖入页面,记录状态行、面板时长;对照 QuickTime/文件属性的真实时长
4. 拖入一个 .txt 文件,确认红色错误文案出现(UnsupportedFormatError)

## 结果(待实测填充)

| 浏览器 | 样本 | 解码成功 | 面板时长 | 真实时长 | sampleRate | 声道 | 备注 |
|---|---|---|---|---|---|---|---|
| Chrome(版本待填) | m4a 1min | 待测 | — | — | — | — | — |
| Safari(版本待填) | m4a 1min | 待测 | — | — | — | — | — |
| Chrome | mp3 对照 | 待测 | — | — | — | — | — |

## 已知事实(spec 阶段调研,待实测复核)

- `decodeAudioData` 走浏览器内置解码器:mp3/AAC(m4a)/wav/ogg/flac 全覆盖;格式外文件走 reject 路径
- 用 `OfflineAudioContext` 承载解码:不播放、不受自动播放策略约束,Safari 14+ 均支持
- Safari 历史上对部分 m4a 元数据有时长怪癖(偏大/偏小),因此验收以 ±0.5s 容差而非精确相等
- 解码输出为 AudioBuffer(原始采样率、原始声道数);16kHz mono 归一化由 T5 的
  OfflineAudioContext 重采样统一完成
