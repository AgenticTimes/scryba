import { describe, it, expect } from "vitest";
import {
  pickModel,
  downgrade,
  shouldDowngradeOnError,
  parseModelOverride,
  type DeviceCapability,
} from "./ModelLadder";

const cap = (over: Partial<DeviceCapability> = {}): DeviceCapability => ({
  webgpu: false,
  mobile: false,
  deviceMemoryGB: null,
  ...over,
});

describe("pickModel(选型规则表)", () => {
  it("WebGPU + 桌面 → base q8", () => {
    expect(pickModel(cap({ webgpu: true }))).toBe("base");
  });

  it("无 WebGPU 桌面 → tiny q8", () => {
    expect(pickModel(cap())).toBe("tiny");
  });

  it("移动端 → tiny(即使有 WebGPU)", () => {
    expect(pickModel(cap({ mobile: true, webgpu: true }))).toBe("tiny");
  });

  it("WebGPU 桌面但内存 <4GB → tiny(保守降档)", () => {
    expect(pickModel(cap({ webgpu: true, deviceMemoryGB: 2 }))).toBe("tiny");
  });

  it("手动覆盖优先于一切规则", () => {
    expect(pickModel(cap({ webgpu: true, mobile: true }), "small")).toBe("small");
    expect(pickModel(cap(), "base")).toBe("base");
  });
});

describe("downgrade(OOM 降档一次)", () => {
  it("small → base → tiny → null(到底不再降)", () => {
    expect(downgrade("small")).toBe("base");
    expect(downgrade("base")).toBe("tiny");
    expect(downgrade("tiny")).toBeNull();
  });
});

describe("shouldDowngradeOnError(错误含 memory 判定)", () => {
  it("显存/内存类错误命中", () => {
    expect(shouldDowngradeOnError("WebGPU device out of memory")).toBe(true);
    expect(shouldDowngradeOnError("can't allocate buffer, OOM")).toBe(true);
  });

  it("其他错误不降档(如网络/格式)", () => {
    expect(shouldDowngradeOnError("network fetch failed")).toBe(false);
    expect(shouldDowngradeOnError("decode error")).toBe(false);
  });
});

describe("parseModelOverride(?model= 手动覆盖)", () => {
  it("合法档位返回 ModelId", () => {
    expect(parseModelOverride("tiny")).toBe("tiny");
    expect(parseModelOverride("base")).toBe("base");
    expect(parseModelOverride("small")).toBe("small");
  });

  it("非法值 → undefined(静默回退规则表)", () => {
    expect(parseModelOverride("large")).toBeUndefined();
    expect(parseModelOverride("")).toBeUndefined();
    expect(parseModelOverride(";drop table")).toBeUndefined();
  });
});
