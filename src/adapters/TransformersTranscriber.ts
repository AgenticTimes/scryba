import type { TranscriberPort } from "../domain/ports";
import type { DecodedAudio, ModelId, Segment, Transcript } from "../domain/types";

/**
 * 真实转写器(T8 起):Web Worker 代理。
 * pipeline 生命周全在 Worker 内(main 线程零阻塞);本类只负责:
 * - 实现 TranscriberPort,把调用翻译成 postMessage 协议
 * - 把 progress/segment 事件桥接回调用方回调
 * - 外露 lastLoadWasCached / lastDowngradeNotice 供 UI 展示
 */
interface WorkerInbound {
  type: "load" | "transcribe";
  model?: ModelId;
  pcm?: Float32Array;
  durationSec?: number;
}

type WorkerOutbound =
  | { type: "progress"; ratio: number }
  | { type: "load-done"; cached: boolean }
  | { type: "segment"; segment: Segment }
  | { type: "window-progress"; index: number; total: number }
  | { type: "result"; transcript: Transcript }
  | { type: "downgraded"; notice: string }
  | { type: "error"; phase: "load" | "transcribe"; message: string };

export class TransformersTranscriber implements TranscriberPort {
  private worker?: Worker; // 惰性构造:871KB 引擎包不进首屏(首次 load 才起 worker,T15 TBT)
  private progressCb?: (ratio: number) => void;
  private segmentCb?: (segment: Segment) => void;
  private windowCb?: (index: number, total: number) => void;
  private loadResolve?: () => void;
  private loadReject?: (err: Error) => void;
  private transcribeResolve?: (t: Transcript) => void;
  private transcribeReject?: (err: Error) => void;

  /** 最近一次 load 是否零下载(Cache API 命中)——供 UI 显示"已就绪" */
  lastLoadWasCached = false;
  /** 最近一次 OOM 自动降档的用户可见文案;无降档为 null */
  lastDowngradeNotice: string | null = null;

  private ensureWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(new URL("../worker/transcribe.worker.ts", import.meta.url), {
        type: "module",
      });
      this.worker.onmessage = (e: MessageEvent<WorkerOutbound>) => this.route(e.data);
      this.worker.onerror = (e) => {
        const err = new Error(`worker error: ${e.message || "unknown"}`);
        this.loadReject?.(err);
        this.transcribeReject?.(err);
      };
    }
    return this.worker;
  }

  private route(msg: WorkerOutbound): void {
    switch (msg.type) {
      case "progress":
        this.progressCb?.(msg.ratio);
        break;
      case "load-done":
        this.lastLoadWasCached = msg.cached;
        this.loadResolve?.();
        break;
      case "segment":
        this.segmentCb?.(msg.segment);
        break;
      case "window-progress":
        this.windowCb?.(msg.index, msg.total);
        break;
      case "result":
        this.transcribeResolve?.(msg.transcript);
        break;
      case "downgraded":
        this.lastDowngradeNotice = msg.notice;
        break;
      case "error":
        if (msg.phase === "load") this.loadReject?.(new Error(msg.message));
        else this.transcribeReject?.(new Error(msg.message));
        break;
    }
  }

  private send(msg: WorkerInbound, transfer?: Transferable[]): void {
    // DOM Worker.postMessage 走 StructuredSerializeOptions 选项对象
    this.ensureWorker().postMessage(msg, transfer ? { transfer } : undefined);
  }

  async load(model: ModelId, onProgress?: (ratio: number) => void): Promise<void> {
    this.progressCb = onProgress;
    await new Promise<void>((resolve, reject) => {
      this.loadResolve = resolve;
      this.loadReject = reject;
      this.send({ type: "load", model });
    });
  }

  async transcribe(
    audio: DecodedAudio,
    onSegment?: (segment: Segment) => void,
    onWindowProgress?: (index: number, total: number) => void
  ): Promise<Transcript> {
    this.segmentCb = onSegment;
    this.windowCb = onWindowProgress;
    this.lastDowngradeNotice = null;
    return new Promise<Transcript>((resolve, reject) => {
      this.transcribeResolve = resolve;
      this.transcribeReject = reject;
      // pcm 以 Transferable 交接(零拷贝);交接后主线程不再读它
      this.send(
        { type: "transcribe", pcm: audio.pcm, durationSec: audio.durationSec },
        [audio.pcm.buffer]
      );
    });
  }

  /** 终止 Worker(页面卸载/重置时可选调用) */
  terminate(): void {
    this.worker?.terminate();
    this.worker = undefined;
  }
}
