# 上线清单(Task 15 · scryba.dev)

> 代码侧已就绪:workflow(build→test→deploy)、多页 dist、public/CNAME。
> **2026-12-21 实况:scryba.dev 的 NS 仍指向 `pixel/byte.dns-parking.com`(Hostinger 停放),
> `curl https://scryba.dev` 返回 Hostinger 停放页(noindex)。域名尚未指向 GitHub Pages,
> 下面第 2 节是当前第一步。**(此前"已上线 200"的记录系仅核对状态码所致的误判,已纠正。)
> 以下每项需要人类在浏览器/GitHub/DNS 控制台操作,按顺序执行。

## 1. GitHub Pages 设置
- [ ] Settings → Pages → Source: **GitHub Actions**
- [ ] Settings → Pages → Custom domain: `scryba.dev`(首次需 DNS 生效)
- [ ] 勾选 **Enforce HTTPS**(证书签发后可用)

## 2. DNS(Hostinger 控制台 → 域名 scryba.dev → DNS 区域)
当前 NS 为 Hostinger 停放服务器,两种路径任选:
- [ ] **路径 A(推荐,保留 Hostinger NS):** 在 DNS 区域删除停放 A 记录,新增
      A `@` → `185.199.108.153` / `185.199.109.153` / `185.199.110.153` / `185.199.111.153`
      CNAME `www` → `AgenticTimes.github.io`
- [ ] **路径 B:** 把 NS 改为你的 DNS 服务商(或 GitHub Pages 支持的 DNS),再配同样记录
- [ ] `dig +short scryba.dev NS` 不再返回 `dns-parking.com`;`dig scryba.dev` 返回 185.199.x.153

## 3. 首次部署验证
- [ ] Actions 全绿(https://github.com/AgenticTimes/scryba/actions)
- [ ] `curl -s https://scryba.dev | head -c 200` 出现 `scryba — private transcription`(而非 Parked 页)
- [ ] https://scryba.dev 打开工具页;/benchmarks/ /privacy/ /m4a/ 均 200
- [ ] 浏览器锁图标:HTTPS 生效(Enforce HTTPS 后)

## 4. 端到端线上验收(验收总纲)
- [x] 桌面 Chrome:真实语音 m4a → 转写 → SRT 下载 → VLC 字幕正常
      —— 已在与 GH Pages 同构的 preview 构建上无头实证(e2e-prod.mjs P0–P4,5/5;
      VLC soverlay 烧录帧核对一致,见 docs/spikes/vlc-srt-render-3s.png);
      DNS 切换后建议对 https://scryba.dev 复跑一次 `E2E_BASE=https://scryba.dev node tools/e2e/e2e-prod.mjs`
- [ ] DevTools offline + 已缓存模型:完成一次转写(preview 构建已 PASS;线上复验一次)
- [ ] 手机(Safari/Chrome):完成一次真实转写(<30min)← 需真机
- [x] Lighthouse(2026-12-21,preview 构建,.mobile 默认模拟 + desktop):
      mobile **perf=100 / SEO=100 / a11y=95 / BP=96**;desktop perf=98 / SEO=100;
      SEO ≥90、性能 ≥85 均达标。线上切换后建议复核一次
      (`npx lighthouse https://scryba.dev --only-categories=performance,seo`)
