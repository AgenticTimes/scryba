# Spike:m4a 解码(decodeAudioData)在 Chrome / Safari

> Task 4 · 结论直接影响 T5 重采样方案与错误处理策略。
> **2026-12-21 Chrome 已实测回填;Safari 行待真机人工。**

## 目的

验证 Web Audio `decodeAudioData` 对 iPhone 语音备忘录 m4a(AAC)的原生支持,
确认时长精度(验收容差 ±0.5s)与跨浏览器一致性。

## 方法(两层,均可复现)

1. **隔离探针**(只验解码本身):`node tools/e2e/decode-probe.mjs <file>…`
   无头 Chrome 里直接对样本调 `OfflineAudioContext.decodeAudioData`,与 `ffprobe` 真实时长对照
2. **应用路径**(验全流程):`node tools/e2e/e2e-prod.mjs <m4a>`
   真实拖入 → 面板 `.panel-meta` 时长 ±0.5s → SRT/VTT 下载规则校验
3. 样本生成:`say -o speech.aiff "…"` → `ffmpeg -c:a aac -b:a 96k speech.m4a`
   (AAC-in-mp4 容器与 iPhone 语音备忘录同构;真机 iPhone 样本待人工补测)

## 结果(2026-12-21 实测,Chrome 159.0.8154.108 无头)

| 浏览器 | 样本 | 解码成功 | 面板时长 | 真实时长 | sampleRate | 声道 | 备注 |
|---|---|---|---|---|---|---|---|
| Chrome 159 | speech.m4a(AAC 96k,9.153s) | ✅ | 9.2s | 9.153s | 16000 | 1 | 应用路径 Δ=0.047s ✅;转写→SRT 下载全流程 PASS(e2e-prod P1) |
| Chrome 159 | speech.m4a 同上 | ✅ | — | 9.153s | 16000 | 1 | 探针 Δ=0.000s(decode-probe) |
| Chrome 159 | speech.mp3(对照) | ✅ | — | 9.153s | 16000 | 1 | 探针 Δ=0.000s;时长无 mp3 padding 怪癖 |
| Chrome 159 | note.txt(错误路径) | ❌ 按设计 | — | — | — | — | UnsupportedFormatError 引导文案 ✅(e2e.mjs B) |
| Safari(待人工) | m4a 1min | 待测 | — | — | — | — | 需真机/人工开页拖入 |
| iPhone 真机(待人工) | 语音备忘录 m4a | 待测 | — | — | — | — | 唯一与合成样本的差异项 |

**结论(T5 方案确认):** Chrome 对 AAC/m4a、mp3 的 `decodeAudioData` 时长精确(Δ<0.05s),
输出统一重采样为 16kHz mono 后进 Whisper;`OfflineAudioContext` 承载可行。
Safari 待真机复核(尤其元数据时长怪癖),不影响 Chrome/Edge 先行上线。

## 已知事实(spec 阶段调研)

- `decodeAudioData` 走浏览器内置解码器:mp3/AAC(m4a)/wav/ogg/flac 全覆盖;格式外文件走 reject 路径
- 用 `OfflineAudioContext` 承载解码:不播放、不受自动播放策略约束,Safari 14+ 均支持
- Safari 历史上对部分 m4a 元数据有时长怪癖(偏大/偏小),因此验收以 ±0.5s 容差而非精确相等
- 解码输出为 AudioBuffer(原始采样率、原始声道数);16kHz mono 归一化由 T5 的
  OfflineAudioContext 重采样统一完成

## 附:VLC SRT 渲染实证(T11 验收)

应用导出的 SRT(prod-transcript,2 cues)经 **VLC 自身渲染器**烧录进视频
(`--sout "#transcode{soverlay}"`),抽帧确认三行 cue 文本与时间码正确渲染:
`docs/spikes/vlc-srt-render-3s.png`(VLC 3.x,macOS)。观察层面的人工加载验收可免,真机字幕观感可随时复核。
