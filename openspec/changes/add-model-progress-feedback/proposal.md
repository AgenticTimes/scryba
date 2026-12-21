# Proposal: add-model-progress-feedback

## Why
模型首次加载时,权重文件下载有实时进度条,但下载 100% 后 pipeline 初始化(WASM/ONNX session 编译)阶段没有任何事件反馈,进度条会卡在 100% 数秒,用户观感是"假死";缓存命中路径同样存在无反馈的初始化等待。转写阶段仅靠流式出字提示,长音频(如 31 分钟、60+ 窗口)没有量化进度,用户无法预期剩余时间。

## What Changes
- **加载阶段反馈细分**:下载进度到 100% 后,进度条切换为"initializing…"脉动(indeterminate)形态,直到 load 完成;缓存命中路径在无下载事件时同样给出初始化中指示,不再静默
- **转写窗口进度**:worker 依据已有 ChunkPlan 窗口计划,在每窗口推理开始前上报窗口序号(k/n),UI 复用面板进度条显示窗口进度
- **Worker postMessage 协议扩展**:outbound 增加 `phase`(downloading/initializing)与窗口进度事件;`TranscriberPort.transcribe` 增加可选进度回调(向后兼容)
- 不改变:模型选型规则、Cache API 缓存策略、OOM 降级规则、分块与时间戳连续性规则

## Capabilities
### Modified Capabilities
- `model-management` —— "下载与持久缓存" requirement 扩展:加载各阶段(下载/初始化/就绪)SHALL 均有可见反馈,不允许无反馈等待
- `speech-transcription` —— "分块流式输出" requirement 扩展:分块推理 SHALL 上报窗口进度(k/n),UI SHALL 可见

(两能力当前均无 synced 主规格,基线见未归档 change `add-browser-transcription-mvp/specs/`;本 change 的 delta 以其 requirement 文本为基线做 MODIFIED。)

## Impact
- `src/worker/transcribe.worker.ts`:outbound 协议加 `phase` / 窗口进度事件;窗口循环内上报
- `src/adapters/TransformersTranscriber.ts`:代理转发新事件,外露回调
- `src/domain/ports.ts`:`TranscriberPort.transcribe` 可选第三参(onProgress),非破坏性
- `src/components/ModelStatus.ts`(脉动形态)、`src/components/TranscriptPanel.ts` 或 `src/main.ts`(窗口进度呈现)
- 无新依赖;不触碰隐私红线与 SEO;UI 改动需过无头 E2E 回归(现 9 项 + prod 5 项)
