import { TooLongError } from "../domain/errors";

/**
 * 解码领域规则:重采样到 16kHz 单声道 + 时长上限。
 *
 * 设计:浏览器渲染(OfflineAudioContext)通过 RenderMono16k 接缝注入 ——
 * 领域胶水(targetLength / 恒等捷径 / 长度契约)在 Node 可测;
 * 真实渲染质量由浏览器原生重采样器保证,浏览器手工验收覆盖。
 */

/** 目标采样率:Whisper 标准输入 */
export const TARGET_SAMPLE_RATE = 16000;

/** 渲染接缝:mono PCM + 源采样率 → 16kHz mono PCM(长度必须 = lengthSamples)
 *  Float32Array<ArrayBuffer>:copyToChannel 要求非 SharedArrayBuffer 视图 */
export type RenderMono16k = (
  mono: Float32Array<ArrayBuffer>,
  sourceRate: number,
  lengthSamples: number
) => Promise<Float32Array<ArrayBuffer>>;

/** 输出样本数 = 秒数 × 16000(四舍五入) */
export function targetLength(durationSec: number): number {
  return Math.round(durationSec * TARGET_SAMPLE_RATE);
}

/** 移动端时长上限(秒):30 分钟,Global Constraints */
export const MOBILE_MAX_DURATION_SEC = 30 * 60;

/**
 * 时长业务规则:移动端 >30min 抛 TooLongError(引导文案指向云档/桌面)。
 * 桌面端无上限;边界值恰 30 分钟放行。
 */
export function assertDurationAllowed(durationSec: number, mobile: boolean): void {
  if (mobile && durationSec > MOBILE_MAX_DURATION_SEC) {
    throw new TooLongError(durationSec, mobile);
  }
}

/**
 * 浏览器渲染:OfflineAudioContext 原生重采样(带抗混叠,质量最佳)。
 * 仅可在浏览器环境运行;Node 测试注入 fakeRender 替代。
 */
export const offlineRenderMono16k: RenderMono16k = async (
  mono,
  sourceRate,
  lengthSamples
) => {
  const ctx = new OfflineAudioContext(1, lengthSamples, TARGET_SAMPLE_RATE);
  const buffer = ctx.createBuffer(1, mono.length, sourceRate);
  buffer.copyToChannel(mono, 0);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(ctx.destination);
  src.start();
  const rendered = await ctx.startRendering();
  return rendered.getChannelData(0);
};

/**
 * 任意采样率 mono PCM → 16kHz mono PCM。
 * 恒等捷径:输入已是 16kHz 时零渲染返回独立副本。
 */
export async function resampleTo16k(
  mono: Float32Array<ArrayBuffer>,
  sourceRate: number,
  render: RenderMono16k = offlineRenderMono16k
): Promise<Float32Array<ArrayBuffer>> {
  if (sourceRate === TARGET_SAMPLE_RATE) return mono.slice();
  const length = targetLength(mono.length / sourceRate);
  return render(mono, sourceRate, length);
}
