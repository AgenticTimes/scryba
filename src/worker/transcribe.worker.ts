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
 *   { type: "window-progress"; index: number; total: number }   // 每窗口推理开始前上报(1-based)
 *   { type: "result"; transcript: Transcript }
 *   { type: "error"; phase: "load" | "transcribe"; message: string }
 *   { type: "downgraded"; notice: string }
 */
import { pipeline, env } from "@huggingface/transformers";
import { downgrade, shouldDowngradeOnError } from "../domain/ModelLadder";
import { mergeChunkSegments, planChunks, remapSegment } from "../domain/ChunkPlan";
import type { ModelId, Segment, Transcript } from "../domain/types";

const SAMPLE_RATE = 16000;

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

/** 窗口推理输出结构 */
type PipelineOutput = Awaited<ReturnType<AsrPipeline>>;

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
  if (loadedModel === model) {
    // 幂等:仍需应答 load-done,否则主线程代理的 Promise 永不 resolve(二转挂起)
    report({ type: "load-done", cached: true });
    return;
  }

  // 聚合各权重文件下载字节 → 总体 0~1;零下载/瞬时突发 = Cache API 命中
  const files = new Map<string, { loaded: number; total: number }>();
  let sawDownload = false;
  let firstProgressAt = 0;
  let lastProgressAt = 0;
  const progress_callback = (e: ProgressEvent): void => {
    if (e.status === "progress" && e.file && e.total) {
      sawDownload = true;
      const now = Date.now();
      if (!firstProgressAt) firstProgressAt = now;
      lastProgressAt = now;
      files.set(e.file, { loaded: e.loaded ?? 0, total: e.total });
      const loaded = [...files.values()].reduce((s, f) => s + f.loaded, 0);
      const total = [...files.values()].reduce((s, f) => s + f.total, 0);
      if (total > 0) {
        // MP-3 修正:裸聚合比,无单调钳制 —— 原钳制在并行下载下会被"小文件先完成"
        // 的瞬时 sum=1 锁死在 100%(实测 4170/4170 事件全为 1),进度条从假死变真实爬升;
        // 新文件加入 map 造成的微小回退由 UI width transition(.1s)平滑
        report({ type: "progress", ratio: Math.min(loaded / total, 1) });
      }
    }
  };

  instance = (await pipeline("automatic-speech-recognition", MODEL_REPOS[model], {
    dtype: DTYPE,
    progress_callback,
  })) as unknown as AsrPipeline;

  loadedModel = model;
  // transformers 对 Cache 命中也发 loaded=total 的瞬时 progress 事件,
  // 故"缓存直读"= 无事件,或进度事件时间窗 <300ms(真实网络不可能 300ms 拉完 20MB+)
  const cached = !sawDownload || lastProgressAt - firstProgressAt < 300;
  report({ type: "load-done", cached });
}

async function runPipeline(pcm: Float32Array) {
  if (!instance) throw new Error("pipeline not initialized");
  return instance(pcm, { return_timestamps: true });
}

async function transcribeWindow(pcm: Float32Array): Promise<PipelineOutput> {
  try {
    return await runPipeline(pcm);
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
    return runPipeline(pcm);
  }
}

/** 窗口推理输出 → 局部段(局部时间戳,秒) */
function outputToSegments(
  output: { text: string; chunks?: { timestamp: [number, number | null]; text: string }[] },
  windowSec: number
): Segment[] {
  return (
    output.chunks ?? [{ timestamp: [0, windowSec], text: output.text }]
  ).map((chunk) => ({
    start: chunk.timestamp[0],
    end: chunk.timestamp[1] ?? windowSec,
    text: chunk.text.trim(),
  }));
}

async function transcribe(pcm: Float32Array, durationSec: number): Promise<void> {
  // T9:30s 窗口 + 5s 重叠分块;逐窗推理、逐段推送(流式出字)
  const plan = planChunks(durationSec);
  let merged: Segment[] = [];
  const reported = new Set<Segment>(); // 引用级差集:sorted insert 可能插在旧段之前,slice(before) 会错报

  for (const [i, window] of plan.entries()) {
    const from = Math.floor(window.start * SAMPLE_RATE);
    const to = Math.floor(window.end * SAMPLE_RATE);
    const slice = pcm.slice(from, to);

    report({ type: "window-progress", index: i + 1, total: plan.length });
    const output = await transcribeWindow(slice);
    const local = outputToSegments(output, window.end - window.start);
    const global = local
      .map((s) => remapSegment(s, window.start))
      .filter((s) => s.text.length > 0);

    merged = mergeChunkSegments(merged, global);
    for (const segment of merged) {
      if (!reported.has(segment)) {
        reported.add(segment);
        report({ type: "segment", segment });
      }
    }
  }

  const transcript: Transcript = {
    segments: merged,
    language: "auto", // Whisper 自动检测;UI 显示 auto
    durationSec,
  };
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
