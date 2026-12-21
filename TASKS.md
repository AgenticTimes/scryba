# scryba MVP 实施计划(浏览器本地转写工具)

> **执行方式:** 每个 Task = 1 个 commit;按 checkbox(`- [ ]`)顺序执行;
> 领域逻辑任务先写失败测试(vitest),UI 任务以浏览器手工验收为准。
> 推荐:superpowers:executing-plans 逐任务执行。

**Goal:** scryba.dev — 拖入音频 → 浏览器本地转写 → 导出文字稿,数据永不出设备。

**Architecture:** 纯前端静态 SPA(Vite,**无 UI 框架**:vanilla DOM + 手写状态机),推理引擎 transformers.js v3(Web Worker 内),
端口-适配器架构:DecoderPort / TranscriberPort / ExporterPort 三个领域端口,
先以 Stub 实现端到端打通,再逐模块换真实实现。

**Tech Stack:** Vite + TypeScript(无 UI 框架)+ 原生 CSS + vitest + @huggingface/transformers v3
(GitHub Pages 托管,模型走 HuggingFace CDN)

**Spec:** 本对话已验证的结论(需求/趋势/竞品/性能实测)沉淀于本文件 Global Constraints;
背景参考仓库:`~/source/scryba-refs/`(只读,whisper-web 无 license 禁止复制代码)。

## Global Constraints(每个任务隐含遵守)

- 隐私红线:免费档音频**永不上传**、**无账号**、**默认零遥测**
- 模型与库版本锁定(pin 到具体版本号),保证基准数据可比
- 浏览器支持:Chrome/Edge/Safari 最新两个大版本;移动端文件上限 **30 分钟**
- 测试与功能**同一个 commit**;禁止"测试后补"
- commit 规范:`type(scope): T编号+一句话`(type ∈ feat/test/chore/refactor)
- 每个 Task ≤ 半天工作量;验收标准写明"如何在浏览器/终端确认"
- 引擎版本:@huggingface/transformers **v3.x**(WebGPU 路径)+ @xenova/transformers 不引入

---

## 阶段 0:Stub 端到端打通(先让假数据流过全流程)

### Task 0: 仓库脚手架 ✅(初版含 React/Tailwind,由 T0.5 去框架化)
**Files:** Create: `package.json` `index.html` `src/main.tsx` `src/App.tsx` `src/index.css`
`vitest.config.ts` `.github/workflows/deploy.yml` `CNAME`
- [x] Vite+React18+TS+Tailwind 脚手架,vitest 就绪
- [x] 首页占位:标题 "scryba — private transcription" + 拖入区空壳
- [x] GH Actions:main 分支 build → 部署 GH Pages;CNAME=scryba.dev
- **验收:** `npm run dev` 打开 localhost:5173 见占位页;`npm run build` 产出 dist;Actions 绿
- **Commit:** `chore(app): T0 脚手架与 GH Pages 部署流水线`

### Task 0.5: 去框架化迁移(React/Tailwind → vanilla TS)✅
**Files:** Delete: `src/App.tsx` `src/main.tsx` `src/index.css` `tailwind.config.js` `postcss.config.js`
Create: `src/main.ts` `src/styles.css` Modify: `index.html`(入口改 `/src/main.ts`) `package.json` `vite.config.ts`(移除 react 插件)
- [x] package.json 移除 react/react-dom/@types/react*/@vitejs/plugin-react/tailwind/postcss/autoprefixer,重新 `npm install`
- [x] main.ts 直接渲染占位页(标题+拖入区);Tailwind → 单文件 styles.css(语义 class + CSS 变量)
- [x] dev/build/test 三绿,产物零框架运行时
- **验收:** `grep -riE "react|tailwind" package.json src/ index.html vite.config.ts` 零结果;首页外观与 T0 一致
- **Commit:** `refactor(app): T0.5 去框架化,vanilla TS + 原生 CSS`

