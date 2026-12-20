import { downgrade, shouldDowngradeOnError } from "../domain/ModelLadder";
import type { TranscriberPort } from "../domain/ports";
import type { DecodedAudio, ModelId, Segment, Transcript } from "../domain/types";

/**
 * 真实转写器:transformers.js v3(锁 3.8.1)+ Xenova/whisper q8。
 * 版本锁定是基准数据可比的前提(Global Constraints),勿升级为浮动范围。
 *
 * T6:主线程 pipeline(T8 移入 Web Worker);load 懒加载,首屏不加载模型。
 * 模型经 HF CDN 下载,权重缓存走浏览器 Cache API(默认开启)。
 */

/** ModelId → HuggingFace 仓库(q8 量化权重) */
const MODEL_REPOS: Record<ModelId, string> = {
  tiny: "Xenova/whisper-tiny",
  base: "Xenova/whisper-base",
  small: "Xenova/whisper-small",
};

const DTYPE = "q8" as const;

/** progress_callback 事件的结构子集(按需字段) */
interface ProgressEvent {
  status: "initiate" | "download" | "progress" | "done" | "ready";
  file?: string;
  loaded?: number;
  total?: number;
}

/** ASR pipeline 的最小结构类型(避免引入库内部类型的强耦合) */
interface AsrPipeline {
  (
    audio: Float32Array,
    options: { return_timestamps: true }
  ): Promise<{
    text: string;
    chunks?: { timestamp: [number, number | null]; text: string }[];
  }>;
}

export class TransformersTranscriber implements TranscriberPort {
  private pipeline?: AsrPipeline;
  private loadedModel?: ModelId;
  /** 最近一次 load 是否零下载(Cache API 命中)——供 UI 显示"已就绪" */
  lastLoadWasCached = false;
  /** 最近一次 OOM 自动降档的用户可见文案;无降档为 null */
  lastDowngradeNotice: string | null = null;

  async load(
    model: ModelId,
    onProgress?: (ratio: number) => void
  ): Promise<void> {
    if (this.loadedModel === model) return; // 契约:load 幂等

    // 动态 import:transformers.js 体积大,不进首屏包
    const { pipeline, env } = await import("@huggingface/transformers");
    env.allowLocalModels = false; // GitHub Pages 无本地模型目录

    // 聚合各权重文件的下载字节 → 总体进度 0~1;零下载 = 缓存命中
    const files = new Map<string, { loaded: number; total: number }>();
    let sawDownload = false;
    const progress_callback = (e: ProgressEvent): void => {
      if (e.status === "progress" && e.file && e.total) {
        sawDownload = true;
        files.set(e.file, { loaded: e.loaded ?? 0, total: e.total });
        const loaded = [...files.values()].reduce((s, f) => s + f.loaded, 0);
        const total = [...files.values()].reduce((s, f) => s + f.total, 0);
        if (total > 0) onProgress?.(Math.min(loaded / total, 1));
      }
    };

    this.pipeline = (await pipeline("automatic-speech-recognition", MODEL_REPOS[model], {
      dtype: DTYPE,
      progress_callback,
    })) as unknown as AsrPipeline;

    this.lastLoadWasCached = !sawDownload;
    onProgress?.(1);
    this.loadedModel = model;
  }

  async transcribe(
    audio: DecodedAudio,
    onSegment?: (segment: Segment) => void
  ): Promise<Transcript> {
    if (!this.pipeline) await this.load(this.loadedModel ?? "tiny");

    let output;
    try {
      output = await this.runPipeline(audio);
    } catch (err) {
      // 规则:错误含 memory → 降档一次重试(Tiny 到底则原样抛出)
      const current = this.loadedModel;
      const next = current && shouldDowngradeOnError(String(err)) ? downgrade(current) : null;
      if (!next) throw err;
      this.lastDowngradeNotice =
        `Out of memory on ${current} — switched down to ${next} (q8).`;
      await this.resetTo(next);
      output = await this.runPipeline(audio);
    }

    const segments: Segment[] = (
      output.chunks ?? [{ timestamp: [0, audio.durationSec], text: output.text }]
    ).map((chunk) => ({
      start: chunk.timestamp[0],
      end: chunk.timestamp[1] ?? audio.durationSec,
      text: chunk.text.trim(),
    }));

    for (const segment of segments) onSegment?.(segment);

    return { segments, language: "auto", durationSec: audio.durationSec };
  }

  private async runPipeline(audio: DecodedAudio) {
    const pipe = this.pipeline; // 局部别名:TS 无法跨 await 收窄成员
    if (!pipe) throw new Error("ASR pipeline failed to initialize");
    return pipe(audio.pcm, { return_timestamps: true });
  }

  /** 强制切换模型:清空幂等状态后重载(OOM 后的原地降档) */
  private async resetTo(model: ModelId): Promise<void> {
    this.pipeline = undefined;
    this.loadedModel = undefined;
    await this.load(model);
  }
}
