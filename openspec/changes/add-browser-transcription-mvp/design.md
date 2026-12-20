# Design

## Context

全新纯前端项目(无后端)。引擎锁定 transformers.js v3(Apache-2.0,含专利授权);whisper-web 仓库无开源许可,仅作阅读参考、代码不可复制。托管于 GitHub Pages(无法自定义响应头,ffmpeg.wasm 多线程受限)。目标浏览器:Chrome/Edge/Safari 最新两个大版本;移动端音频上限 30 分钟。性能前提已实测:tiny q8 在 M 系列 Mac WASM 路径 11.4x 实时,模型加载 7.2s(含下载)。

## Goals / Non-Goals

**Goals:**
- 端到端脊柱最小闭环:拖入音频 → 解码 → 加载模型 → 分块推理 → 流式文字稿 → 导出,全程数据不出设备
- 端口-适配器架构:DecoderPort / TranscriberPort / ExporterPort,先 Stub 打通端到端再逐模块替换真实实现
- 公开的实测基准数据(速度/WER/竞品限制)作为核心差异化

**Non-Goals:**
- mp4 抽音频、VAD 静音切除、ITN 后处理(V1.1/V1.2)
- 云端付费档、用户系统、账号、遥测
- 实时流式麦克风转写(V1.2 候选)

## Decisions

### D1: 端口-适配器 + Stub-first 端到端
三个领域端口各配 Stub 实现,阶段 0 即打通全流程;真实适配器逐个替换。理由:每个 commit 都可验收、集成风险前置暴露。备选(逐模块独立开发后联调)被否:联调风险后置。

### D2: 推理在 Web Worker,分块策略交给 pipeline
transformers.js pipeline 自带 `chunk_length_s=30 / stride_length_s=5` 的时间戳重叠处理,不自研切分;worker 与主线程用 postMessage 协议(load/progress/segment/done/error)。备选(主线程推理)被否:长文件会冻结 UI。

### D3: 模型阶梯 + 双重版本锁定
WebGPU 桌面→base q8,其余→tiny q8,移动→tiny;模型 revision 与库版本同时 pin,基准数据才可比。OOM 错误自动降档一次。

### D4: UI 自研而非复用 whisper-web
whisper-web 无开源许可(GitHub 标 Other、无 LICENSE 文件、无元数据声明),代码复制有法律风险;且其 demo 布局与"工具即首页+数据表"的产品形态差异大。仅作接线方式参考。栈:Vite+TypeScript,无 UI 框架——UI 仅 4 个区域+5 个状态,手写状态机+直接 DOM 最直观可审计、产物零框架运行时;原生 CSS 单文件;长尾页用静态 HTML(无客户端路由),适配 GH Pages。

### D5: 模型文件走 HuggingFace CDN,不放仓库
仓库只存代码;模型 42-250MB 由 HF CDN 分发,Cache API 持久化。已知限制:中国大陆直连不可达——镜像(R2/jsDelivr)列入 backlog,触发信号为大陆用户占比显著。

### D6: MoonBit 模块走"JS 参照先行"
srt 导出/静音切除/ITN 三个确定性计算模块先写 JS 参照实现并测试,MoonBit 版作为增量替换,跑赢基准才启用;MoonBit 前端框架(rabbita)不进关键路径,仅作 moonbit-learn 实验。

## Risks / Trade-offs

- **m4a 解码浏览器差异**(AAC 经 AudioContext):T4 安排 Chrome/Safari 双浏览器 spike,失败则 m4a 页降级为"转换后使用"引导
- **长文件内存**:1 小时 ≈ 230MB Float32;移动端 30 分钟硬限,桌面暂不设限但监控
- **分块时间戳连续性**:依赖 pipeline 重叠处理,T9 用 ChunkPlan 单测 + VLC 人工验证双保险
- **HF CDN 大陆不可达**:接受 MVP 期损失,镜像在 backlog
- **GH Pages 100GB 月流量软限**:模型走 HF CDN 后,单访问自重 ~1-2MB,10 万次访问才触顶,超限再迁 Cloudflare Pages
