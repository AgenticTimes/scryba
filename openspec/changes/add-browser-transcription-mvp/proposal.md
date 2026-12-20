# Proposal

## Why

转写是长期稳定的搜索需求(transcription 词族美国区 5 年 +4%,2 月为季节峰),但现有工具全部采用"限额 + 注册 + 上传到云"模式,且没有一家公布实测精度数据。浏览器端推理已在目标硬件上实测可行(whisper-tiny q8 在 M 系列 Mac 达 11.4x 实时,模型仅 42MB),1-2 月的季节需求峰即将到来——现在是上线窗口。

## What Changes

- 新增纯前端转写工具站 scryba.dev(Vite+TypeScript 静态 SPA,无 UI 框架,零自有后端),免费档音频永不上传、无账号、无限次
- 新增浏览器内推理引擎接入(transformers.js v3,WebGPU/WASM 自适应,模型 42-250MB 按设备分档)
- 新增五场景转写入口页:时间戳 / 访谈 / m4a / wav / mp4(V1.0 含骨架,mp4 抽音频在 V1.1)
- 新增诚实基准页 /benchmarks/:速度、WER、竞品限制三张数据表(含对自己不利的数字)
- 新增导出能力:TXT / SRT / VTT(含时间码领域规则)
- 明确排除(本变更不做):mp4 抽音频、VAD 静音切除、ITN 后处理、云端付费档、用户系统、遥测

## Capabilities

### New Capabilities
- `audio-ingest`: 音频输入与解码——拖拽/选择入口、格式校验、解码为 16kHz 单声道 PCM、时长与格式业务规则
- `model-management`: 推理模型管理——设备能力检测、模型阶梯选择、下载进度与持久缓存、OOM 降级
- `speech-transcription`: 浏览器内语音转写——Worker 分块推理、流式段落输出、语言检测、时间戳连续性
- `transcript-export`: 文字稿呈现与导出——交互式文字稿、TXT/SRT/VTT 生成规则、剪贴板
- `trust-and-benchmarks`: 信任层——隐私架构说明与离线可用证明、基准数据页、SEO 长尾页骨架

### Modified Capabilities
(无——全新项目,不存在既有能力)
