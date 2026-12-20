# 上线清单(Task 15 · scryba.dev)

> 代码侧已就绪:workflow(build→test→deploy)、多页 dist、public/CNAME。
> 以下每项需要人类在浏览器/GitHub/DNS 控制台操作,按顺序执行。

## 1. GitHub Pages 设置
- [ ] Settings → Pages → Source: **GitHub Actions**
- [ ] Settings → Pages → Custom domain: `scryba.dev`(首次需 DNS 生效)
- [ ] 勾选 **Enforce HTTPS**(证书签发后可用)

## 2. DNS(域名注册商处)
- [ ] A 记录:`185.199.108.153` / `185.199.109.153` / `185.199.110.153` / `185.199.111.153`
- [ ] (或 CNAME 记录:`<user>.github.io`,仅子域名场景)
- [ ] `dig scryba.dev` 返回上述 IP

## 3. 首次部署验证
- [ ] Actions 全绿(https://github.com/<user>/<repo>/actions)
- [ ] https://scryba.dev 打开占位页;/benchmarks/ /privacy/ /with-timestamps/ 均 200
- [ ] 浏览器锁图标:HTTPS 生效

## 4. 端到端线上验收(验收总纲)
- [ ] 桌面 Chrome:拖真实 m4a → 转写 → SRT 下载 → VLC 字幕正常
- [ ] DevTools offline + 已缓存模型:完成一次转写(隐私承诺可证伪)
- [ ] 手机(Safari/Chrome):完成一次真实转写(<30min)
- [ ] Lighthouse:Performance ≥85 / SEO ≥90
