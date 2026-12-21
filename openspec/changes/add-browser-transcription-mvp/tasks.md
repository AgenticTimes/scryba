# Tasks

> 每个任务 = 1 个 commit;commit 格式 `type(scope): T编号+一句话`;
> 领域规则任务先写失败测试;UI 任务以浏览器手工验收。详细步骤见仓库根 TASKS.md。
>
> (2026-12-21 核对:全部开发任务 T0–T16 已交付,tsc/vitest 43 用例/build 三绿,
> 全量 E2E 12 项全绿;⚠️ scryba.dev DNS 仍停放在 Hostinger(dns-parking.com NS),
> 待人工切 GitHub Pages——线上验收项一律以此为准;剩余未勾项均为真机/外部人工动作。)

## 1. Stub 端到端打通(假数据流过全流程)

- [x] 1.1 仓库脚手架:Vite+React18+TS+Tailwind+vitest;GH Actions 部署 GH Pages;首页占位(拖入区空壳)。验证:dev/build/Actions 三绿。`chore(app): T0`(初版 React,由 1.1b 迁移至 vanilla)
- [x] 1.1b 去框架化迁移:移除 React/Tailwind,入口改 index.html+main.ts,手写状态机+直接 DOM,原生 CSS 单文件(细则见仓库 TASKS.md T0.5)。验证:三绿,依赖与源码零 react/tailwind 残留。`refactor(app): T0.5`(grep 零残留已复核)
- [x] 1.2 领域契约:src/domain/{types,ports}.ts — DecodedAudio/Segment/Transcript + DecoderPort/TranscriberPort/ExporterPort 接口与业务注释,tsc 零错误、无实现。`feat(domain): T1`
- [x] 1.3 Stub 端口:正弦波 StubDecoder / canned 3 段 StubTranscriber / 纯函数 StubExporter(txt),各配 1 个契约测试。验证:vitest 绿。`test(adapters): T2`(按计划于阶段末期移除 Stub,`5edf3b1`)
- [x] 1.4 端到端 UI:DropZone→解码→转写(进度条)→文字稿面板→下载 txt,状态机 idle/decoding/loading-model/transcribing/done/error。验证:拖任意文件出 3 段假文字稿并可下载。`feat(app): T3`(后被真实适配器替换,流程由无头 E2E 覆盖)

## 2. 解码模块

- [ ] 2.1 真实文件接入:BrowserDecoder(真实 decodeAudioData,重采样暂直通),m4a Chrome/Safari 解码 spike 记录入 docs/spikes/。验证:拖真 mp3 显示真实时长 ±0.5s;拖 .txt 报格式错误。`feat(decoder): T4`(Chrome 已实证:真语音 m4a 面板 Δ=0.047s、mp3 探针 Δ=0.000s、.txt→UnsupportedFormatError;spike Chrome 行已回填;待人工:Safari/iPhone 真机 spike 行)
- [x] 2.2 解码领域规则(TDD):OfflineAudioContext 重采样 16k 单声道(测试先行);移动端 >30min 抛 TooLongError+引导;不支持格式抛 UnsupportedFormatError。验证:vitest 绿;真 m4a 走通;31min 见引导。`feat(decoder): T5`(E2E:31.1min→TooLongError 引导、iPhone UA→tiny、48k 立体声→16k 转写通)

## 3. 模型管理

- [x] 3.1 模型加载流程:transformers.js v3 pipeline 加载 pinned 版 whisper-tiny q8;真实下载进度条;Cache API"已就绪";首次点击才触发下载。验证:首次进度条→转写 spike 音频;刷新零下载。`feat(models): T6`(E2E:下载→转写 17s;二次转写 ready(cached))
- [x] 3.2 选型与降级规则(TDD):pickModel 纯函数(WebGPU 桌面→base,否则 tiny,移动→tiny,手动覆盖优先);WebGPU/deviceMemory/UA 检测接入;OOM 自动降 tiny 一次+提示。验证:vitest 绿;降档文案可见。`feat(models): T7`(10 用例绿;E2E headless 实证选档 base q8、iPhone UA→tiny)

## 4. 推理

- [x] 4.1 Worker 真实转写:pipeline 移入 Web Worker,postMessage 协议 load/progress/segment/done/error;≤1min wav 端到端真转写(暂不分块)。验证:30s wav 出正确文字;转写中页面滚动不卡。`feat(transcriber): T8`(E2E:真 wav→done,控制台零 pageerror)
- [x] 4.2 分块流式与时间戳规则(TDD):ChunkPlan 纯函数(30s 窗口+5s 重叠+跨窗重映射单调);worker 按 plan 逐段流式;相邻重叠去重;语言检测显示。验证:3 分钟文件分段逐步出现,SRT 预览时间码单调。`feat(transcriber): T9`(61aed6a + 修复 7f6ca04;E2E H:200s→8 窗[历史"9 窗"系笔误],cue [175,200] 证明跨窗重映射,SRT 时间码单调)

## 5. 导出

- [x] 5.1 TXT 导出真实化:RealExporter.toTxt(标题+逐段时间戳文本)+Blob 下载+剪贴板。验证:真实结果复制/下载与面板一致。`feat(export): T10`(E2E:下载 txt 内容合法)
- [x] 5.2 SRT/VTT 生成器(TDD):时间码 `hh:mm:ss,mmm`/`hh:mm:ss.mmm`、段号从 1、多行文本、0 段空串、结束<开始抛错,≥8 用例;VLC 人工加载 SRT 验证一次。`test(export): T11`(11 用例绿 a83a575;SRT/VTT UI 出口 3f708c9;VLC 渲染已实证:soverlay 烧录应用导出 SRT 抽帧核对一致)

## 6. 站点与信任层

- [x] 6.1 /benchmarks/ 三张表:设备速度(含 M 系列 Mac tiny q8 11.4x 实测行)、WER(未测项标"待测")、竞品限制对比;注明测试方法与脚本路径,tools/bench/ 入库。`feat(site): T12`(tools/bench/ 三脚本 + results 入库;三表 13 行渲染已实证(preview 构建截图核对);WER 为诚实"待测"占位,按任务定义非缺口)
- [x] 6.2 隐私页 + PrivacyBadge:数据流图与网络请求清单;无网络(DevTools offline)完成一次完整转写导出。`feat(site): T13`(E2E:断网转写 PASS,隐私承诺证伪式验证)
- [x] 6.3 SEO 基础:5 个长尾页骨架(title/H1 对位:timestamps/interview-free/m4a/wav/mp4)+ sitemap + robots + OG。验证:Lighthouse SEO ≥90。`feat(site): T14`(Lighthouse 实测:SEO=100,perf mobile=100/desktop=98;preview 构建,线上复核待 DNS)

## 7. 部署与发布

- [ ] 7.1 上线:Actions 部署 GH Pages + scryba.dev DNS + HTTPS;手机与桌面各完成一次真实 m4a→SRT 转写;Lighthouse 性能 ≥85。`chore(deploy): T15`(代码侧完成 9156d88;⚠️ scryba.dev NS 仍在 Hostinger dns-parking.com,待人工切 GitHub Pages,步骤见 docs/deploy-checklist.md;桌面 m4a→SRT 已于同构 preview 构建 E2E 实证 5/5;Lighthouse perf=100/seo=100 实测达标;剩余:DNS 切换 + 线上/手机真机复验)
- [x] 7.2 发布物料:docs/launch/(PH 候选标题×3、HN Show HN 首段、Reddit 帖、完整 README 含基准表与 transformers.js 致谢)。`docs(launch): T16`(3e3e736;docs/launch/ 三帖 + 根 README 在库)
