import { describe, it, expect } from "vitest";
import { StubTranscriber } from "./StubTranscriber";
import type { DecodedAudio } from "../../domain/types";

function fakeAudio(): DecodedAudio {
  return { pcm: new Float32Array(16000 * 3), sampleRate: 16000, durationSec: 3 };
}

describe("StubTranscriber 契约", () => {
  it("load 假进度 0→1 单调递增", async () => {
    const t = new StubTranscriber();
    const ratios: number[] = [];
    await t.load("tiny", (r) => ratios.push(r));
    expect(ratios.length).toBeGreaterThan(0);
    expect(ratios[0]).toBe(0);
    expect(ratios[ratios.length - 1]).toBe(1);
    expect([...ratios].sort((a, b) => a - b)).toEqual(ratios);
  });

  it("transcribe → canned 3 段(0-3s)且 onSegment 逐段推送", async () => {
    const t = new StubTranscriber();
    const streamed: string[] = [];
    const result = await t.transcribe(fakeAudio(), (s) => streamed.push(s.text));

    expect(result.segments).toHaveLength(3);
    expect(streamed).toHaveLength(3);
    expect(result.durationSec).toBe(3);
    expect(result.language).toBe("en");
    // 时间戳覆盖 0→3 且单调
    expect(result.segments[0].start).toBe(0);
    expect(result.segments[2].end).toBe(3);
    for (const s of result.segments) expect(s.start).toBeLessThan(s.end);
  });
});