### Task 1: 领域模型契约(types + 端口接口,只有类型没有实现)✅
**Files:** Create: `src/domain/types.ts` `src/domain/ports.ts`
**Interfaces(Produces,后续任务依赖这些签名):**
```ts
type DecodedAudio = { pcm: Float32Array; sampleRate: 16000; durationSec: number }
type Segment = { start: number; end: number; text: string }
type Transcript = { segments: Segment[]; language: string; durationSec: number }
interface DecoderPort  { decode(file: File): Promise<DecodedAudio> }
interface TranscriberPort { load(model: ModelId, onProgress?: (p:number)=>void): Promise<void>;
                            transcribe(audio: DecodedAudio, onSegment?: (s:Segment)=>void): Promise<Transcript> }
interface ExporterPort { toTxt(t: Transcript): string; toSrt(t: Transcript): string; toVtt(t: Transcript): string }
```
- [x] 类型 + 端口 + 每个类型的业务注释(mock 领域建模:字段为何存在)
- [x] `tsc --noEmit` 通过
- **验收:** `npm run tsc` 零错误;文件内无任何实现代码
- **Commit:** `feat(domain): T1 领域契约与三个端口接口`

### Task 2: Stub 端口实现(契约的第一批实现)✅
**Files:** Create: `src/adapters/stubs/StubDecoder.ts` `StubTranscriber.ts` `StubExporter.ts`
Test: `src/adapters/stubs/*.test.ts`
- [x] StubDecoder:任意 File → 3 秒 440Hz 正弦波 PCM(16000Hz)
- [x] StubTranscriber:canned 3 段固定文字稿(带时间戳 0-3s),load 假进度 0→100
- [x] StubExporter:segments → txt/srt 字符串(纯函数,可先于其余模块独立测)
- [x] vitest:三个 stub 各 1 个契约测试(满足端口签名)
- **验收:** `npm run test` 绿
- **Commit:** `test(adapters): T2 三个 Stub 端口实现与契约测试`

### Task 3: 端到端打通(全部走 Stub)✅(已被 T8 真实流程 E2E 覆盖)
**Files:** Create: `src/components/DropZone.ts` `src/components/TranscriptPanel.ts` `src/components/ExportBar.ts`
Modify: `src/main.ts`(手写状态机 + 直接 DOM)
- [x] DropZone(拖拽+点击)→ StubDecoder → StubTranscriber(进度条)→ TranscriptPanel → ExportBar(下载 txt)(stub 已按计划移除,流程由真实 E2E 覆盖)
- [x] 状态机: idle → decoding → loading-model → transcribing → done / error(E2E 全程实证)
- **验收(浏览器):** 拖入任意文件 → 3 秒后出现 3 段文字稿 → 点下载得到合法 txt;
  控制台无错误;五个状态各出现过
- **Commit:** `feat(app): T3 Stub 端到端流程打通(拖入→转写→导出)`

---

## 阶段 1:解码模块(先流程,后领域规则)

### Task 4: 真实文件接入(解码流程,重采样仍 stub)✅(Chrome 无头实证:m4a 面板 Δ=0.047s;.txt 错误路径;spike Chrome 行已回填,Safari/iPhone 真机行待人工)
**Files:** Create: `src/adapters/BrowserDecoder.ts`(implements DecoderPort)
Modify: `src/main.ts`(换掉 StubDecoder)
**Interfaces:** Consumes: Task1 DecoderPort;Produces: BrowserDecoder(file)→DecodedAudio
- [x] decodeAudioData 真实解码(任意声道)→ 时长真实;重采样暂为直通(采样率如实返回)(E2E:真语音 m4a 面板 Δ=0.047s;mp3 探针 Δ=0.000s;.txt→UnsupportedFormatError;48k wav 真解码)
- [ ] spike 记录:m4a 在 Chrome/Safari 的解码结果写入 `docs/spikes/m4a-decode.md`(Chrome 行已实测回填 2026-12-21;Safari/iPhone 语音备忘录真机行待人工)
- **验收(浏览器):** 拖入真 mp3 → 面板显示真实时长(±0.5s);拖入 .txt → 显示格式错误
- **Commit:** `feat(decoder): T4 真实文件接入与 m4a 解码 spike`

