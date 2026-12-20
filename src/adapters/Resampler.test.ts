import { describe, it, expect } from "vitest";
import {
  targetLength,
  resampleTo16k,
  assertDurationAllowed,
  type RenderMono16k,
} from "./Resampler";
import { TooLongError } from "../domain/errors";

/** 测试替身:线性插值降采样(模拟浏览器渲染结果的形态),验证 to16k 的胶水契约 */
const fakeRender: RenderMono16k = async (mono, sourceRate, lengthSamples) => {
  const out = new Float32Array(lengthSamples);
  const ratio = sourceRate / 16000;
  for (let i = 0; i < lengthSamples; i++) {
    const src = i * ratio;
    const i0 = Math.floor(src);
    const i1 = Math.min(i0 + 1, mono.length - 1);
    const frac = src - i0;
    out[i] = mono[i0] * (1 - frac) + mono[i1] * frac;
  }
  return out;
};

describe("targetLength(纯函数)", () => {
  it("秒数 → 16kHz 样本数", () => {
    expect(targetLength(3)).toBe(48000);
    expect(targetLength(0.5)).toBe(8000);
  });

  it("非整数秒四舍五入", () => {
    expect(targetLength(1.2345)).toBe(19752); // 1.2345 × 16000 = 19752
  });
});

describe("resampleTo16k", () => {
  it("恒等捷径:输入已是 16kHz → 返回独立副本且零渲染", async () => {
    const pcm = Float32Array.from([0, 0.5, -0.5, 1]);
    let renderCalls = 0;
    const spy: RenderMono16k = async (...args) => {
      renderCalls++;
      return fakeRender(...args);
    };
    const out = await resampleTo16k(pcm, 16000, spy);
    expect(renderCalls).toBe(0); // 捷径生效
    expect(Array.from(out)).toEqual([0, 0.5, -0.5, 1]);
    out[0] = 99; // 独立副本,不回写输入
    expect(pcm[0]).toBe(0);
  });

  it("48kHz → 16kHz:输出长度 = 秒数 × 16000(胶水契约)", async () => {
    const seconds = 2;
    const pcm48k = new Float32Array(48000 * seconds); // 2 秒 48kHz
    const out = await resampleTo16k(pcm48k, 48000, fakeRender);
    expect(out.length).toBe(targetLength(seconds));
  });

  it("440Hz 正弦波降采样后仍为 440Hz(内容保持)", async () => {
    const sourceRate = 48000;
    const seconds = 1;
    const tone = new Float32Array(sourceRate * seconds);
    for (let i = 0; i < tone.length; i++) {
      tone[i] = Math.sin((2 * Math.PI * 440 * i) / sourceRate);
    }
    const out = await resampleTo16k(tone, sourceRate, fakeRender);
    // 降采样后首个正峰仍在 1/(4×440) 秒附近:16000/1760 ≈ 9.09 → 索引 9
    const peakIdx = Math.round(16000 / (4 * 440));
    expect(out[peakIdx]).toBeGreaterThan(0.99);
    // 幅度有界
    expect(Math.max(...Array.from(out))).toBeLessThanOrEqual(1.001);
  });
});

describe("assertDurationAllowed(时长业务规则)", () => {
  it("桌面端:无 30 分钟上限", () => {
    expect(() => assertDurationAllowed(3600, false)).not.toThrow(); // 60min OK
  });

  it("移动端:恰 30 分钟放行(边界含)", () => {
    expect(() => assertDurationAllowed(1800, true)).not.toThrow();
  });

  it("移动端:>30 分钟抛 TooLongError,文案引导云档/桌面", () => {
    try {
      assertDurationAllowed(1801, true);
      expect.unreachable("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(TooLongError);
      expect((err as Error).message).toMatch(/desktop|cloud/i);
    }
  });
});
