# scryba — private transcription

**拖入音频 → 浏览器本地转写 → 导出文字稿。数据永不出设备。**

[scryba.dev](https://scryba.dev) · 免费无限量 · 无账号 · 零上传 · 零遥测

## 是什么

scryba 是一个纯前端静态 SPA:Whisper 语音识别模型(transformers.js v3)完整运行在你的浏览器标签页里。

- **隐私**:音频从解码到推理全在本地,DevTools offline 模式下(模型已缓存)照样完成转写 —— 隐私承诺可证伪
- **免费无限**:本地推理没有服务器成本,所以没有免费额度墙
- **导出**:TXT(带时间戳)/ SRT / VTT;剪贴板一键复制

## 为什么

云端转写 SaaS 要你上传录音、注册账号、忍受每月分钟数限制。
采访素材、医疗录音、私人语音备忘 —— 这些东西根本不该离开你的设备。
浏览器已经强到能本地跑 Whisper:tiny 档 ~40MB,Apple Silicon Chrome 实测 **11.4× 实时速度**。

## 使用

1. 打开 [scryba.dev](https://scryba.dev)
2. 拖入音频文件(mp3 / m4a / wav / ogg / flac;桌面不限时长,移动端 ≤30 分钟)
3. 首次转写会下载模型(之后走浏览器缓存),转写完成后导出

## 自托管

```bash
npm ci
npm run test     # vitest
npm run build    # → dist/(静态文件,任意静态托管即可)
```

`dist/` 可部署到任何静态托管(GitHub Pages / Netlify / nginx)。
模型权重走 Hugging Face CDN,用户浏览器缓存 —— 自托管无需镜像模型文件。

## 基准与透明

- [设备速度 / WER / 竞品对比](https://scryba.dev/benchmarks/) — 全部数字可溯源到 `tools/bench/` 脚本,没实测的诚实标"待测"
- [隐私页](https://scryba.dev/privacy/) — 完整网络请求清单:只有 HF CDN 一次性模型下载

## 架构

Vite + TypeScript(无 UI 框架,vanilla DOM + 手写状态机)。
端口-适配器架构:`DecoderPort` / `TranscriberPort` / `ExporterPort`,
推理在 Web Worker(主线程零阻塞),长音频 30s 窗口 + 5s 重叠分块。

## 致谢

- [transformers.js](https://github.com/huggingface/transformers.js)(v3.8.1)— 浏览器内推理引擎
- [Whisper](https://github.com/openai/whisper)(OpenAI)— 模型本身
- [Xenova](https://huggingface.co/Xenova)— ONNX 权重量化

## License

**scryba Non-Commercial License(MIT-NC v2)** —— 基于 [PolyForm Noncommercial 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0)(SPDX 唯一收录的非商业许可证)改写:

- ✅ 允许:非商业用途(个人 / 教育 / 研究 / 非营利)使用、修改、分发
- ❌ 禁止:商业用途(PolyForm 定义:`primarily intended for or directed toward commercial advantage or monetary compensation`)
- ❌ 禁止:用于训练 / 微调 / 蒸馏 / 评测任何机器学习模型(不限商业与否)
- ❌ 特别排除:Anthropic P.B.C. 及其关联方,任何用途(含非商业)
- 违约自动终止;保留 fair use 等法定权利;公开托管/展示不授予权利
- Whisper 模型与 transformers.js 遵循其自身 license

完整条款见 [LICENSE](LICENSE)。注:MIT-NC 非 SPDX 识别码,依赖方请以 LICENSE 文件为准。
