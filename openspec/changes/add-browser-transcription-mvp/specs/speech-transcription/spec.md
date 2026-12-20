# Spec Delta

## Purpose
在 Web Worker 中执行分块推理,产出带连续时间戳的流式文字稿,主线程全程不阻塞。

## ADDED Requirements

### Requirement: Worker 内推理
推理 SHALL 在 Web Worker 中执行;推理期间主线程 SHALL 保持可交互(页面滚动/拖动不卡顿)。

#### Scenario: 转写期间操作页面
- **WHEN** 转写进行中用户滚动或拖拽页面
- **THEN** 界面无卡顿

### Requirement: 分块流式输出
超过单窗口的音频 SHALL 按 30 秒窗口、5 秒重叠分块推理;每完成一个窗口 SHALL 立即输出该窗口段落;跨窗口时间戳 SHALL 重映射且严格单调递增。

#### Scenario: 3 分钟音频流式转写
- **WHEN** 转写 3 分钟音频
- **THEN** 段落分多次逐步出现,导出预览中时间码单调递增、无重叠

### Requirement: 语言检测
系统 SHALL 支持自动检测音频语言并显示检测结果,同时允许用户手动指定 90+ 语言之一;手动指定 SHALL 优先。

#### Scenario: 自动检测显示
- **WHEN** 用户未手动指定语言并转写一段英文音频
- **THEN** 结果面板显示检测到的语言为 English

### Requirement: 转写结果结构
转写结果 SHALL 包含:逐段(开始/结束/文本)列表、检测或指定的语言、音频总时长。

#### Scenario: 结构完整性
- **WHEN** 任一次转写完成
- **THEN** 结果包含至少一个段落且语言与总时长字段非空
