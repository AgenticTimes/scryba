import { describe, it, expect } from "vitest";
import { RealExporter } from "./RealExporter";
import type { Transcript } from "../domain/types";

const t: Transcript = {
  segments: [
    { start: 0, end: 65, text: "First spoken line." },
    { start: 65, end: 125, text: "Second line after an hour-ish mark." },
  ],
  language: "en",
  durationSec: 125,
};

describe("RealExporter.toTxt", () => {
  it("标题行 + 语言/时长元信息", () => {
    const txt = new RealExporter().toTxt(t);
    expect(txt).toMatch(/^scryba — transcript/);
    expect(txt).toContain("language: en");
    expect(txt).toContain("duration: 125.0s");
  });

  it("每段时间戳 + 文本;≥1h 不出现但 mm:ss 进位正确", () => {
    const txt = new RealExporter().toTxt(t);
    expect(txt).toContain("[00:00 – 01:05] First spoken line.");
    expect(txt).toContain("[01:05 – 02:05] Second line after an hour-ish mark.");
  });

  it("0 段 → 提示无语音,不崩", () => {
    const txt = new RealExporter().toTxt({ segments: [], language: "en", durationSec: 0 });
    expect(txt).toContain("no speech detected");
  });
});
