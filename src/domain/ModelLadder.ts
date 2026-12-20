import type { ModelId } from "./types";

/**
 * 设备自适应选型规则表(纯函数,Node 可测)。
 *
 * 规则(优先级从高到低):
 * 1. 手动覆盖(?model= 参数)优先于一切
 * 2. 移动端 → tiny
 * 3. WebGPU + 桌面 + 内存 ≥4GB(或未知)→ base
 * 4. 其余 → tiny
 *
 * 免费本地档只用 tiny/base/small;medium/large 属云端付费档,不进规则表(design.md D3)。
 */

/** 设备能力快照(detectDeviceCapability 在浏览器采集,纯函数只消费结果) */
export interface DeviceCapability {
  /** WebGPU adapter 可用(navigator.gpu.requestAdapter 成功) */
  webgpu: boolean;
  /** UA 移动端判定 */
  mobile: boolean;
  /** navigator.deviceMemory(GB);仅 Chromium 提供,Safari/Firefox 为 null */
  deviceMemoryGB: number | null;
}

/** WebGPU 档位(base q8 ≈90MB 权重)所需的最低设备内存;未知(null)视为达标 */
const MIN_MEMORY_GB_FOR_BASE = 4;

export function pickModel(cap: DeviceCapability, override?: ModelId): ModelId {
  if (override) return override;
  if (cap.mobile) return "tiny";
  if (cap.webgpu && (cap.deviceMemoryGB === null || cap.deviceMemoryGB >= MIN_MEMORY_GB_FOR_BASE)) {
    return "base";
  }
  return "tiny";
}

/** 降档阶梯:small → base → tiny;tiny 到底返回 null(不再降) */
export function downgrade(model: ModelId): ModelId | null {
  switch (model) {
    case "small":
      return "base";
    case "base":
      return "tiny";
    case "tiny":
      return null;
  }
}

/** 推理 OOM 判定:错误文案含 memory/OOM/allocation → 触发降档 */
export function shouldDowngradeOnError(message: string): boolean {
  return /memory|\boom\b|allocation/i.test(message);
}

const VALID_MODELS: readonly ModelId[] = ["tiny", "base", "small"];

/** ?model= 手动覆盖解析;非法值静默回退规则表 */
export function parseModelOverride(raw: string | null | undefined): ModelId | undefined {
  return VALID_MODELS.find((m) => m === raw);
}

/** 浏览器能力检测(WebGPU adapter 探测 + UA + deviceMemory) */
export async function detectDeviceCapability(): Promise<DeviceCapability> {
  const mobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);

  let webgpu = false;
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    webgpu = !!(gpu && (await gpu.requestAdapter()));
  } catch {
    webgpu = false; // adapter 探测失败 = 不可用
  }

  const deviceMemoryGB =
    (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null;

  return { webgpu, mobile, deviceMemoryGB };
}
