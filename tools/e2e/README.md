# 端到端冒烟(无头 Chrome,真实转写)

覆盖:页面启动 / 格式错误路径 / 48kHz 立体声 wav → 16k mono 真转写 / TXT 导出 /
二次转写缓存路径(幂等 load-done 修复)/ **断网转写(隐私承诺)** / 控制台零错误。

## 运行

```bash
npm run build && npm run preview &     # dist 服务于 :4173
cd tools/e2e && npm init -y && npm i puppeteer-core@23
node e2e.mjs
```

- 默认找 macOS Chrome;其他平台改脚本里的 `CHROME`(或设 `CHROME_PATH` 环境变量)
- 首跑会从 HF CDN 下载模型(~50MB),之后走浏览器 Cache API
- 不进 CI:依赖本机 Chrome 二进制;CI 只跑 vitest

## 已知边界

- 离线 **reload** 需要 Service Worker(超 MVP 范围);验收语义 = 页面已加载后断网转写
- 未覆盖:3 分钟以上分块流式(T9)、30 分钟时长规则(T5)、m4a 样本(T4 spike)
