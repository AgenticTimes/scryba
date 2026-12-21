# 端到端冒烟(无头 Chrome,真实转写)

覆盖:页面启动 / 格式错误路径 / 48kHz 立体声 wav → 16k mono 真转写 / TXT 导出 /
二次转写缓存路径(幂等 load-done 修复)/ **断网转写(隐私承诺)** / 200s 分块流式 /
移动端 31min→TooLongError / 控制台零错误。

## 运行

```bash
npm run build && npm run preview &     # dist 服务于 :4173
cd tools/e2e && npm i puppeteer-core@23
ffmpeg -f lavfi -i "sine=frequency=440:duration=1866" -ar 16000 -ac 1 ../../dist/e2e-long.wav  # T-I 夹具(不进库)
node e2e.mjs
```

- 默认找 macOS Chrome;其他平台改脚本里的 `CHROME`(或设 `CHROME_PATH` 环境变量)
- 首跑会从 HF CDN 下载模型(~50MB),之后走浏览器 Cache API
- 不进 CI:依赖本机 Chrome 二进制;CI 只跑 vitest

## 附属脚本

- `e2e-prod.mjs`:真实语音 m4a(say→AAC 生成)拖入 → 面板时长 ±0.5s → SRT/VTT 下载规则校验。
  `E2E_BASE=https://scryba.dev` 即为线上验收(DNS 切换后);默认 localhost:4173(preview 构建)
- `decode-probe.mjs`:T4 spike——无头 Chrome 直接 `decodeAudioData` 与 ffprobe 对照,
  数据回填 docs/spikes/m4a-decode.md

## 已知边界

- 离线 **reload** 需要 Service Worker(超 MVP 范围);验收语义 = 页面已加载后断网转写
- m4a 样本为合成语音(say→AAC);iPhone 语音备忘录真机样本与 Safari 行待人工(docs/spikes/m4a-decode.md)
- 线上验收:scryba.dev DNS 仍停放于 Hostinger(见 docs/deploy-checklist.md)
