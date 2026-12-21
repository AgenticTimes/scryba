# Tasks

> 每个任务 = 1 个 commit;commit 格式 `type(scope): MP编号+一句话`。
> 领域逻辑任务先写失败测试;UI 任务以无头 E2E 验收。design 决策见 design.md(D1/D2/D3)。

## 1. 转写窗口进度(D2/D3)

- [x] 1.1 worker 协议与代理转发:outbound 增加 `{ type: "window-progress"; index; total }`,窗口循环 `transcribeWindow` 前上报(单窗口 1/1 同样发送);`TransformersTranscriber.route` 转发;`TranscriberPort.transcribe(audio, onSegment?, onWindowProgress?)` 可选第三参。验证:`npx tsc --noEmit` 零错误 + `npx vitest run` 43 用例不回归。`feat(transcriber): MP-1 窗口进度协议与转发`
- [x] 1.2 面板呈现:`TranscriptPanel` 增加独立 `window-progress` 文本行(`data-testid="window-progress"`,格式 `窗口 k/n`),`addSegment` 不影响其显示,`showTranscript` 隐藏;`main.ts` 把回调接到面板。验证:无头 E2E 200s 文件运行中出现 `窗口 2/9` 且数值单调,done 后消失(新断言)。`feat(app): MP-2 面板窗口进度显示`(E2E H2:96 样本 1/8→8/8 单调,done 后隐藏;8 窗为 planChunks 真值,历史"9 窗"系笔误)

## 2. 加载阶段脉动指示(D1)

- [x] 2.1 `ModelStatus` 增加 indeterminate 形态(CSS 脉动动画,`data-testid="model-loading"`):`main.ts` 进入 `loading-model` 即显示"loading…"脉动;`progress` ratio<1 切确定条;ratio≥1 切"initializing…"脉动;`load-done` → ready 徽章。验证:E2E 断言——首载 100% 后出现 initializing 脉动、二次转写(缓存命中,无 progress 事件)期间脉动可见直至 ready。`feat(models): MP-3 加载阶段脉动指示`(E2E L:首载脉动(15)→确定条(352 观测,max100%)→initializing;reload 缓存脉动(3)、零确定条;实现期发现并修复 T6 钳制锁死 100% 隐藏 bug,见 design.md D1 补注)

## 3. 回归与记录

- [x] 3.1 E2E 断言扩充与全量回归:`e2e.mjs` 增加窗口进度与脉动断言(9→11 项),`e2e-prod.mjs` 5 项复跑;TASKS.md 记录实证结果。验证:e2e 11/11 + prod 5/5,控制台零 pageerror。`test(e2e): MP-4 进度反馈回归断言`(实测 11/11 + 5/5 + vitest 43/43)

## Workflow follow-up(归档顺序,非跟踪项)

- 先 archive `add-browser-transcription-mvp`(其 ADDED requirements 建立两能力基线)
- 再 archive 本 change(MODIFIED requirements 叠加在已 sync 的基线上,否则 MODIFIED 无对应主规格)