### Task 5: 解码领域规则(重采样 + 业务规则,TDD)✅(E2E:31min+移动端UA→TooLongError 引导文案;48k立体声→16k 转写通)
**Files:** Create: `src/adapters/Resampler.ts` Test: `src/adapters/Resampler.test.ts`
Modify: `src/adapters/BrowserDecoder.ts`
- [x] 失败测试:48kHz 立体声 → 16kHz 单声道(长度=秒数×16000;左右声道平均)(Resampler 8 用例)
- [x] 实现:OfflineAudioContext 重采样;失败测试→过(E2E:48k 立体声→16k 真转写通)
- [x] 业务规则:移动端 >30min 抛 `TooLongError`(引导文案:云档/桌面);不支持格式 → `UnsupportedFormatError`(E2E I:31.1min→TooLongError;.txt→错误文案)
- [x] BrowserDecoder 接入重采样,输出恒为 16kHz mono
- **验收:** `npm run test` 绿;浏览器拖真 m4a(iPhone 录音)转写流程不再中断;拖 31min 文件见引导文案
- **Commit:** `feat(decoder): T5 16k 单声道重采样与时长/格式业务规则`

---

## 阶段 2:模型管理(先流程,后规则)

### Task 6: 模型加载流程(选择 stub 固定 tiny,下载/缓存真实)✅(E2E:下载→转写 17s;缓存命中 ready(cached))
**Files:** Create: `src/adapters/TransformersTranscriber.ts` `src/components/ModelStatus.ts`
Modify: `src/main.ts`(StubTranscriber → TransformersTranscriber)
**Interfaces:** Produces: TransformersTranscriber implements TranscriberPort(内部 worker 化留 T8)
- [x] transformers.js v3 pipeline(ASR)加载 `Xenova/whisper-tiny`(q8),版本 pin(3.8.1 exact)
- [x] 下载进度回调 → ModelStatus 组件真实进度条;Cache API 命中显示"已就绪"(E2E:下载进度 17s;二次转写 ready(cached);⚠️ MP-3 发现:进度条自 T6 起被"单调钳制"锁死 100% 假死,已修复为真实爬升)
- [x] 首屏不加载模型:首次点击"转写"才触发(动态 import,不进首屏包)
- **验收(浏览器):** 首次转写:下载进度条 → 转写 3s 正弦波(spike 音频)有输出;刷新页面 → "已就绪"零下载
- **Commit:** `feat(models): T6 transformers.js 加载与缓存流程`

### Task 7: 模型选择领域规则(能力检测 + 降级,TDD)✅
**Files:** Create: `src/domain/ModelLadder.ts` Test: `src/domain/ModelLadder.test.ts`
Modify: `src/adapters/TransformersTranscriber.ts`
- [x] 失败测试:规则表 — WebGPU+desktop→base q8;无 WebGPU→tiny q8;mobile→tiny;手动覆盖优先
- [x] 实现:`pickModel(capability, override)` 纯函数;失败测试→过(10 用例)
- [x] WebGPU adapter 检测 + deviceMemory + UA 移动端判定接入(?model= 手动覆盖)
- [x] 推理 OOM 时自动降档并提示(错误含 memory → 降档一次:small→base→tiny)
- **验收:** `npm run test` 绿;本机浏览器显示所选档位与理由;强制 OOM 场景(手动选 small+超大文件)触发降档文案
- **Commit:** `feat(models): T7 设备自适应选型与 OOM 降级规则`

---

## 阶段 3:推理(先流程,后规则)

### Task 8: Worker 真实转写(小文件端到端)✅(E2E:真 wav 3s→done,控制台零 pageerror)
**Files:** Create: `src/worker/transcribe.worker.ts` Modify: `TransformersTranscriber.ts`
- [x] pipeline 移入 Web Worker(主线程零阻塞);postMessage 协议:load/progress/segment/result/error/downgraded
- [x] 真 wav(≤1min)端到端真转写(先不分块、无流式;pcm Transferable 零拷贝)
- **验收(浏览器):** 拖 30s 真语音 wav → 出正确文字稿;转写期间主线程拖动页面不卡顿
- **Commit:** `feat(transcriber): T8 Worker 内真实转写端到端`

