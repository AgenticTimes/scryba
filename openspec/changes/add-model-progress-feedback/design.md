# Design: add-model-progress-feedback

## Context
现有 worker postMessage 协议(load/progress/segment/result/error/downgraded)中,`progress` 只覆盖权重文件下载字节的聚合比(T6,含单调钳制);transformers.js `pipeline()` 在下载完成后还有 session 初始化阶段,不产生任何事件;窗口推理循环(worker 内已有 ChunkPlan 迭代)不向外通报序号。UI 侧 `ModelStatus` 有确定进度条与 ready 徽章;`TranscriptPanel` 的 `showProgress` 与 `addSegment` 互斥显示(进度条出现即隐藏段落列表)。

## Goals / Non-Goals
**Goals:** 加载全程(下载→初始化→就绪)与转写全程(窗口 k/n)均有可见反馈;协议向后兼容;不引入新依赖。
**Non-Goals:** 不做下载速度/剩余时间估算;不改缓存策略、选型、降级、分块规则;不做 Service Worker 离线首载。

## Decisions

### D1: 初始化阶段指示在 UI 侧推导,不改 worker(A 项)
`main.ts` 进入 `loading-model` 时立即显示脉动"loading…"指示;收到 `progress` 事件且 ratio<1 切换为确定进度条;ratio≥1 后切换为脉动"initializing…";`load-done` 显示 ready 徽章。
- **为什么不在 worker 发 `phase` 事件:** 缓存命中路径收不到任何 progress 事件,worker 无法在 load 开始时区分"将要下载"与"缓存直读",只能靠定时器猜测;UI 侧推导对两条路径天然成立,且协议零改动。
- **备选否决:** worker 显式 phase 事件(语义更准,但引入定时器 hack 与协议膨胀,收益小)。
- **实现期发现(2026-12-21,E2E 插桩实证):** worker 聚合进度被 T6 的"单调钳制"锁死——并行下载时小文件先完成使 sum 瞬时=1,`maxRatio=max(1,…)` 此后永远报 1(实测 4170/4170 事件全为 1),"下载进度条"自 T6 起实为 100% 假死,且被本 change 的 ratio≥1 分支放大为"初始化中"误标全程。修正:worker 去钳制报裸聚合比(微小回退由 UI width transition 平滑)——这使 ratio≥1 分支只在真编译期触发,语义归位。附带:transformers 对 Cache 命中也发 loaded=total 瞬时事件,`cached` 判定改为"无事件或进度事件窗 <300ms",修复 reload 后 badge 误标 "downloaded"。

### D2: 窗口进度复用现有事件流,worker 在每窗口开始前上报(B 项)
outbound 增加 `{ type: "window-progress"; index: number; total: number }`,在窗口循环 `transcribeWindow` 之前发送;单窗口文件同样发送(1/1,行为一致)。
- **为什么放窗口开始前而非完成时:** 与流式段落出现节奏对齐,用户感知"正在转第 k 段"。
- **TransformersTranscriber** 在 route 中转发给可选回调;`TranscriberPort.transcribe(audio, onSegment?, onWindowProgress?)` 增加可选第三参,现有调用与测试零改动。

### D3: 窗口进度用面板内独立元素,不复用互斥进度条
`TranscriptPanel` 现有 `showProgress`/`addSegment` 互斥(进度条显示即隐藏段落列表);若复用,每窗口"进度→段落"来回切换会闪烁。新增独立的 `window-progress` 文本行(如"窗口 2/9"),`addSegment` 不影响它,`showTranscript` 时隐藏。
- **备选否决:** 改造互斥逻辑让二者并存(动核心展示路径,回归面大,收益不成比例)。

## Risks / Trade-offs
- [transformers.js 事件字段变化] → 库版本已 pin 3.8.1,不受上游漂移影响
- [脉动指示掩盖真实卡死(如网络挂起无 progress 事件)] → 与现状同等(现状是更糟的静止 100%);state 机的 error 路径与超时逻辑不变
- [窗口进度上报增加 postMessage 频率] → 每窗口一条(31 分钟音频 ≈ 60 条),量级可忽略
- [E2E 回归面] → 新 UI 元素补 data-testid 与断言,e2e.mjs 9 项 + e2e-prod 5 项全量回归作为验收门槛

## Migration Plan
纯增量,单 commit 可回滚(revert);无数据迁移、无接口破坏(可选参数)。

## Open Questions
无——方案不改变规格行为边界,所有决策可局部验证。
