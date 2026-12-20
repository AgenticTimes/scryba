# Spec Delta

## Purpose
按设备能力选择合适的 Whisper 模型,管理其下载、持久缓存与降级,使免费本地推理在不同硬件上都有可用体验。

## ADDED Requirements

### Requirement: 设备自适应选型
系统 SHALL 依据设备能力自动选择模型:支持 WebGPU 的桌面端选择 base(q8);不支持 WebGPU 的桌面端选择 tiny(q8);移动端选择 tiny(q8);用户手动选择 SHALL 优先于自动规则。

#### Scenario: 桌面 Chrome(支持 WebGPU)
- **WHEN** 桌面端 Chrome 检测到 WebGPU adapter
- **THEN** 自动选择 base q8 并在界面显示所选档位与原因

### Requirement: 下载与持久缓存
模型下载 SHALL 在用户首次点击转写时才触发(不阻塞首屏),下载进度 SHALL 实时可见;模型 SHALL 通过 Cache API 持久化,后续访问 SHALL 零下载直接就绪。

#### Scenario: 首次与后续访问
- **WHEN** 用户首次点击转写,随后刷新页面再次转写
- **THEN** 首次显示下载进度条;刷新后显示"已就绪"且无网络模型请求

### Requirement: 版本锁定
每个模型 SHALL 锁定到具体版本修订,基准数据 SHALL 标注模型与库版本号。

#### Scenario: 基准数据标注版本
- **WHEN** /benchmarks/ 页展示任一速度或 WER 数据
- **THEN** 该行同时标注模型 revision 与 transformers.js 版本号

### Requirement: 内存不足降级
推理发生内存不足错误时,系统 SHALL 自动降档至更小模型重试一次,并显示降档提示;连续失败 SHALL 显示错误与建议。

#### Scenario: small 模型推理内存不足
- **WHEN** 用户手动选择 small 且推理抛出内存不足
- **THEN** 系统自动降为 tiny 重试一次并显示"已自动降档"提示