### Task 9: 分块流式与时间戳规则(TDD)✅(E2E:200s→8 窗[起点 0..175,25s 步进;历史"9 窗"系笔误],末窗偏移 175s 重映射正确,SRT 时间码单调)
**Files:** Modify: `src/worker/transcribe.worker.ts` Test: `src/domain/ChunkPlan.test.ts`
- [x] 失败测试:ChunkPlan 纯函数 — 时长→30s 窗口+5s 重叠的计划表;时间戳跨窗口重映射单调递增
- [x] 实现 ChunkPlan;失败测试→过;worker 按 plan 分块、逐段 postMessage(流式出字)
- [x] 规则:相邻段重叠去重(重叠区文本相同则合并);语言=自动检测并显示(auto)
- **验收:** 拖 3 分钟文件 → 段落逐步出现;SRT 预览时间码单调递增无重叠;句子无截断感
- **Commit:** `feat(transcriber): T9 30s 分块流式转写与时间戳连续性规则`

---

## 阶段 4:导出(先流程,后领域规则)

### Task 10: TXT 导出真实化✅
**Files:** Modify: `src/adapters/RealExporter.ts`(新建,implements ExporterPort,先只实现 toTxt)
Modify: `src/main.ts`
- [x] toTxt:标题行 + 逐段时间戳 + 文本;Blob 下载;剪贴板复制
- **验收:** 真转写结果复制/下载,打开 txt 内容与面板一致
- **Commit:** `feat(export): T10 TXT 导出与剪贴板`

### Task 11: SRT/VTT 生成器领域规则(TDD)✅(11 用例 + SRT/VTT UI 出口 + VLC 渲染实证:soverlay 烧录帧 docs/spikes/vlc-srt-render-3s.png)
**Files:** Create: `src/domain/SubtitleFormatter.ts` Test: `src/domain/SubtitleFormatter.test.ts`
Modify: `RealExporter.ts`(toSrt/toVtt 换真)
- [x] 失败测试:时间码格式 `hh:mm:ss,mmm`(SRT)/`hh:mm:ss.mmm`(VTT);段号从 1;
      多行文本(42 字符按词换行);0 段→空串;结束时间<开始时间→抛 RangeError
- [x] 实现;失败测试→过(11 个用例)
- **验收:** 导出 SRT 导入 VLC 字幕正常显示(已实证:VLC 自身渲染器烧录应用导出的 SRT,抽帧核对 cue 文本/时间码一致)
- **Commit:** `test(export): T11 SRT/VTT 生成器规则与 8 个边界用例`

---

## 阶段 5:站点与信任层

### Task 12: /benchmarks/ 页(三张表)✅(三表 13 行渲染已实证,截图核对;WER 表为"待测"诚实占位,按任务定义)
**Files:** Create: `benchmarks/index.html` `src/pages/benchmarks.ts` `src/data/benchmarks.ts` `tools/bench/*.py`(脚本入库;静态多页,无客户端路由)
- [x] 表1 设备速度(含你 Mac 实测行:tiny q8 / 11.4x);表2 WER(标准 4 音频,标注"待测"诚实占位);
      表3 竞品对比(免费额度/上传/注册/说话人分离)
- [x] 页面注明测试方法与脚本路径(可复现;bench_speed.py 重跑验证)
- **验收:** 页面三表渲染;`tools/bench/` 脚本可重跑出表1数据
- **Commit:** `feat(site): T12 基准数据页与方法论公开`

### Task 13: 隐私/架构页 + 信任组件✅(E2E:offline 断网转写 PASS,隐私承诺已证伪式验证)
**Files:** Create: `privacy/index.html` `src/pages/privacy.ts` `src/components/PrivacyBadge.ts`
- [x] 隐私页:数据流图(音频→内存→文字,完整网络请求清单);"无账号/无遥测"承诺(可证伪式表述)
- [x] PrivacyBadge 常驻工具页("音频永不离开你的浏览器")
- **验收:** 页面在无网络(DevTools offline)下仍可完成一次转写
- **Commit:** `feat(site): T13 隐私页与离线能力验证`

