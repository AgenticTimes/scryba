import { describe, it, expect } from "vitest";
import { mixToMono } from "./BrowserDecoder";

/** 构造结构兼容 AudioBufferLike 的假多声道 buffer */
function fakeBuffer(channels: number[][]): {
  numberOfChannels: number;
  length: number;
  getChannelData(c: number): Float32Array<ArrayBuffer>;
} {
  const data = channels.map((ch) => Float32Array.from(ch));
  return {
    numberOfChannels: channels.length,
    length: data[0]?.length ?? 0,
    getChannelData: (c: number) => data[c],
  };
}

describe("mixToMono", () => {
  it("单声道直通:返回内容相同的独立副本", () => {
    const buf = fakeBuffer([[0.1, -0.2, 0.3]]);
    const mono = mixToMono(buf);
    // Float32 精度:逐样本 closeTo 比对(0.1 在 float32 中为 0.10000000149…)
    expect(mono.length).toBe(3);
    expect(mono[0]).toBeCloseTo(0.1, 6);
    expect(mono[1]).toBeCloseTo(-0.2, 6);
    expect(mono[2]).toBeCloseTo(0.3, 6);
    // 独立副本:修改副本不影响原 buffer
    mono[0] = 99;
    expect(buf.getChannelData(0)[0]).toBeCloseTo(0.1, 6);
  });

  it("立体声平均:左右声道逐样本取平均", () => {
    const buf = fakeBuffer([
      [0.0, 1.0, -1.0],
      [1.0, -1.0, 1.0],
    ]);
    const mono = mixToMono(buf);
    expect(mono[0]).toBeCloseTo(0.5, 10);
    expect(mono[1]).toBeCloseTo(0.0, 10);
    expect(mono[2]).toBeCloseTo(0.0, 10);
  });

  it("输出长度 = buffer.length,与声道数无关", () => {
    const buf = fakeBuffer([
      [1, 2, 3, 4],
      [4, 3, 2, 1],
      [0, 0, 0, 0],
    ]);
    expect(mixToMono(buf).length).toBe(4);
  });
});
