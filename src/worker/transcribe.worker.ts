/**
 * 转写 Web Worker:pipeline 生命周全在 Worker 内,主线程零阻塞。
 *
 * 协议(main → worker):
 *   { type: "load"; model: ModelId }
 *   { type: "transcribe"; pcm: Float32Array; durationSec: number }   // pcm 恒 16kHz mono
 * 协议(worker → main):
 *   { type: "progress"; ratio: number }
 *   { type: "load-done"; cached: boolean }
 *   { type: "segment"; segment: Segment }
 *   { type: "result"; transcript: Transcript }
 *   { type: "error"; phase: "load" | "transcribe"; message: string }
 *   { type: "downgraded"; notice: string }
 */
import { pipeline, env } from "@huggingface/transformers";
import { downgrade, shouldDowngradeOnError } from "../domain/ModelLadder";
import type { ModelId, Segment, Transcript } from "../domain/types";

// GitHub Pages 无本地模型目录;权重经 HF CDN,缓存走浏览器 Cache API
env.allowLocalModels = false;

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

/** ASR pipeline 的最小结构类型(避免耦合库内部类型) */
interface AsrPipeline {
  (
    audio: Float32Array,
    options: { return_timestamps: true }
  ): Promise<{
    text: string;
    chunks?: { timestamp: [number, number | null]; text: string }[];
  }>;
}

/** 与 DOM/WebWorker 双 lib 共存的类型安全通道 */
interface WorkerCtx {
  onmessage: ((e: MessageEvent) => void) | null;
  postMessage(message: unknown, transfer?: Transferable[]): void;
}
const ctx = self as unknown as WorkerCtx;

let instance: AsrPipeline | undefined;
let loadedModel: ModelId | undefined;

function report(out: unknown, transfer?: Transferable[]): void {
  ctx.postMessage(out, transfer);
}

async function load(model: ModelId): Promise<void> {
  if (loadedModel === model) return; // 幂等

  // 聚合各权重文件下载字节 → 总体 0~1;零下载 = Cache API 命中
  const files = new Map<string, { loaded: number; total: number }>();
  let sawDownload = false;
  const progress_callback = (e: ProgressEvent): void => {
    if (e.status === "progress" && e.file && e.total) {
      sawDownload = true;
      files.set(e.file, { loaded: e.loaded ?? 0, total: e.total });
      const loaded = [...files.values()].reduce((s, f) => s + f.loaded, 0);
      const total = [...files.values()].reduce((s, f) => s + f.total, 0);
      if (total > 0) report({ type: "progress", ratio: Math.min(loaded / total, 1) });
    }
  };

  instance = (await pipeline("automatic-speech-recognition", MODEL_REPOS[model], {
    dtype: DTYPE,
    progress_callback,
  })) as unknown as AsrPipeline;

  loadedModel = model;
  report({ type: "load-done", cached: !sawDownload });
}

async function runPipeline(pcm: Float32Array) {
  if (!instance) throw new Error("pipeline not initialized");
  return instance(pcm, { return_timestamps: true });
}

async function transcribe(pcm: Float32Array, durationSec: number): Promise<void> {
  let output;
  try {
    output = await runPipeline(pcm);
  } catch (err) {
    // 规则:错误含 memory → 降档一次重试(tiny 到底则原样抛出)
    const next = loadedModel && shouldDowngradeOnError(String(err)) ? downgrade(loadedModel) : null;
    if (!next) throw err;
    report({
      type: "downgraded",
      notice: `Out of memory on ${loadedModel} — switched down to ${next} (q8).`,
    });
    instance = undefined;
    loadedModel = undefined;
    await load(next);
    output = await runPipeline(pcm);
  }

  const segments: Segment[] = (
    output.chunks ?? [{ timestamp: [0, durationSec], text: output.text }]
  ).map((chunk) => ({
    start: chunk.timestamp[0],
    end: chunk.timestamp[1] ?? durationSec,
    text: chunk.text.trim(),
  }));

  const transcript: Transcript = {
    segments,
    language: "auto",
    durationSec,
  };

  for (const segment of segments) report({ type: "segment", segment });
  report({ type: "result", transcript });
}

ctx.onmessage = async (e: MessageEvent) => {
  const msg = e.data;
  try {
    if (msg.type === "load") {
      await load(msg.model);
    } else if (msg.type === "transcribe") {
      await transcribe(msg.pcm, msg.durationSec);
    }
  } catch (err) {
    report({
      type: "error",
      phase: msg.type === "load" ? "load" : "transcribe",
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