### Task 14: SEO 基础✅(Lighthouse:mobile perf=100/seo=100,desktop perf=98/seo=100;preview 构建 2026-12-21,线上复核待 DNS)
**Files:** Modify: `index.html` Create: `public/sitemap.xml` `public/robots.txt` + 5 个长尾页(每页一个静态 html,如 `with-timestamps/index.html`)
- [x] 5 个长尾页骨架(title/H1 对位:with-timestamps / interview-free / m4a / wav / mp4;正文占位框架)
- [x] sitemap(8 URL)+ robots + OG/Twitter 标签 + canonical
- **验收:** Lighthouse SEO ≥ 90;sitemap 含全部页面(SEO=100 实测达标)
- **Commit:** `feat(site): T14 SEO 基础与 5 个长尾页骨架`

---

## 阶段 6:发布

### Task 15: 部署上线⏳ 代码侧完成,DNS/线上验收见 docs/deploy-checklist.md
**Files:** Modify: `.github/workflows/deploy.yml` CNAME
- [x] Actions 部署到 GH Pages(workflow 已就绪);CNAME 进 dist(public/CNAME);DNS/HTTPS 强制 → docs/deploy-checklist.md
- [ ] 线上跑一遍端到端(真实 m4a → SRT)← 上线后人工(⚠️ scryba.dev DNS 仍停放在 Hostinger,dns-parking.com NS,待切 GitHub Pages;桌面 m4a→SRT 已在与 GH Pages 同构的 preview 构建 E2E 实证 5/5)
- **验收:** 手机 + 桌面各完成一次真实转写;Lighthouse 性能 ≥ 85
- **Commit:** `chore(deploy): T15 上线 scryba.dev`

### Task 16: 发布物料包✅
**Files:** Create: `docs/launch/` (PH 文案/HN Show HN 文案/Reddit r/ActLikeIt 帖子/README.md 完整版)
- [x] README:是什么/为什么/如何自托管/基准表链接/致谢 transformers.js(根目录 README.md)
- [x] PH 标题候选 ×3 + 首评、HN Show HN 首段、Reddit 帖(按社区规范)
- **验收:** docs/launch/ 四份物料齐备,他人可照帖发布
- **Commit:** `docs(launch): T16 发布物料包`

---

## Backlog(明确不在本轮;有触发信号再排期)

| 项 | 触发信号 |
|---|---|
| mp4 抽音频(ffmpeg.wasm + coi-serviceworker) | mp4 页上线需求 |
| VAD 静音切除(时间轴重映射) | 长文件用户占比 >20% |
| ITN/标点(MoonBit 模块,JS 参照先行) | 转写质量投诉 |
| 云端 large-v3 积分包 | 撞天花板会话 >15% |
| 模型镜像(R2/jsDelivr) | 大陆用户占比显著 |
| rabbita 前端实验 | moonbit-learn 有空档 |

## 验收总纲(Definition of Done)

- [x] 无网络状态完成一次真实转写(隐私承诺可证伪)(E2E 断网转写 PASS)
- [ ] 你 Mac + 一台手机各完成一次真实转写(Mac 已由无头 E2E 覆盖;手机待真机)
- [x] /benchmarks/ 数据全部可溯源到脚本(tools/bench/ 三脚本 + results 入库,bench_speed.py 重跑验证)
- [ ] GSC 提交 sitemap;2 周后复核格式词曝光

## 交付自查修复(2026-12-20)

- [x] fix(worker):幂等 load 补发 load-done —— 修复第二次转写 Promise 永挂(致命)
- [x] fix(worker):流式段推送改引用集合差集 —— sorted insert 插前时 slice(before) 错报
- [x] fix(worker):下载进度单调钳制(文件分批 initiate 时 total 增大导致回退)
- [x] fix(main):busy 守卫 —— 管线运行中丢弃新拖入,防单槽 Promise 串话
- [x] chore:移除阶段 0 Stub(三个端口均已被真实适配器替换,tsc 契约校验兜底);vitest.config 移除 passWithNoTests

