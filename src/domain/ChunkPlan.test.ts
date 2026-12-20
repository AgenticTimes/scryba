import { describe, it, expect } from "vitest";
import {
  planChunks,
  remapSegment,
  mergeChunkSegments,
  WINDOW_SEC,
  OVERLAP_SEC,
} from "./ChunkPlan";
import type { Segment } from "./types";

describe("planChunks(30s 窗口 + 5s 重叠)", () => {
  it("≤30s:单窗口全覆盖,不分块", () => {
    expect(planChunks(10)).toEqual([{ start: 0, end: 10 }]);
    expect(planChunks(WINDOW_SEC)).toEqual([{ start: 0, end: WINDOW_SEC }]);
    expect(planChunks(0)).toEqual([{ start: 0, end: 0 }]);
  });

  it("60s → 3 窗口,相邻重叠恰 5s,末窗贴合总时长", () => {
    const plan = planChunks(60);
    expect(plan).toEqual([
      { start: 0, end: 30 },
      { start: 25, end: 55 },
      { start: 50, end: 60 },
    ]);
    for (let i = 1; i < plan.length; i++) {
      expect(plan[i - 1].end - plan[i].start).toBeCloseTo(OVERLAP_SEC, 6);
    }
  });

  it("每个窗口 ≤30s;最后窗口覆盖到总时长(91s 不留死区)", () => {
    const plan = planChunks(91);
    for (const w of plan) expect(w.end - w.start).toBeLessThanOrEqual(WINDOW_SEC);
    expect(plan[plan.length - 1].end).toBe(91);
    expect(plan[0].start).toBe(0);
  });
});

describe("remapSegment(跨窗口时间戳重映射)", () => {
  it("局部时间 + 窗口偏移 = 全局时间", () => {
    const seg: Segment = { start: 2, end: 8, text: "hi" };
    expect(remapSegment(seg, 25)).toEqual({ start: 27, end: 33, text: "hi" });
  });

  it("多窗口重映射后段起点单调不减", () => {
    const plan = planChunks(60);
    const remapped = plan.flatMap((w, i) =>
      i === 0
        ? [{ start: 0, end: 10, text: "a" }]
        : [remapSegment({ start: 0, end: 10, text: "b" }, w.start)]
    );
    for (let i = 1; i < remapped.length; i++) {
      expect(remapped[i].start).toBeGreaterThanOrEqual(remapped[i - 1].start);
    }
  });
});

describe("mergeChunkSegments(重叠区去重)", () => {
  it("重叠区文本相同 → 丢弃重复段(合并语义)", () => {
    const existing: Segment[] = [{ start: 0, end: 12, text: "hello world" }];
    const incoming: Segment[] = [
      { start: 10, end: 20, text: "hello world" }, // 与上段重叠且同文
      { start: 20, end: 28, text: "next part" },
    ];
    const merged = mergeChunkSegments(existing, incoming);
    expect(merged.map((s) => s.text)).toEqual(["hello world", "next part"]);
  });

  it("重叠区文本不同 → 两段都保留(避免误删真实内容)", () => {
    const existing: Segment[] = [{ start: 0, end: 12, text: "first take" }];
    const incoming: Segment[] = [{ start: 10, end: 18, text: "second take" }];
    expect(mergeChunkSegments(existing, incoming)).toHaveLength(2);
  });

  it("输出按 start 升序排序", () => {
    const existing: Segment[] = [{ start: 0, end: 5, text: "a" }];
    const incoming: Segment[] = [
      { start: 30, end: 35, text: "c" },
      { start: 12, end: 18, text: "b" },
    ];
    const merged = mergeChunkSegments(existing, incoming);
    expect(merged.map((s) => s.start)).toEqual([0, 12, 30]);
  });
});
