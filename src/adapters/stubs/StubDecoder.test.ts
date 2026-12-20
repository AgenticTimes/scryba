import { describe, it, expect } from "vitest";
import { StubDecoder } from "./StubDecoder";

describe("StubDecoder 契约", () => {
  it("任意 File → 3 秒 440Hz 正弦波 PCM(16kHz)", async () => {
    const decoder = new StubDecoder();
    const file = new File(["anything"], "voice.mp3", { type: "audio/mpeg" });
    const audio = await decoder.decode(file);

    expect(audio.sampleRate).toBe(16000);
    expect(audio.durationSec).toBe(3);
    expect(audio.pcm.length).toBe(16000 * 3);
    // 正弦波约束:幅度有界,首样本为 sin(0)=0,440Hz 周期性
    expect(audio.pcm[0]).toBeCloseTo(0, 5);
    expect(Math.max(...Array.from(audio.pcm.slice(0, 160)))).toBeLessThanOrEqual(1);
    expect(Math.min(...Array.from(audio.pcm.slice(0, 160)))).toBeGreaterThanOrEqual(-1);
    // t = 1/(4×440) s 处达到正峰:sin(2π·440·t)=1 → 索引 = 16000/1760 = 9.09… 取整后接近 1
    const peakIdx = Math.round(16000 / (4 * 440));
    expect(audio.pcm[peakIdx]).toBeGreaterThan(0.99);
  });
});
