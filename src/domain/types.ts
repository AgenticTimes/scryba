/**
 * 领域类型 — 转写管线的核心数据结构。
 *
 * 设计约定:
 * - 这些类型是"端口-适配器"架构的公共语言,Stub 与真实实现必须都满足它们
 * - 时间单位一律为秒(number,浮点),导出层负责换算成 SRT/VTT 的时间码字符串
 * - 音频一律为 16kHz 单声道 Float32(-1.0 ~ 1.0),Whisper 的标准输入格式
 */

/**
 * 模型档位。尺寸差异 = 免费/付费的天然分界线:
 * - 本地免费档永远只用 tiny/base/small(42-250MB,浏览器可承受)
 * - medium/large 属于云端付费档,不在本地下载(见 design.md D3)
 */
export type ModelId = "tiny" | "base" | "small";

/** 解码后的标准化音频:全流程(预处理/推理/导出)只认这个形态 */
export interface DecodedAudio {
  /** 单声道浮点采样,-1.0 ~ 1.0;长度 = durationSec × 16000 */
  pcm: Float32Array;
  /** T4 直通阶段如实返回真实采样率;T5 重采样落地后恒为 16000(届时收窄回字面量) */
  sampleRate: number;
  /** 音频秒数;与 pcm.length / sampleRate 一致 */
  durationSec: number;
}

/** 一段转写结果:Whisper 的一个可断句单元 */
export interface Segment {
  /** 段开始时间(秒,含) */
  start: number;
  /** 段结束时间(秒,不含);不变式:start < end,且段间按 start 升序 */
  end: number;
  /** 该段文本(不含换行;多行由导出层决定) */
  text: string;
}

/** 一次完整转写的结果 */
export interface Transcript {
  /** 按 start 升序排列的段列表;空数组 = 未检测到语音 */
  segments: Segment[];
  /** 检测到的语言(BCP-47 短码,如 "en"/"zh")或用户手动指定的语言 */
  language: string;
  /** 音频总时长(秒)= DecodedAudio.durationSec */
  durationSec: number;
}

/** 推理过程中的即时状态(用于进度条与流式段落) */
export type TranscribeEvent =
  | { kind: "model-progress"; ratio: number } // 模型下载进度 0~1
  | { kind: "segment"; segment: Segment } // 流式:一段完成即推
  | { kind: "done"; transcript: Transcript }
  | { kind: "error"; message: string };
