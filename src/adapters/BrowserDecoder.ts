import { UnsupportedFormatError } from "../domain/errors";
import type { DecoderPort } from "../domain/ports";
import type { DecodedAudio } from "../domain/types";

/**
 * AudioBuffer 的结构子集;DOM AudioBuffer 天然满足,测试可注入假对象。
 */
export interface AudioBufferLike {
  numberOfChannels: number;
  length: number;
  getChannelData(channel: number): Float32Array;
}

/**
 * 多声道 → 单声道:逐样本对左右声道取平均。
 * T4 的直通实现;T5 将随重采样一并替换为 OfflineAudioContext 全流程。
 */
export function mixToMono(buffer: AudioBufferLike): Float32Array {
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
 * T4 直通:不重采样,采样率如实返回;时长真实。声道混合为单声道平均。
 * T5:接入 OfflineAudioContext 重采样(恒 16kHz mono)+ TooLongError 领域规则。
 */
export class BrowserDecoder implements DecoderPort {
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

    return {
      pcm: mixToMono(buffer),
      sampleRate: buffer.sampleRate, // T4:如实返回;T5 起恒为 16000
      durationSec: buffer.duration,
    };
  }
}
