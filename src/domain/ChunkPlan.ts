import type { Segment } from "./types";

/**
 * 长音频分块计划(纯函数,Node 可测):30s 窗口 + 5s 重叠。
 * Whisper 的最优上下文就是 30s;重叠保证跨窗口句子不截断,
 * 重叠区重复文本由 mergeChunkSegments 去重。
 */

/** Whisper 标准窗口长度(秒) */
export const WINDOW_SEC = 30;
/** 相邻窗口重叠(秒) */
export const OVERLAP_SEC = 5;
const STRIDE_SEC = WINDOW_SEC - OVERLAP_SEC; // 25

/** 一个转写窗口:秒,[start, end) */
export interface ChunkWindow {
  start: number;
  end: number;
}

const EPS = 1e-6;

/**
 * 时长 → 计划表。
 * ≤30s 单窗口;否则步进 25s、窗口 30s,末窗贴合总时长不留死区。
 */
export function planChunks(durationSec: number): ChunkWindow[] {
  if (durationSec <= WINDOW_SEC) return [{ start: 0, end: Math.max(durationSec, 0) }];

  const windows: ChunkWindow[] = [];
  let start = 0;
  while (start < durationSec - EPS) {
    const end = Math.min(start + WINDOW_SEC, durationSec);
    windows.push({ start, end });
    if (end >= durationSec - EPS) break;
    start += STRIDE_SEC;
  }
  return windows;
}

/** 窗口内局部时间戳 → 全局时间戳(加窗口偏移) */
export function remapSegment(segment: Segment, windowStart: number): Segment {
  return {
    ...segment,
    start: segment.start + windowStart,
    end: segment.end + windowStart,
  };
}

function overlaps(a: Segment, b: Segment): boolean {
  return a.start < b.end - EPS && b.start < a.end - EPS;
}

/**
 * 相邻窗口段合并:重叠区文本相同 → 丢弃新段(去重);
 * 文本不同 → 保留(重叠区可能是句子边界,误删会丢真实内容)。
 * 输出恒按 start 升序。
 */
export function mergeChunkSegments(existing: Segment[], incoming: Segment[]): Segment[] {
  const out = [...existing];
  for (const seg of incoming) {
    const isDuplicate = out.some((e) => overlaps(e, seg) && e.text === seg.text);
    if (!isDuplicate) out.push(seg);
  }
  return out.sort((a, b) => a.start - b.start);
}
