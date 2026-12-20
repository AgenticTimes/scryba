# Spec Delta

## Purpose
用可证伪的方式兑现隐私承诺(离线可完成转写),并以公开实测数据建立与竞品的信任差异。

## ADDED Requirements

### Requirement: 离线可用证明
在模型已缓存的前提下,断开网络 SHALL 仍可完成一次完整转写与导出。

#### Scenario: 断网转写
- **WHEN** DevTools 切换 offline 后用户转写已缓存模型可处理的音频
- **THEN** 转写与 TXT 导出全部成功

### Requirement: 隐私透明
系统 SHALL 公示完整网络请求清单(模型 CDN 之外为零请求),SHALL 不包含账号系统、默认遥测或数据上传。

#### Scenario: 网络请求审计
- **WHEN** DevTools Network 面板观察一次完整转写
- **THEN** 除模型 CDN 下载外无任何网络请求

### Requirement: 基准数据页
系统 SHALL 提供 /benchmarks/ 页面,包含三张表:① 各设备×模型实测速度;② 各模型 WER(未测项诚实标注"待测");③ 竞品限制对比(免费额度/上传/注册)。每张表 SHALL 标注测试方法与可复现脚本路径。

#### Scenario: 表格数据可溯源
- **WHEN** 访客查看表 1 任一速度数据
- **THEN** 页面注明生成该数据的脚本路径与运行方式

### Requirement: SEO 长尾页骨架
系统 SHALL 提供 5 个场景长尾页(timestamps / interview-free / m4a / wav / mp4),每页 title 与 H1 精确对位目标关键词,并包含 sitemap.xml 与 robots.txt。

#### Scenario: sitemap 覆盖
- **WHEN** 抓取 sitemap.xml
- **THEN** 包含首页、/benchmarks/ 与 5 个长尾页