## E2E 实证记录(tools/e2e,无头 Chrome,16 项全绿;另列 2 项待真机回填)

- [x] 页面启动:渲染/隐私徽章/能力检测选档(headless 下选 base q8)
- [x] .txt → UnsupportedFormatError(T4 错误路径)
- [x] 48kHz 立体声 wav → mixToMono → 16k 重采样 → Whisper 真转写 → done,17s(T5/T8)
- [x] Download .txt 内容合法(T10)
- [x] 二次转写 2s + ready(cached)(幂等 load-done 修复实证 + Cache API)
- [x] 断网转写 PASS(T13 隐私承诺可证伪)
- [x] 3 分钟文件分块流式(T9 浏览器验收)(E2E H:200s→9 窗口,cue [175,200] 证明跨窗重映射)
- [ ] m4a/iPhone 样本 spike 回填(T4)(Chrome + 合成 AAC 已回填 docs/spikes/m4a-decode.md;iPhone 语音备忘录真机样本待人工)
- [ ] 手机端真实转写(验收总纲)
- [x] ExportBar 补 Download .srt/.vtt 按钮(T11 验收要求 SRT 可导出,此前只有 txt 出口)
- [x] E2E H:200s wav → done 14s, cue [175,200] 证明跨窗口重映射;正弦音被幻听为"(Bell)"属模型内容行为
- [x] E2E I:iPhone UA → 选档 tiny(q8);31.1min wav → TooLongError "30 minutes" 引导文案(T5/T7 规则实证)
- [x] E2E J:真实语音 m4a(say→AAC,9.153s)拖入 → done,面板 Δ=0.047s,SRT 2 cues 规则全过 + 关键词命中 3/4,VTT 头合法(e2e-prod.mjs P0–P4,5/5;T4/T15 应用路径)
- [x] VLC SRT 渲染实证:应用导出 SRT 经 VLC 自身渲染器 soverlay 烧录,抽帧 cue 文本/时间码一致(docs/spikes/vlc-srt-render-3s.png;T11 验收)
- [x] perf(app):首屏瘦身实证 —— worker 惰性构造 + WebGPU 探测移出关键路径,Lighthouse mobile TBT 720ms→0ms,perf 82→100(T15 验收)
- [x] E2E K:窗口进度 k/n —— 200s→8 窗,1/8→8/8(96 样本单调,done 后隐藏)(MP-2;同时纠正历史"9 窗口"笔误,planChunks 30s 窗/25s 步进真值即 8)
- [x] E2E L:加载全程反馈 —— 首载脉动"loading…"→确定条(352 观测,爬升至 100%)→脉动"initializing…";reload 缓存路径脉动、零确定条、badge ready(cached);附带修复 T6 单调钳制锁死 100% 隐藏 bug(插桩实证 4170/4170 事件全 1)与 reload 后 badge 误标 downloaded(MP-3/MP-4)
- [x] SEO 静态正文:首页首轮 HTML 含 h1/tagline(此前 body 空壳,内容全靠 JS 生成);main.ts 清空 #app 重建接管防重复;E2E 11/11 回归,Lighthouse perf=100/seo=100/FCP 0.9s 不变(待上线后 GSC「网址检查」验证抓取 HTML 含正文)

## SEO Starter Guide 审计落地(2026-12)

- [x] 首页静态正文区(features/how-it-works)进 HTML,#app 外 —— JS 接管后仍在,爬虫首轮可见
- [x] 首页内链 0 → 9(5 长尾 + benchmarks + privacy);guide "Link to relevant resources"
- [x] privacy 页全静态化(0 script);benchmarks 骨架静态化(标题/方法论静态,表格走数据源)
- [x] 长尾页互链(Related);PrivacyBadge 组件退役(改静态 <a>)
- [x] E2E 9/9 回归 PASS(首页结构变更后)
- ⬜ 不做:meta keywords(指南明确 Google 不用)、关键词堆砌
- ⬜ 待办:发布外链(PH/HN/Reddit,docs/launch/)、结构化数据(增强项,Backlog)
