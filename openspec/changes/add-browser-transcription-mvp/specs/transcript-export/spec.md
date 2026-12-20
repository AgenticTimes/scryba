# Spec Delta

## Purpose
将转写结果以交互方式呈现,并生成符合字幕规范的 TXT / SRT / VTT 文件。

## ADDED Requirements

### Requirement: 交互式文字稿
文字稿 SHALL 逐段时间戳展示;点击任一段时间 SHALL 将音频播放位置跳转到该时间点。

#### Scenario: 点击时间戳
- **WHEN** 用户点击"00:35"开始的段落
- **THEN** 音频播放位置跳转到 35 秒处开始播放

### Requirement: TXT 导出
TXT 导出 SHALL 包含标题行与逐段"时间戳 + 文本"内容,并支持剪贴板复制。

#### Scenario: 下载 TXT
- **WHEN** 用户点击下载 TXT
- **THEN** 得到的文件首行为标题行且逐段包含时间戳与文本

### Requirement: SRT 生成规则
SRT 输出 SHALL 遵循:段号从 1 递增;时间码格式 `hh:mm:ss,mmm`(毫秒分隔符为逗号);每段文本可多行;无段时输出空串;结束时间早于开始时间 SHALL 视为非法输入并抛错。

#### Scenario: 标准 SRT 导出
- **WHEN** 转写结果包含 3 段有效文本
- **THEN** 导出文件可被 VLC 作为字幕正常加载(人工验证一次)

### Requirement: VTT 生成规则
VTT 输出 SHALL 以 `WEBVTT` 头开始,时间码格式 `hh:mm:ss.mmm`(毫秒分隔符为点)。

#### Scenario: 标准 VTT 导出
- **WHEN** 转写结果包含 3 段有效文本
- **THEN** 导出文件以 WEBVTT 头开始,时间码毫秒分隔符为点

### Requirement: 剪贴板复制
复制操作 SHALL 在无用户手势的编程调用下仍写入系统剪贴板(执行 Clipboard API 或降级 execCommand)。

#### Scenario: 点击复制
- **WHEN** 用户点击复制按钮
- **THEN** 系统剪贴板内容与面板文字稿一致
