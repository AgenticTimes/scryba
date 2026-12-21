# Spec Delta

## MODIFIED Requirements

### Requirement: 下载与持久缓存
模型下载 SHALL 在用户首次点击转写时才触发(不阻塞首屏),下载进度 SHALL 实时可见;下载完成后进入 pipeline 初始化阶段时,UI SHALL 给出"初始化中"指示(不确定进度形态),SHALL NOT 长时间静止停留在 100%;缓存命中路径(零下载)在初始化期间 SHALL 同样给出加载中指示;模型 SHALL 通过 Cache API 持久化,后续访问 SHALL 零下载直接就绪。

#### Scenario: 首次与后续访问
- **WHEN** 用户首次点击转写,随后刷新页面再次转写
- **THEN** 首次显示下载进度条;刷新后显示"已就绪"且无网络模型请求

#### Scenario: 下载完成后的初始化反馈
- **WHEN** 权重文件全部下载完成(聚合进度到 100%),pipeline 初始化仍在进行
- **THEN** 进度条切换为"初始化中"的脉动形态,SHALL NOT 以 100% 静止状态等待初始化完成

#### Scenario: 缓存命中时的加载反馈
- **WHEN** Cache API 命中、本次加载无下载事件,且模型尚未就绪
- **THEN** UI 显示加载中指示直至就绪,SHALL NOT 长时间无反馈
