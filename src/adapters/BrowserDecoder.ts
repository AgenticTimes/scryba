import { UnsupportedFormatError } from "../domain/errors";
import type { DecoderPort } from "../domain/ports";
import type { DecodedAudio } from "../domain/types";
import { assertDurationAllowed, resampleTo16k } from "./Resampler";

export interface BrowserDecoderOptions {
  /** 移动端启用 30 分钟时长上限(Global Constraints);由 UA 判定注入 */
  mobile?: boolean;
}

/**
 * AudioBuffer 的结构子集;DOM AudioBuffer 天然满足,测试可注入假对象。
 */
export interface AudioBufferLike {
  numberOfChannels: number;
  length: number;
  getChannelData(channel: number): Float32Array<ArrayBuffer>;
}

/**
 * 多声道 → 单声道:逐样本对左右声道取平均。
 * T4 的直通实现;T5 将随重采样一并替换为 OfflineAudioContext 全流程。
 */
export function mixToMono(buffer: AudioBufferLike): Float32Array<ArrayBuffer> {
  if (buffer.numberOfChannels === 1) {
    return buffer.getChannelData(0).slice(); // 脱离 AudioBuffer 的活视图,持有独立副本
  }
  const out = new Float32Array(buffer.length);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < out.length; i++) out[i] += data[i] / buffer.numberOfChannels;
  }
  return out;
}

/**
 * 浏览器解码器:Web Audio decodeAudioData 真实解码,格式支持由浏览器内置解码器决定
 * (mp3 / m4a(AAC) / wav / ogg / flac)。
 *
 * T5 管线:decodeAudioData → 时长规则 → 多声道平均 → 16kHz 重采样。
 * 输出恒为 16kHz mono;时长规则(移动端 30min 上限)见 Resampler.assertDurationAllowed。
 */
export class BrowserDecoder implements DecoderPort {
  private readonly mobile: boolean;

  constructor(options: BrowserDecoderOptions = {}) {
    this.mobile = options.mobile ?? false;
  }

  async decode(file: File): Promise<DecodedAudio> {
    const bytes = await file.arrayBuffer();

    // OfflineAudioContext 仅用于解码(不播放、不受自动播放策略约束)
    const ctx = new OfflineAudioContext(1, 1, 44100);
    let buffer: AudioBuffer;
    try {
      buffer = await ctx.decodeAudioData(bytes);
    } catch {
      throw new UnsupportedFormatError(file.type || file.name);
    }

    assertDurationAllowed(buffer.duration, this.mobile);

    const mono = mixToMono(buffer);
    const pcm = await resampleTo16k(mono, buffer.sampleRate);

    return {
      pcm,
      sampleRate: 16000, // 重采样规则保证(Resampler.TARGET_SAMPLE_RATE)
      durationSec: pcm.length / 16000, // 与 pcm.length / sampleRate 不变式一致
    };
  }
}
