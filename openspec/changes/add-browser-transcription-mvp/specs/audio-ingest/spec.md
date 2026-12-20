# Spec Delta

## Purpose
接受音频输入并将其规范化为 16kHz 单声道 PCM,是转写管线的唯一入口;所有格式的解码与校验规则集中于此能力。

## ADDED Requirements

### Requirement: 音频文件输入
系统 SHALL 提供拖拽与文件选择两种方式接收音频文件,支持格式为 mp3 / wav / m4a / ogg / flac。

#### Scenario: 拖入 iPhone 录音(m4a)
- **WHEN** 用户拖入一段 m4a 文件
- **THEN** 系统显示该文件的真实时长,误差不超过 0.5 秒

#### Scenario: 拖入不支持的文件类型
- **WHEN** 用户拖入 .txt 等非音频文件
- **THEN** 系统提示"不支持的格式"并保持可继续选择其他文件

### Requirement: 输出音频规范
解码输出 SHALL 为 16000 Hz、单声道、32 位浮点 PCM;多声道输入 SHALL 平均合并,采样率 SHALL 重采样至 16000 Hz。

#### Scenario: 48kHz 立体声输入
- **WHEN** 输入 48kHz 立体声、时长 D 秒的音频
- **THEN** 输出 PCM 长度为 D × 16000 个采样点,每个采样点为左右声道均值

### Requirement: 时长限制
移动端 SHALL 对超过 30 分钟的音频抛出 `TooLongError`,并给出"使用桌面端或等待云端档"的引导文案;桌面端 SHALL 不设此限制。

#### Scenario: 移动端超长文件
- **WHEN** 移动端用户提交 31 分钟音频
- **THEN** 系统显示时长上限提示且不开始转写

### Requirement: 本地解码
解码过程 SHALL 完全在本地执行,不产生任何网络请求。

#### Scenario: 解码过程零网络请求
- **WHEN** DevTools Network 面板观察解码阶段
- **THEN** 无任何网络请求产生
