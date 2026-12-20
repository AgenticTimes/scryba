import type { DecoderPort } from "../../domain/ports";
import type { DecodedAudio } from "../../domain/types";

/**
 * 解码桩:无视输入文件,恒产出 3 秒 440Hz 正弦波(16kHz 单声道)。
 * 用途:阶段 0 端到端打通(T3),让下游转写/导出先有合法音频可吃。
 * 真实实现见 T4/T5 的 BrowserDecoder。
 */
const SAMPLE_RATE = 16000 as const;
const DURATION_SEC = 3;
const TONE_HZ = 440;

export class StubDecoder implements DecoderPort {
  async decode(_file: File): Promise<DecodedAudio> {
    const pcm = new Float32Array(SAMPLE_RATE * DURATION_SEC);
    for (let i = 0; i < pcm.length; i++) {
      pcm[i] = Math.sin((2 * Math.PI * TONE_HZ * i) / SAMPLE_RATE);
    }
    return { pcm, sampleRate: SAMPLE_RATE, durationSec: DURATION_SEC };
  }
}
