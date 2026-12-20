import type { TranscriberPort } from "../../domain/ports";
import type { Segment, Transcript } from "../../domain/types";

/**
 * 转写桩:固定 3 段 canned 文字稿(0-3s),模拟流式推送与假加载进度。
 * 用途:阶段 0 端到端打通(T3);真实实现见 T6-T9 的 TransformersTranscriber。
 */
const CANNED_SEGMENTS: Segment[] = [
  { start: 0, end: 1, text: "This is the first segment." },
  { start: 1, end: 2, text: "The stub engine is speaking now." },
  { start: 2, end: 3, text: "Your audio never leaves this device." },
];

/** 假进度步进:模拟模型下载 0→1(带小延迟,浏览器可观察到动画) */
const PROGRESS_STEPS = [0, 0.2, 0.4, 0.6, 0.8, 1];
const STEP_DELAY_MS = 80;
const SEGMENT_DELAY_MS = 150;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class StubTranscriber implements TranscriberPort {
  private loaded = false;

  async load(
    _model: Parameters<TranscriberPort["load"]>[0],
    onProgress?: (ratio: number) => void
  ): Promise<void> {
    if (this.loaded) return; // 契约:load 幂等
    for (const ratio of PROGRESS_STEPS) {
      await sleep(STEP_DELAY_MS);
      onProgress?.(ratio);
    }
    this.loaded = true;
  }

  async transcribe(
    audio: Parameters<TranscriberPort["transcribe"]>[0],
    onSegment?: (segment: Segment) => void
  ): Promise<Transcript> {
    for (const segment of CANNED_SEGMENTS) {
      await sleep(SEGMENT_DELAY_MS); // stub:模拟流式逐段产出
      onSegment?.(segment);
    }
    return {
      segments: [...CANNED_SEGMENTS],
      language: "en",
      durationSec: audio.durationSec,
    };
  }
}
