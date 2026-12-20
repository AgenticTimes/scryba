/**
 * 端口(Protocol)定义 — 依赖倒置的接缝。
 *
 * 端到端策略:阶段 0 用 src/adapters/stubs/ 打通全流程;
 * 之后每个真实适配器(BrowserDecoder / TransformersTranscriber / RealExporter)
 * 逐一实现同端口替换,UI 层零改动。
 */
import type { DecodedAudio, ModelId, Segment, Transcript } from "./types";

/**
 * 解码端口:任意输入文件 → 标准化音频。
 * 业务规则(T5 实现):重采样至 16kHz 单声道;移动端 >30 分钟抛 TooLongError;
 * 不支持的格式抛 UnsupportedFormatError。
 */
export interface DecoderPort {
  decode(file: File): Promise<DecodedAudio>;
}

/**
 * 转写端口:模型加载与推理。
 * load 幂等:重复调用若已加载直接返回;onProgress 报模型下载进度 0~1。
 * transcribe 流式产出段落(onSegment),最终 resolve 完整 Transcript。
 */
export interface TranscriberPort {
  load(model: ModelId, onProgress?: (ratio: number) => void): Promise<void>;
  transcribe(
    audio: DecodedAudio,
    onSegment?: (segment: Segment) => void
  ): Promise<Transcript>;
}

/**
 * 导出端口:Transcript → 各种文本形态。
 * 实现为纯函数(无副作用、无 IO),下载与剪贴板由 UI 层负责。
 */
export interface ExporterPort {
  toTxt(t: Transcript): string;
  toSrt(t: Transcript): string;
  toVtt(t: Transcript): string;
}
