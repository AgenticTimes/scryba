import { describe, it, expect } from "vitest";
import { formatTimecode, formatSubtitles } from "./SubtitleFormatter";
import type { Transcript } from "./types";

const seg = (start: number, end: number, text: string) => ({ start, end, text });
const t = (segments: Transcript["segments"]): Transcript => ({
  segments,
  language: "en",
  durationSec: segments.at(-1)?.end ?? 0,
});

describe("formatTimecode", () => {
  it("SRT 风格:hh:mm:ss,mmm(逗号毫秒)", () => {
    expect(formatTimecode(1, "srt")).toBe("00:00:01,000");
  });

  it("VTT 风格:hh:mm:ss.mmm(点毫秒)", () => {
    expect(formatTimecode(1, "vtt")).toBe("00:00:01.000");
  });

  it("小时进位:3661s → 01:01:01", () => {
    expect(formatTimecode(3661, "srt")).toBe("01:01:01,000");
  });

  it("毫秒四舍五入:1.2345s → ,235", () => {
    expect(formatTimecode(1.2345, "srt")).toBe("00:00:01,235");
  });

  it("负值防御:钳制为 0", () => {
    expect(formatTimecode(-2, "srt")).toBe("00:00:00,000");
  });
});

describe("formatSubtitles(SRT)", () => {
  it("段号从 1 递增;块间空行分隔", () => {
    const srt = formatSubtitles(t([seg(0, 1, "one"), seg(1, 2, "two")]), "srt");
    expect(srt).toMatch(/^1\n00:00:00,000 --> 00:00:01,000\none\n\n2\n00:00:01,000 --> 00:00:02,000\ntwo\n$/);
  });

  it("0 段 → 空串", () => {
    expect(formatSubtitles(t([]), "srt")).toBe("");
  });

  it("结束时间 < 开始时间 → 抛错", () => {
    expect(() => formatSubtitles(t([seg(5, 3, "bad")]), "srt")).toThrow(/end.*start/i);
  });
});

describe("formatSubtitles(VTT)", () => {
  it("WEBVTT 头 + 点毫秒时间码 + 段号", () => {
    const vtt = formatSubtitles(t([seg(0, 1.5, "hello")]), "vtt");
    expect(vtt).toMatch(/^WEBVTT\n\n1\n00:00:00\.000 --> 00:00:01\.500\nhello\n$/);
  });

  it("多行文本:超过 42 字符按词换行", () => {
    const long = "the quick brown fox jumps over the lazy dog again and again";
    const vtt = formatSubtitles(t([seg(0, 2, long)]), "vtt");
    const lines = vtt.split("\n");
    // 块结构:WEBVTT 头 / 空行 / index / timecode / 多行文本
    const tcIdx = lines.findIndex((l) => l.includes("-->"));
    const textLines = lines.slice(tcIdx + 1).filter(Boolean);
    expect(textLines.length).toBeGreaterThan(1);
    for (const line of textLines) expect(line.length).toBeLessThanOrEqual(42);
    expect(textLines.join(" ")).toBe(long);
  });

  it("0 段 → 空串(与 SRT 一致)", () => {
    expect(formatSubtitles(t([]), "vtt")).toBe("");
  });
});
